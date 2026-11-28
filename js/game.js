(() => {
  "use strict";
  const canvas = document.getElementById("game");
  const ctx = canvas.getContext("2d");
  const $ = (id) => document.getElementById(id);
  const scoreEl = $("score"), bestEl = $("best"), stateText = $("stateText");
  const startOverlay = $("startOverlay"), pauseOverlay = $("pauseOverlay");
  const startButton = $("startButton"), restartButton = $("restartButton");
  const soundButton = $("soundButton");
  const W = canvas.width, H = canvas.height, GROUND = 244;
  const BEST_KEY = "dino-run-best-v1";
  let state = "ready", score = 0, best = Number(localStorage.getItem(BEST_KEY) || 0);
  let speed = 360, spawnIn = 1.25, elapsed = 0, lastTime = 0, soundOn = true, audio = null;
  let obstacles = [], clouds = [], particles = [], groundOffset = 0, night = false, nightTimer = 0;
  const dino = { x: 105, y: GROUND - 48, w: 44, h: 48, vy: 0, onGround: true, duck: false, runFrame: 0, blink: 0 };

  bestEl.textContent = format(best);
  function format(n) { return String(Math.floor(n)).padStart(5, "0"); }
  function setState(next) {
    state = next;
    stateText.textContent = ({ready:"READY TO RUN",running:"RUN IN PROGRESS",paused:"PAUSED",over:"RUN ENDED"})[next];
    startOverlay.classList.toggle("hidden", next !== "ready" && next !== "over");
    pauseOverlay.classList.toggle("hidden", next !== "paused");
    if (next === "over") {
      $("overlay-kicker").textContent = "THAT WAS A GOOD RUN";
      document.querySelector(".overlay-kicker").textContent = "THAT WAS A GOOD RUN";
      document.querySelector(".overlay-title").textContent = "GAME OVER";
      startButton.innerHTML = "TRY AGAIN <span>↻</span>";
      startOverlay.querySelector("p").textContent = "Nhấn Space hoặc nút bên dưới để chạy lại";
    } else if (next === "ready") {
      document.querySelector(".overlay-kicker").textContent = "YOUR ADVENTURE STARTS HERE";
      document.querySelector(".overlay-title").textContent = "READY?";
      startButton.innerHTML = "START RUN <span>→</span>";
      startOverlay.querySelector("p").textContent = "Nhấn SPACE hoặc chạm vào màn hình để bắt đầu";
    }
  }
  function tone(freq=440, duration=.07, type="square", volume=.025) {
    if (!soundOn) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === "suspended") audio.resume();
      const osc = audio.createOscillator(), gain = audio.createGain();
      osc.type = type; osc.frequency.value = freq; gain.gain.setValueAtTime(volume, audio.currentTime);
      gain.gain.exponentialRampToValueAtTime(.001, audio.currentTime + duration);
      osc.connect(gain); gain.connect(audio.destination); osc.start(); osc.stop(audio.currentTime + duration);
    } catch (_) {}
  }
  function reset() {
    score = 0; speed = 360; spawnIn = 1.15; elapsed = 0; obstacles = []; particles = [];
    groundOffset = 0; night = false; nightTimer = 0;
    dino.y = GROUND - dino.h; dino.vy = 0; dino.onGround = true; dino.duck = false; dino.runFrame = 0;
    scoreEl.textContent = format(0);
  }
  function start() {
    if (state === "over" || state === "ready") reset();
    setState("running"); lastTime = performance.now(); tone(520,.06);
  }
  function jump() {
    if (state === "ready" || state === "over") { start(); return; }
    if (state !== "running") return;
    if (dino.onGround) { dino.vy = -690; dino.onGround = false; dino.duck = false; tone(620,.075); }
  }
  function togglePause() {
    if (state === "running") { setState("paused"); }
    else if (state === "paused") { setState("running"); lastTime = performance.now(); }
  }
  function addObstacle() {
    const bird = score > 350 && Math.random() < .27;
    const tall = Math.random() < .35;
    const h = bird ? 25 : (tall ? 66 : 48);
    const w = bird ? 46 : (tall ? 34 : 25);
    obstacles.push({x:W+20,y:bird ? GROUND-82-Math.random()*30 : GROUND-h,w,h,type:bird?"bird":"cactus",phase:Math.random()*6});
  }
  function burst(x,y) {
    for(let i=0;i<12;i++) particles.push({x,y,vx:(Math.random()-.5)*150,vy:-Math.random()*130,life:.35+Math.random()*.3});
  }
  function update(dt) {
    if(state!=="running") return;
    elapsed += dt; score += dt * (speed/10); speed = Math.min(720,360+score*.22);
    scoreEl.textContent = format(score);
    nightTimer += dt;
    if(nightTimer>18){night=!night;nightTimer=0;}
    groundOffset = (groundOffset + speed*dt) % 900;
    dino.runFrame += dt*14;
    dino.blink = Math.max(0,dino.blink-dt);
    dino.vy += 1900*dt; dino.y += dino.vy*dt;
    const floor = GROUND - (dino.duck ? 29 : 48);
    if(dino.y>=floor){dino.y=floor;dino.vy=0;dino.onGround=true;}
    spawnIn -= dt;
    if(spawnIn<=0){addObstacle();spawnIn=Math.max(.68,1.35+Math.random()*.75-(speed-360)/850);}
    obstacles.forEach(o=>o.x-=speed*dt);
    obstacles = obstacles.filter(o=>o.x+o.w>-20);
    clouds.forEach(c=>c.x-=c.v*dt); clouds=clouds.filter(c=>c.x>-100);
    if(Math.random()<dt*.25) clouds.push({x:W+30,y:35+Math.random()*95,s: .6+Math.random()*.8,v:18+Math.random()*17});
    particles.forEach(p=>{p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=400*dt;p.life-=dt;});
    particles=particles.filter(p=>p.life>0);
    const box={x:dino.x+8,y:dino.y+7,w:dino.w-16,h:(dino.duck?22:36)};
    for(const o of obstacles){
      const ox=o.x+5, oy=o.y+5, ow=o.w-10, oh=o.h-8;
      if(box.x<ox+ow && box.x+box.w>ox && box.y<oy+oh && box.y+box.h>oy){gameOver();break;}
    }
  }
  function gameOver(){
    if(state!=="running") return;
    burst(dino.x+20,dino.y+20); tone(145,.22,"sawtooth",.035);
    best=Math.max(best,Math.floor(score)); localStorage.setItem(BEST_KEY,String(best)); bestEl.textContent=format(best);
    setState("over");
  }
  function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));}
  function drawCloud(c){
    ctx.fillStyle=night?"#c5d0cb":"#dce5d9";
    ctx.beginPath();ctx.ellipse(c.x,c.y,24*c.s,7*c.s,0,0,Math.PI*2);ctx.ellipse(c.x-12*c.s,c.y+2*c.s,11*c.s,6*c.s,0,0,Math.PI*2);ctx.ellipse(c.x+10*c.s,c.y+1*c.s,14*c.s,7*c.s,0,0,Math.PI*2);ctx.fill();
  }
  function drawDino(){
    const x=dino.x,y=dino.y, color=night?"#d8e6d4":"#35463a";
    ctx.save();ctx.fillStyle=color;
    if(dino.duck){
      rect(x+1,y+10,35,18,color);rect(x+28,y+3,17,17,color);rect(x+38,y+7,3,3,night?"#27342c":"#f7f8f3");
      rect(x+5,y+25,10,5,color);rect(x+25,y+25,10,5,color);rect(x-5,y+13,10,5,color);
    }else{
      rect(x+8,y+17,25,23,color);rect(x+23,y+4,17,19,color);rect(x+34,y+10,3,3,night?"#27342c":"#f5f7f2");
      rect(x+3,y+22,9,7,color);rect(x+12,y+37,8,11,color);rect(x+27,y+37,8,11,color);
      const frame=Math.floor(dino.runFrame)%2;
      if(!dino.onGround){rect(x+12,y+39,7,9,color);rect(x+29,y+39,7,9,color);}
      else if(frame===0){rect(x+10,y+39,7,9,color);rect(x+27,y+39,7,9,color);rect(x+6,y+45,11,3,color);}
      else{rect(x+16,y+39,7,9,color);rect(x+29,y+39,7,9,color);rect(x+25,y+45,11,3,color);}
      rect(x+2,y+18,8,5,color);
    }
    ctx.restore();
  }
  function drawCactus(o){
    const c=night?"#b6c9a8":"#527d56",x=o.x,y=o.y,w=o.w,h=o.h;
    rect(x+w*.35,y,w*.32,h,c);rect(x+w*.08,y+h*.38,w*.28,7,c);rect(x+w*.08,y+h*.23,7,h*.18,c);
    rect(x+w*.65,y+h*.55,w*.27,7,c);rect(x+w*.85,y+h*.37,7,h*.2,c);
    rect(x+w*.42,y+4,3,h-8,night?"#d6e1ca":"#729674");
  }
  function drawBird(o){
    const flap=Math.sin(elapsed*13+o.phase)>0?1:0, color=night?"#c8d3c9":"#53645a";
    rect(o.x+10,o.y+10,25,10,color);rect(o.x+32,o.y+8,8,8,color);rect(o.x+39,o.y+11,7,3,"#c58b4b");
    if(flap){rect(o.x+12,o.y,8,12,color);rect(o.x+21,o.y+4,10,7,color);}else{rect(o.x+12,o.y+17,9,9,color);rect(o.x+21,o.y+17,10,6,color);}
    rect(o.x+15,o.y+18,3,5,color);rect(o.x+29,o.y+18,3,5,color);
  }
  function draw(){
    const bg=night?"#293a36":"#fbfcf8", ink=night?"#dce7d9":"#526657", ground=night?"#829789":"#9eae9e";
    rect(0,0,W,H,bg);
    if(night){ctx.fillStyle="#e3e8bb";ctx.beginPath();ctx.arc(755,57,17,0,Math.PI*2);ctx.fill();rect(762,45,16,22,bg);}
    clouds.forEach(drawCloud);
    ctx.fillStyle=night?"#354a42":"#edf2e9";ctx.beginPath();ctx.moveTo(0,GROUND);for(let x=0;x<=W;x+=90)ctx.lineTo(x,GROUND-22-Math.sin(x*.012)*11);ctx.lineTo(W,GROUND);ctx.fill();
    rect(0,GROUND,W,2,ground);
    for(let i=0;i<34;i++){const x=(i*37-groundOffset*.7+W*3)%W;rect(x,GROUND+12+(i%3)*8,3+(i%2)*3,1,night?"#53685c":"#d9e2d5");}
    clouds.forEach(drawCloud);
    obstacles.forEach(o=>o.type==="bird"?drawBird(o):drawCactus(o));
    drawDino();
    particles.forEach(p=>{ctx.globalAlpha=Math.max(0,p.life*2);rect(p.x,p.y,3,3,"#d6a45d");ctx.globalAlpha=1;});
    if(state==="ready"){ctx.fillStyle=night?"#c6d5c9":"#87978a";ctx.font="10px ui-monospace,monospace";ctx.fillText("PRESS SPACE TO START",W-190,28);}
  }
  function frame(now){
    const dt=Math.min(.032,(now-lastTime)/1000||0);lastTime=now;
    update(dt);draw();requestAnimationFrame(frame);
  }
  function setDuck(on){if(state==="running" && dino.onGround)dino.duck=on;}
  document.addEventListener("keydown",e=>{
    if(["Space","ArrowUp","ArrowDown"].includes(e.code))e.preventDefault();
    if(e.code==="Space"||e.code==="ArrowUp"||e.code==="KeyW")jump();
    if(e.code==="ArrowDown"||e.code==="KeyS")setDuck(true);
    if(e.code==="KeyP"||e.code==="Escape")togglePause();
    if(e.code==="Enter"&&state==="over")start();
  });
  document.addEventListener("keyup",e=>{if(e.code==="ArrowDown"||e.code==="KeyS")setDuck(false);});
  canvas.addEventListener("pointerdown",e=>{e.preventDefault();if(state==="paused")togglePause();else jump();});
  startButton.addEventListener("click",start);
  restartButton.addEventListener("click",()=>{reset();setState("ready");start();});
  soundButton.addEventListener("click",()=>{soundOn=!soundOn;soundButton.classList.toggle("muted",!soundOn);soundButton.textContent=soundOn?"♫":"♪";});
  document.addEventListener("visibilitychange",()=>{if(document.hidden&&state==="running")togglePause();});
  reset();setState("ready");requestAnimationFrame(frame);
})();