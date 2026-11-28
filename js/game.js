(() => {
  "use strict";

  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d", { alpha: false });
  const $ = (id) => document.getElementById(id);
  const scoreEl = $("score"), bestEl = $("best"), stateText = $("stateText");
  const startOverlay = $("startOverlay"), pauseOverlay = $("pauseOverlay");
  const startButton = $("startButton"), restartButton = $("restartButton");
  const soundButton = $("soundButton");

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
      $(".overlay-kicker").textContent = "THAT WAS A GOOD RUN";
      $(".overlay-title").textContent = "GAME OVER";
      startButton.innerHTML = "TRY AGAIN <span>↻</span>";
      startOverlay.querySelector("p").textContent = "Nhấn Space hoặc chạm để chơi lại";
    } else if (next === "ready") {
      $(".overlay-kicker").textContent = "YOUR ADVENTURE STARTS HERE";
      $(".overlay-title").textContent = "READY?";
      startButton.innerHTML = "START RUN <span>→</span>";
      startOverlay.querySelector("p").textContent = "Nhấn SPACE hoặc chạm vào màn hình để bắt đầu";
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
      obstacles.push({ x: W + 25, y, w: 46, h: 32, type: "bird", phase: Math.random() * 6, flap: 0 });
      return;
    }
    const cluster = Math.random();
    const count = cluster < .22 ? 3 : cluster < .58 ? 2 : 1;
    const tall = Math.random() < .38;
    const unitW = tall ? 25 : 17, h = tall ? 66 : 47;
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

  function drawCloud(c) {
    const p = palette();
    ctx.fillStyle = p.cloud;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y, 22 * c.s, 6 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x - 12 * c.s, c.y + 2 * c.s, 11 * c.s, 6 * c.s, 0, 0, Math.PI * 2);
    ctx.ellipse(c.x + 10 * c.s, c.y + 1 * c.s, 14 * c.s, 7 * c.s, 0, 0, Math.PI * 2);
    ctx.fill();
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
    const p = palette(), x = Math.round(dino.x), y = Math.round(dino.y);
    const c = p.ink;
    ctx.save();
    if (dino.duck) {
      // Chrome-style low running silhouette: long body, tiny arms and two cycling legs.
      rect(x + 1, y + 22, 35, 16, c);
      rect(x + 8, y + 17, 29, 17, c);
      rect(x + 27, y + 12, 16, 17, c);
      rect(x + 34, y + 8, 10, 12, c);
      rect(x + 41, y + 13, 5, 3, c);
      rect(x - 4, y + 25, 14, 5, c);
      rect(x + 24, y + 29, 7, 4, c);
      rect(x + 34, y + 17, 3, 3, p.eye);
      const f = Math.floor(dino.runFrame) % 2;
      if (f === 0) { rect(x + 9, y + 35, 7, 10, c); rect(x + 5, y + 43, 11, 3, c); rect(x + 27, y + 35, 7, 7, c); }
      else { rect(x + 15, y + 35, 7, 7, c); rect(x + 27, y + 35, 7, 10, c); rect(x + 26, y + 43, 11, 3, c); }
    } else {
      // Tail, torso, neck and squared head follow the original runner's recognizable profile.
      rect(x + 1, y + 27, 13, 5, c);
      rect(x + 7, y + 24, 8, 8, c);
      rect(x + 12, y + 19, 21, 21, c);
      rect(x + 17, y + 14, 18, 25, c);
      rect(x + 23, y + 9, 18, 20, c);
      rect(x + 29, y + 4, 15, 17, c);
      rect(x + 36, y + 9, 8, 8, c);
      rect(x + 42, y + 13, 5, 4, c);
      rect(x + 34, y + 10, 3, 3, p.eye);
      rect(x + 24, y + 29, 8, 3, c);
      rect(x + 30, y + 31, 3, 4, c);
      const f = Math.floor(dino.runFrame) % 2;
      if (!dino.onGround) {
        rect(x + 13, y + 38, 7, 8, c); rect(x + 27, y + 38, 7, 8, c);
        rect(x + 9, y + 44, 10, 3, c); rect(x + 27, y + 44, 10, 3, c);
      } else if (f === 0) {
        rect(x + 14, y + 37, 7, 9, c); rect(x + 10, y + 44, 11, 3, c);
        rect(x + 28, y + 35, 7, 8, c); rect(x + 31, y + 42, 10, 3, c);
      } else {
        rect(x + 12, y + 35, 7, 8, c); rect(x + 8, y + 42, 10, 3, c);
        rect(x + 27, y + 37, 7, 9, c); rect(x + 27, y + 44, 11, 3, c);
      }
    }
    ctx.restore();
  }

  function drawCactus(o) {
    const p = palette(), x = Math.round(o.x), y = Math.round(o.y);
    const unit = o.unitW || 17, count = o.count || 1;
    for (let i = 0; i < count; i++) {
      const cx = x + i * (unit + 5), tall = o.h > 55;
      const stemW = tall ? 11 : 9;
      rect(cx + 5, y + 1, stemW, o.h - 1, p.ink);
      rect(cx + 2, y + o.h * .32, 5, 4, p.ink);
      rect(cx, y + o.h * .19, 5, o.h * .18, p.ink);
      rect(cx + 14, y + o.h * .56, 5, 4, p.ink);
      rect(cx + 14, y + o.h * .39, 5, o.h * .19, p.ink);
      rect(cx + 8, y + 4, 2, o.h - 9, night ? "#aab8ae" : "#777");
    }
  }

  function drawBird(o) {
    const p = palette(), x = Math.round(o.x), y = Math.round(o.y);
    const flap = Math.floor(o.flap / 2) % 2;
    rect(x + 12, y + 13, 24, 9, p.ink);
    rect(x + 31, y + 8, 11, 11, p.ink);
    rect(x + 40, y + 12, 6, 3, p.ink);
    rect(x + 34, y + 11, 2, 2, p.eye);
    if (flap === 0) {
      rect(x + 8, y + 2, 8, 11, p.ink);
      rect(x + 16, y + 6, 9, 7, p.ink);
      rect(x + 12, y + 22, 8, 8, p.ink);
      rect(x + 20, y + 23, 9, 5, p.ink);
    } else {
      rect(x + 9, y + 18, 9, 11, p.ink);
      rect(x + 18, y + 19, 9, 8, p.ink);
      rect(x + 12, y + 4, 8, 6, p.ink);
    }
    rect(x + 17, y + 21, 3, 7, p.ink);
    rect(x + 30, y + 21, 3, 7, p.ink);
  }

  function drawGround() {
    const p = palette();
    rect(0, GROUND, W, 2, p.ground);
    for (let i = 0; i < 46; i++) {
      const x = (i * 31 - groundOffset) % (W + 20);
      const px = x < 0 ? x + W + 20 : x;
      const y = GROUND + 12 + (i % 4) * 7;
      rect(px, y, i % 5 === 0 ? 7 : 3, 1, p.dust);
    }
    // Tiny stones and irregular ground marks scroll at a different speed.
    for (let i = 0; i < 12; i++) {
      const x = (i * 89 - groundOffset * .42 + W * 2) % W;
      rect(x, GROUND + 5 + (i % 3) * 12, 2, 2, p.dust);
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