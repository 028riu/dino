(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d", { alpha: false });
  const $ = (id) => document.getElementById(id);
  const scoreEl = $("score"), bestEl = $("best"), stateText = $("stateText");
  const startOverlay = $("startOverlay"), pauseOverlay = $("pauseOverlay");
  // Older cached HTML may not contain these overlay labels; keep the game running anyway.
  const overlayKicker = startOverlay?.querySelector(".overlay-kicker") ?? null;
  const overlayTitle = startOverlay?.querySelector(".overlay-title") ?? null;
  const overlayHint = startOverlay?.querySelector("p") ?? null;
  const startButton = $("startButton"), restartButton = $("restartButton");
  const soundButton = $("soundButton");
  const spriteSheet = new Image();
  spriteSheet.decoding = "async";
  spriteSheet.src = "./assets/100-offline-sprite.png";

  const W = canvas.width, H = canvas.height, GROUND = 244;
  const BEST_KEY = "dino-run-best-v1";
  const PALETTE = {
    day: { bg: "#ffffff", ink: "#535353", eye: "#ffffff", ground: "#535353", cloud: "#d7d7d7", dust: "#9a9a9a", moon: "#535353" },
    night: { bg: "#535353", ink: "#f7f7f7", eye: "#535353", ground: "#f7f7f7", cloud: "#777777", dust: "#bdbdbd", moon: "#f7f7f7" }
  };

  let state = "ready", score = 0, best = Number(localStorage.getItem(BEST_KEY) || 0);
  let speed = 360, spawnIn = 1.25, elapsed = 0, lastTime = 0;
  let soundOn = true, audio = null, night = false, nightTimer = 0;
  let obstacles = [], clouds = [], particles = [], stars = [], groundMarks = [];
  let groundOffset = 0, scoreMilestone = 0, shake = 0, duckHeld = false;
  const dino = {
    x: 105, y: GROUND - 48, w: 44, h: 48, vy: 0,
    onGround: true, duck: false, runFrame: 0, blink: 0,
    coyote: 0, jumpBuffer: 0
  };

  // Pixel masks use the same chunky silhouette style as the Chrome runner.
  const TREX = [
    "0000000000001111110000",
    "0000000000111111111000",
    "0000000001111111111100",
    "0000000011111111111110",
    "0000000011111111111110",
    "0000000011111111111110",
    "0000000011111111111000",
    "0000000011111111100000",
    "0000000011111111000000",
    "0000000011111111000000",
    "0000000011111111111000",
    "0000000011111111111100",
    "0000000011111111111110",
    "0000000011111111111110",
    "0000000011111111111110",
    "0000000011111111111100",
    "0000000011111111111000",
    "0000000011111111000000",
    "0000000011111111000000",
    "0000000011111111000000",
    "0000000011111111000000",
    "0000000011111111000000",
    "0000000011111111000000",
    "0000000011111111000000"
  ];
  const TREX_DUCK = [
    "000000000000000000000000000000",
    "000000000000111111111111000000",
    "000000000111111111111111110000",
    "000000011111111111111111111000",
    "000001111111111111111111111100",
    "000111111111111111111111111110",
    "001111111111111111111111111111",
    "011111111111111111111111111111",
    "111111111111111111111111111110",
    "111111111111111111111111111100",
    "001111111111111111111111110000",
    "000011111111111111111111000000",
    "000001111100000111110000000000",
    "000001111100000111110000000000",
    "000001111100000111110000000000",
    "000001111100000111110000000000"
  ];

  function format(n) { return String(Math.floor(n)).padStart(5, "0"); }
  function palette() { return night ? PALETTE.night : PALETTE.day; }
  bestEl.textContent = format(best);

  function setState(next) {
    state = next;
    stateText.textContent = ({ ready: "READY TO RUN", running: "RUN IN PROGRESS", paused: "PAUSED", over: "RUN ENDED" })[next];
    startOverlay.classList.toggle("hidden", next !== "ready" && next !== "over");
    pauseOverlay.classList.toggle("hidden", next !== "paused");
    if (next === "over") {
      if (overlayKicker) overlayKicker.textContent = "THAT WAS A GOOD RUN";
      if (overlayTitle) overlayTitle.textContent = "GAME OVER";
      startButton.innerHTML = "TRY AGAIN <span>↻</span>";
      if (overlayHint) overlayHint.textContent = "Nhấn Space hoặc chạm để chơi lại";
    } else if (next === "ready") {
      if (overlayKicker) overlayKicker.textContent = "YOUR ADVENTURE STARTS HERE";
      if (overlayTitle) overlayTitle.textContent = "READY?";
      startButton.innerHTML = "START RUN <span>→</span>";
      if (overlayHint) overlayHint.textContent = "Nhấn SPACE hoặc chạm vào màn hình để bắt đầu";
    }
  }

  function tone(freq = 440, duration = .06, type = "square", volume = .018) {
    if (!soundOn) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audio.currentTime);
      gain.gain.setValueAtTime(volume, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
      osc.connect(gain); gain.connect(audio.destination);
      osc.start(); osc.stop(audio.currentTime + duration);
    } catch (_) {}
  }

  function reset() {
    score = 0; speed = 360; spawnIn = 1.05; elapsed = 0;
    obstacles = []; particles = []; groundOffset = 0; night = false; nightTimer = 0;
    scoreMilestone = 0; shake = 0; duckHeld = false;
    dino.y = GROUND - 48; dino.vy = 0; dino.onGround = true;
    dino.duck = false; dino.runFrame = 0; dino.coyote = 0; dino.jumpBuffer = 0;
    scoreEl.textContent = format(0);
  }

  function start() {
    if (state === "over" || state === "ready") reset();
    setState("running");
    lastTime = performance.now();
    tone(520, .05);
  }

  function jump() {
    if (state === "ready" || state === "over") { start(); return; }
    if (state !== "running") return;
    dino.jumpBuffer = .12;
    if (dino.onGround || dino.coyote > 0) {
      dino.vy = -690;
      dino.onGround = false;
      dino.duck = false;
      dino.jumpBuffer = 0;
      puff(dino.x + 13, GROUND - 3, 5);
      tone(620, .07);
    }
  }

  function setDuck(on) {
    duckHeld = on;
    if (state !== "running") return;
    // Respond immediately on keydown, including while airborne.
    dino.duck = on;
    if (on && !dino.onGround) dino.vy = Math.max(dino.vy, 120);
  }

  function togglePause() {
    if (state === "running") setState("paused");
    else if (state === "paused") { setState("running"); lastTime = performance.now(); }
  }

  function puff(x, y, count = 4) {
    for (let i = 0; i < count; i++) {
      particles.push({
        x: x + Math.random() * 8, y: y - Math.random() * 5,
        vx: -35 - Math.random() * 75, vy: -12 - Math.random() * 55,
        life: .22 + Math.random() * .24, max: .46, size: 2 + Math.random() * 3,
        color: palette().dust, kind: "dust"
      });
    }
  }

  function burst(x, y) {
    for (let i = 0; i < 20; i++) {
      const a = Math.random() * Math.PI * 2, v = 55 + Math.random() * 180;
      particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: .28 + Math.random() * .42, max: .7, size: 2 + Math.random() * 3,
        color: palette().ink, kind: "spark"
      });
    }
  }

  function addObstacle() {
    const canBird = score > 300;
    const bird = canBird && Math.random() < Math.min(.32, .13 + score / 5000);
    if (bird) {
      const heights = [GROUND - 49, GROUND - 77, GROUND - 104];
      const y = heights[Math.floor(Math.random() * heights.length)];
      obstacles.push({ x: W + 25, y, w: 46, h: 40, type: "bird", phase: Math.random() * 6, flap: 0 });
      return;
    }
    const cluster = Math.random();
    const count = cluster < .22 ? 3 : cluster < .58 ? 2 : 1;
    const tall = Math.random() < .38;
    const unitW = tall ? 25 : 17, h = tall ? 50 : 35;
    obstacles.push({ x: W + 25, y: GROUND - h, w: count * unitW + (count - 1) * 5, h, type: "cactus", count, unitW });
  }

  function update(dt) {
    if (state !== "running") return;
    elapsed += dt;
    const previousScore = Math.floor(score / 100);
    score += dt * (speed / 10);
    speed = Math.min(760, 360 + score * .22);
    scoreEl.textContent = format(score);

    const milestone = Math.floor(score / 100);
    if (milestone > previousScore && milestone > scoreMilestone) {
      scoreMilestone = milestone;
      if (milestone % 5 === 0) tone(880, .035, "sine", .009);
    }

    nightTimer += dt;
    if (nightTimer > 18) { night = !night; nightTimer = 0; }
    groundOffset = (groundOffset + speed * dt) % 1200;

    dino.runFrame += dt * (speed / 22);
    dino.blink = Math.max(0, dino.blink - dt);
    dino.coyote = dino.onGround ? .085 : Math.max(0, dino.coyote - dt);
    dino.jumpBuffer = Math.max(0, dino.jumpBuffer - dt);

    const gravity = dino.duck && !dino.onGround ? 2650 : 1900;
    dino.vy += gravity * dt;
    dino.y += dino.vy * dt;
    const standingFloor = GROUND - 48;
    if (dino.y >= standingFloor) {
      if (!dino.onGround && dino.vy > 150) puff(dino.x + 12, GROUND - 2, 5);
      dino.y = standingFloor;
      dino.vy = 0;
      dino.onGround = true;
      if (duckHeld) dino.duck = true;
      if (dino.jumpBuffer > 0) jump();
    } else dino.onGround = false;

    if (dino.onGround && dino.duck && Math.floor(dino.runFrame) % 5 === 0 && Math.random() < dt * 7) {
      puff(dino.x + 3, GROUND - 2, 2);
    }

    spawnIn -= dt;
    if (spawnIn <= 0) {
      addObstacle();
      const difficulty = Math.min(.42, (speed - 360) / 1000);
      spawnIn = Math.max(.68, 1.25 + Math.random() * .72 - difficulty);
    }

    for (const o of obstacles) {
      o.x -= speed * dt;
      if (o.type === "bird") o.flap += dt * 12;
    }
    obstacles = obstacles.filter(o => o.x + o.w > -30);

    clouds.forEach(c => c.x -= c.v * dt);
    clouds = clouds.filter(c => c.x > -100);
    if (Math.random() < dt * .22) clouds.push({ x: W + 35, y: 28 + Math.random() * 95, s: .65 + Math.random() * .7, v: 16 + Math.random() * 18 });

    particles.forEach(p => {
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.vy += (p.kind === "dust" ? 110 : 360) * dt;
      p.life -= dt;
    });
    particles = particles.filter(p => p.life > 0);
    shake = Math.max(0, shake - dt * 24);

    const box = dino.duck
      ? { x: dino.x + 5, y: dino.y + 27, w: 38, h: 17 }
      : { x: dino.x + 8, y: dino.y + 7, w: 29, h: 39 };

    for (const o of obstacles) {
      const inset = o.type === "bird" ? 5 : 3;
      const hit = { x: o.x + inset, y: o.y + inset, w: o.w - inset * 2, h: o.h - inset * 2 };
      if (box.x < hit.x + hit.w && box.x + box.w > hit.x && box.y < hit.y + hit.h && box.y + box.h > hit.y) {
        gameOver();
        break;
      }
    }
  }

  function gameOver() {
    if (state !== "running") return;
    burst(dino.x + 24, dino.y + 24);
    shake = 5;
    tone(145, .22, "sawtooth", .03);
    best = Math.max(best, Math.floor(score));
    localStorage.setItem(BEST_KEY, String(best));
    bestEl.textContent = format(best);
    setState("over");
  }

  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawSprite(sx, sy, sw, sh, dx, dy, dw = sw, dh = sh) {
    if (!spriteSheet.complete || !spriteSheet.naturalWidth) return false;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.filter = night ? "invert(1)" : "none";
    ctx.drawImage(spriteSheet, sx, sy, sw, sh, Math.round(dx), Math.round(dy), dw, dh);
    ctx.restore();
    return true;
  }

  function drawCloud(c) {
    if (!drawSprite(86, 2, 46, 14, c.x - 23 * c.s, c.y - 7 * c.s, 46 * c.s, 14 * c.s)) {
      const p = palette();
      ctx.fillStyle = p.cloud;
      ctx.beginPath();
      ctx.ellipse(c.x, c.y, 22 * c.s, 6 * c.s, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawPixelMask(mask, x, y, pixel, color) {
    ctx.fillStyle = color;
    for (let row = 0; row < mask.length; row++) {
      const line = mask[row];
      for (let col = 0; col < line.length; col++) {
        if (line[col] === "1") ctx.fillRect(Math.round(x + col * pixel), Math.round(y + row * pixel), pixel, pixel);
      }
    }
  }

  function drawDino() {
    const x = dino.x;
    if (dino.duck && dino.onGround) {
      const frame = Math.floor(dino.runFrame / 2) % 2;
      const sourceX = 848 + (frame ? 323 : 264);
      if (drawSprite(sourceX, 2, 59, 25, x - 7, GROUND - 25, 59, 25)) return;
    }

    let frameX;
    if (state === "over") frameX = 220;
    else if (!dino.onGround) frameX = 0;
    else if (state === "ready") frameX = Math.floor(elapsed * 3) % 2 ? 44 : 0;
    else frameX = Math.floor(dino.runFrame) % 2 ? 132 : 88;

    if (!drawSprite(848 + frameX, 2, 44, 47, x, GROUND - 47, 44, 47)) {
      const p = palette();
      rect(x + 8, GROUND - 43, 29, 39, p.ink);
      rect(x + 27, GROUND - 47, 17, 18, p.ink);
    }
  }

  function drawCactus(o) {
    const tall = o.h > 40;
    const sourceX = tall ? 332 : 228;
    const width = tall ? 25 : 17;
    const height = tall ? 50 : 35;
    const count = o.count || 1;
    const spacing = width + 5;
    for (let i = 0; i < count; i++) {
      drawSprite(sourceX, 2, width, height, Math.round(o.x + i * spacing), GROUND - height, width, height);
    }
  }

  function drawBird(o) {
    const frame = Math.floor(o.flap / 2) % 2;
    if (!drawSprite(134 + frame * 46, 2, 46, 40, o.x, o.y, 46, 40)) {
      const p = palette();
      rect(o.x + 12, o.y + 13, 24, 9, p.ink);
      rect(o.x + 31, o.y + 8, 11, 11, p.ink);
    }
  }

  function drawGround() {
    const p = palette();
    if (drawSprite(2, 54, 600, 12, 0, GROUND, 600, 12)) {
      drawSprite(2, 54, 300, 12, 600, GROUND, 300, 12);
    } else {
      rect(0, GROUND, W, 2, p.ground);
    }
  }

  function drawBackground() {
    const p = palette();
    rect(0, 0, W, H, p.bg);

    if (night) {
      // Crescent moon, cut out with the exact background tone.
      ctx.fillStyle = p.moon;
      ctx.beginPath(); ctx.arc(760, 54, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = p.bg;
      ctx.beginPath(); ctx.arc(768, 47, 16, 0, Math.PI * 2); ctx.fill();
      for (const s of stars) rect(s.x, s.y, s.size, s.size, "#eeeeee");
    } else {
      // A very faint sun-like glow keeps the daytime field almost pure white.
      ctx.fillStyle = "#f8f8f8";
      ctx.beginPath(); ctx.arc(760, 54, 17, 0, Math.PI * 2); ctx.fill();
    }
    clouds.forEach(drawCloud);
  }

  function drawParticles() {
    for (const part of particles) {
      ctx.globalAlpha = Math.max(0, part.life / part.max);
      rect(part.x, part.y, part.size, part.size, part.color);
    }
    ctx.globalAlpha = 1;
  }

  function drawSpeedLines() {
    // The original game keeps the playfield clean; speed is conveyed by animation.
  }

  function draw() {
    ctx.save();
    if (shake > 0) ctx.translate((Math.random() - .5) * shake, (Math.random() - .5) * shake);
    drawBackground();
    drawSpeedLines();
    drawGround();
    obstacles.forEach(o => o.type === "bird" ? drawBird(o) : drawCactus(o));
    drawDino();
    drawParticles();

    if (state === "ready") {
      ctx.fillStyle = night ? "#b9c6be" : "#929a94";
      ctx.font = "bold 10px ui-monospace,monospace";
      ctx.fillText("PRESS SPACE TO START", W - 190, 27);
    }
    if (score > 0 && Math.floor(score) % 100 === 0 && score % 100 < 2) {
      ctx.globalAlpha = 1 - (score % 100) / 2;
      ctx.fillStyle = palette().ink;
      ctx.font = "bold 13px ui-monospace,monospace";
      ctx.fillText("+" + Math.floor(score / 100) * 100, 440, 65);
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  }

  function frame(now) {
    const dt = Math.min(.04, Math.max(0, (now - lastTime) / 1000 || 0));
    lastTime = now;
    update(dt);
    draw();
    requestAnimationFrame(frame);
  }

  // Pre-position night sky details without external assets.
  for (let i = 0; i < 28; i++) stars.push({ x: (i * 137) % W, y: 18 + (i * 43) % 120, size: i % 4 === 0 ? 2 : 1 });
  for (let i = 0; i < 4; i++) clouds.push({ x: 90 + i * 255, y: 45 + (i % 3) * 35, s: .7 + (i % 2) * .2, v: 17 });

  document.addEventListener("keydown", e => {
    if (["Space", "ArrowUp", "ArrowDown"].includes(e.code)) e.preventDefault();
    if (e.repeat && (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW")) return;
    if (e.code === "Space" || e.code === "ArrowUp" || e.code === "KeyW") jump();
    if (e.code === "ArrowDown" || e.code === "KeyS") setDuck(true);
    if (e.code === "KeyP" || e.code === "Escape") togglePause();
    if (e.code === "Enter" && state === "over") start();
  });
  document.addEventListener("keyup", e => {
    if (e.code === "ArrowDown" || e.code === "KeyS") setDuck(false);
  });
  window.addEventListener("blur", () => { if (state === "running") togglePause(); duckHeld = false; });
  canvas.addEventListener("pointerdown", e => {
    e.preventDefault();
    if (state === "paused") togglePause();
    else jump();
  });
  startButton.addEventListener("click", start);
  restartButton.addEventListener("click", () => { reset(); setState("ready"); start(); });
  soundButton.addEventListener("click", () => {
    soundOn = !soundOn;
    soundButton.classList.toggle("muted", !soundOn);
    soundButton.textContent = soundOn ? "♫" : "♪";
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state === "running") togglePause();
  });

  reset();
  setState("ready");
  requestAnimationFrame(frame);
})();