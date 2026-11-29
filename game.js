import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const root = $('game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xb9e0df);
scene.fog = new THREE.FogExp2(0xb9e0df, 0.0018);

const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 360);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.6));
renderer.setSize(innerWidth, innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.28;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.id = 'worldCanvas';
renderer.domElement.tabIndex = 0;
root.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xeaffff, 0x71856a, 2.25);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffedc9, 2.8);
sun.position.set(-34, 52, 24);
sun.castShadow = true;
sun.shadow.mapSize.set(1536, 1536);
sun.shadow.camera.left = -58;
sun.shadow.camera.right = 58;
sun.shadow.camera.top = 58;
sun.shadow.camera.bottom = -58;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 150;
sun.shadow.bias = -0.00025;
sun.shadow.normalBias = 0.025;
scene.add(sun);
scene.add(sun.target);

const cubeGeometry = new THREE.BoxGeometry(1, 1, 1);
const palette = {
  grass: 0x75a968, grassLight: 0x8cbd70, grassDark: 0x5c8e5e,
  sand: 0xd8bd82, sandLight: 0xe8d39b, soil: 0x93694b,
  soilDark: 0x72513f, stone: 0x777e7a, stoneLight: 0x969b8d,
  wood: 0x8b5e3f, woodLight: 0xb17a4e, woodDark: 0x5d4135,
  roof: 0xb96948, roofLight: 0xd4875a, plaster: 0xe7d2a5,
  plasterLight: 0xf0dfb9, teal: 0x5c9b9a, tealLight: 0x8bc4b8,
  leaf: 0x397e58, leafLight: 0x5b9b62, leafDark: 0x286447,
  flower: 0xf2c56f, white: 0xf1e9d1
};
const colorByHex = new Map();
const voxelItems = [];
function addVoxel(x, y, z, sx, sy, sz, color) {
  voxelItems.push({ x, y, z, sx, sy, sz, color: typeof color === 'number' ? color : palette[color] });
}
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = THREE.MathUtils.clamp;
const CELL = 1.3;

function islandLevel(x, z) {
  // Sample the same voxel cell and exact height equation used to build the island.
  const gx = Math.round((x + 25.5) / CELL) * CELL - 25.5;
  const gz = Math.round((z + 19.7) / CELL) * CELL - 19.7;
  const r = Math.sqrt((gx / 25.5) ** 2 + (gz / 19.7) ** 2);
  if (r > 1.02) return -99;
  const edge = clamp((1 - r) / 0.5, 0, 1);
  const noise = Math.sin(gx * 0.23) * 0.35
    + Math.cos(gz * 0.19) * 0.3
    + Math.sin((gx + gz) * 0.11) * 0.2;
  return Math.max(0, Math.round(edge * 4.2 + noise));
}
function groundHeight(x, z) {
  const level = islandLevel(x, z);
  return level < 0 ? -100 : (level + 0.5) * CELL;
}
function addIsland(cx, cz, rx, rz, peak, detail = 0) {
  const step = CELL;
  for (let x = -rx; x <= rx; x += step) {
    for (let z = -rz; z <= rz; z += step) {
      const r = Math.sqrt((x / rx) ** 2 + (z / rz) ** 2);
      if (r > 1.02) continue;
      const n = Math.sin((x + detail) * .23) * .35 + Math.cos((z - detail) * .19) * .3 + Math.sin((x + z) * .11) * .2;
      const edge = clamp((1 - r) / .5, 0, 1);
      const top = Math.max(0, Math.round(edge * peak + n));
      const beach = r > .79;
      for (let level = -2; level <= top; level++) {
        let color = level === top ? (beach ? (Math.random() > .7 ? 'sandLight' : 'sand') : (Math.random() > .82 ? 'grassLight' : 'grass')) : (level < 0 ? 'stone' : (level === top - 1 && beach ? 'sand' : (level % 3 === 0 ? 'soil' : 'soilDark')));
        if (level === top - 1 && !beach && Math.random() > .86) color = 'grassDark';
        addVoxel(cx + x, level * step, cz + z, step, step, step, color);
      }
      if (beach && Math.random() > .91) addVoxel(cx + x, (top + .5) * step + .04, cz + z, .35, .08, .35, 'sandLight');
    }
  }
}
addIsland(0, 0, 25.5, 19.7, 4.2, 0);
addIsland(39, -25, 7.2, 5.8, 2.4, 8);
addIsland(-43, 24, 8.5, 6.5, 2.7, 18);
addIsland(58, 32, 5.5, 4.4, 1.7, 30);

function topY(x, z) { return groundHeight(x, z); }
function tree(x, z, scale = 1) {
  const y = topY(x, z);
  if (y < 0) return;
  const s = scale;
  addVoxel(x, y + 1.15 * s, z, .62 * s, 2.3 * s, .62 * s, 'wood');
  addVoxel(x, y + 2.35 * s, z, .82 * s, .35 * s, .82 * s, 'woodLight');
  for (let layer = 0; layer < 3; layer++) {
    const width = (2.65 - layer * .48) * s;
    const yy = y + (3.0 + layer * .72) * s;
    addVoxel(x, yy, z, width, .82 * s, width, layer === 1 ? 'leafLight' : 'leaf');
    addVoxel(x + .72 * s, yy + .12 * s, z + .2 * s, .82 * s, .68 * s, .82 * s, 'leafDark');
    addVoxel(x - .68 * s, yy + .1 * s, z - .18 * s, .8 * s, .7 * s, .8 * s, 'leafLight');
  }
  addVoxel(x, y + 5.25 * s, z, .72 * s, .65 * s, .72 * s, 'leafLight');
}
function house(x, z, wall, roof, sx = 5.2, sz = 4.5) {
  const y = topY(x, z);
  if (y < 0) return;
  addVoxel(x, y + .95, z, sx, 1.9, sz, wall);
  addVoxel(x, y + 1.96, z, sx + .24, .24, sz + .24, 'woodDark');
  addVoxel(x, y + 2.35, z, sx + .65, .55, sz + .55, roof);
  addVoxel(x, y + 2.78, z, sx * .64, .42, sz * .72, roof);
  addVoxel(x, y + 3.1, z, sx * .3, .25, sz * .4, 'roofLight');
  addVoxel(x + .35, y + .7, z - sz / 2 - .055, .82, 1.35, .12, 'woodDark');
  for (const dx of [-1.35, 1.35]) {
    addVoxel(x + dx, y + 1.05, z - sz / 2 - .07, .7, .72, .12, 'tealLight');
    addVoxel(x + dx, y + 1.05, z - sz / 2 - .14, .1, .86, .08, 'wood');
    addVoxel(x + dx, y + 1.05, z - sz / 2 - .14, .82, .1, .08, 'wood');
  }
  addVoxel(x, y + 3.02, z, .25, .6, .25, 'woodDark');
}
function rock(x, z, s = 1) {
  const y = topY(x, z);
  if (y < 0) return;
  addVoxel(x, y + .35 * s, z, 1.1 * s, .7 * s, .9 * s, 'stone');
  addVoxel(x + .22 * s, y + .78 * s, z - .08 * s, .7 * s, .48 * s, .65 * s, 'stoneLight');
}
function lantern(x, z) {
  const y = topY(x, z);
  if (y < 0) return;
  addVoxel(x, y + .9, z, .16, 1.8, .16, 'woodDark');
  addVoxel(x, y + 1.8, z, .62, .48, .62, 'wood');
  addVoxel(x, y + 1.82, z, .34, .28, .34, 'flower');
}
function pier() {
  const y = 1.12;
  for (let z = 14.5; z <= 24; z += 1.25) {
    for (let x = -2.6; x <= 2.6; x += 1.3) {
      addVoxel(x, y, z, 1.25, .24, 1.25, (Math.round(x + z) % 2) ? 'wood' : 'woodLight');
    }
  }
  for (const x of [-2.55, 2.55]) {
    for (let z = 15; z <= 24; z += 2.5) {
      addVoxel(x, .15, z, .36, 2.2, .36, 'woodDark');
      addVoxel(x, 2.05, z, .42, .22, .42, 'woodLight');
    }
  }
  for (const z of [16, 21.5]) {
    addVoxel(0, 1.62, z, 5.3, .16, .16, 'woodDark');
  }
  for (const x of [-2.55, 2.55]) {
    addVoxel(x, 1.65, 19, .16, .16, 7.8, 'woodDark');
  }
}
function boat(x, z, s = 1) {
  const y = .7;
  addVoxel(x, y, z, 4.5 * s, .42 * s, 1.5 * s, 'woodDark');
  addVoxel(x - 1.5 * s, y + .3 * s, z, 1.25 * s, .35 * s, 1.5 * s, 'wood');
  addVoxel(x + 1.5 * s, y + .3 * s, z, 1.25 * s, .35 * s, 1.5 * s, 'wood');
  addVoxel(x, y + 1.5 * s, z, .16 * s, 2.8 * s, .16 * s, 'woodDark');
  addVoxel(x - .05 * s, y + 1.75 * s, z, 1.65 * s, 1.9 * s, .08 * s, 'plasterLight');
}
function steps(x, z, count, direction = 1) {
  const y = topY(x, z);
  for (let i = 0; i < count; i++) {
    addVoxel(x, y - i * .3, z + i * direction * .8, 2.6, .28, .8, 'stoneLight');
  }
}

// Main island landmarks: a compact seaside settlement, layered vegetation and a long pier.
house(-9, -4, palette.plaster, palette.roof, 5.6, 4.7);
house(-15, 1, palette.teal, palette.roofLight, 4.8, 4.2);
house(8, 2, palette.plasterLight, palette.roof, 4.8, 4.1);
house(13, -5, palette.plaster, palette.teal, 4.2, 4);
house(-3, -10, palette.tealLight, palette.roof, 4.3, 3.8);
pier();
boat(5.5, 22.5, .85);
steps(1, 11.5, 5, 1);
for (const [x, z, s] of [
  [-21,-8,1.2],[-18,10,1],[-12,13,.9],[-5,15,1.05],[7,13,1.1],[17,8,1.1],[20,-2,.95],
  [18,-12,1.2],[10,-14,.9],[1,-15,1.05],[-9,-14,.9],[-20,1,1.1],[-4,4,.9],[5,-4,1.05]
]) tree(x, z, s);
for (const [x,z,s] of [[-22,4,1.3],[-18,-12,.9],[20,4,1.2],[14,13,.8],[-4,-17,1.1],[3,8,.8],[17,-9,.9]]) rock(x,z,s);
for (const [x,z] of [[-5,9],[5,8],[-12,-7],[12,-10],[-19,5],[19,0]]) lantern(x,z);

// A few tiny color accents make the island feel built, not like a flat block test map.
for (const [x,z,c] of [[-11,6,'flower'],[-10,7,'white'],[10,10,'flower'],[11,10,'white'],[16,1,'flower'],[-17,-5,'white'],[3,-13,'flower']]) {
  const y = topY(x,z);
  if (y > 0) addVoxel(x,y+.12,z,.22,.22,.22,c);
}

// Merge the entire static voxel environment into one InstancedMesh with per-instance colors.
const voxelMaterial = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, vertexColors: true, flatShading: true });
const voxelMesh = new THREE.InstancedMesh(cubeGeometry, voxelMaterial, voxelItems.length);
voxelMesh.castShadow = false;
voxelMesh.receiveShadow = false;
const dummy = new THREE.Object3D();
const tmpColor = new THREE.Color();
voxelItems.forEach((v, i) => {
  dummy.position.set(v.x, v.y, v.z);
  dummy.scale.set(v.sx, v.sy, v.sz);
  dummy.rotation.set(0, 0, 0);
  dummy.updateMatrix();
  voxelMesh.setMatrixAt(i, dummy.matrix);
  voxelMesh.setColorAt(i, tmpColor.setHex(v.color));
});
voxelMesh.instanceMatrix.needsUpdate = true;
if (voxelMesh.instanceColor) voxelMesh.instanceColor.needsUpdate = true;
scene.add(voxelMesh);

// Ocean: a subdivided plane with subtle animated wave displacement.
const waterGeometry = new THREE.PlaneGeometry(260, 260, 72, 72);
waterGeometry.rotateX(-Math.PI / 2);
const waterMaterial = new THREE.MeshStandardMaterial({ color: 0x368e9d, roughness: .28, metalness: .06, transparent: true, opacity: .96 });
const water = new THREE.Mesh(waterGeometry, waterMaterial);
water.position.y = -.22;
water.receiveShadow = true;
scene.add(water);
const waterBase = waterGeometry.attributes.position.array.slice();
const foamMaterial = new THREE.MeshStandardMaterial({ color: 0xe5e0c2, roughness: 1 });
const foam = [];
for (let i = 0; i < 52; i++) {
  const a = (i / 52) * Math.PI * 2;
  const r = 1 + Math.sin(i * 2.1) * .025;
  const m = new THREE.Mesh(new THREE.BoxGeometry(rand(.45,1.2), .035, rand(.12,.28)), foamMaterial);
  m.position.set(Math.cos(a) * 25.4 * r, -.05, Math.sin(a) * 19.5 * r);
  m.rotation.y = -a;
  scene.add(m);
  foam.push(m);
}

// Soft stylized clouds built from a small number of blocks.
const cloudMaterial = new THREE.MeshStandardMaterial({ color: 0xf2fbf4, roughness: 1 });
const clouds = [];
function makeCloud(x,y,z,s=1) {
  const group = new THREE.Group();
  for (let i=0;i<5;i++) {
    const cube = new THREE.Mesh(cubeGeometry, cloudMaterial);
    cube.position.set((i-2)*1.05, Math.sin(i*1.7)*.18, Math.cos(i*2)*.25);
    cube.scale.set(1.65, .72 + (i%2)*.22, 1.1);
    group.add(cube);
  }
  group.position.set(x,y,z);
  group.scale.setScalar(s);
  scene.add(group);
  clouds.push({group,speed:rand(.22,.48)});
}
makeCloud(-30,18,-24,2.4);
makeCloud(20,22,-32,2.8);
makeCloud(36,16,8,2.1);
makeCloud(-38,19,18,2.3);
makeCloud(4,24,35,2.4);

// Sun disc and distant island silhouettes.
const sunDisc = new THREE.Mesh(new THREE.SphereGeometry(5,20,16), new THREE.MeshBasicMaterial({ color: 0xffe2a7 }));
sunDisc.position.set(-62,43,-105);
scene.add(sunDisc);
const farSea = new THREE.Mesh(new THREE.PlaneGeometry(700,700), new THREE.MeshBasicMaterial({color:0x6babb0}));
farSea.rotation.x=-Math.PI/2;
farSea.position.y=-.45;
farSea.position.z=-30;
scene.add(farSea);

// Player: a small, fully voxel-styled explorer with pivoted limbs for readable movement.
const player = new THREE.Group();
const visual = new THREE.Group();
player.add(visual);
const playerMats = {
  skin: new THREE.MeshStandardMaterial({color:0xdcae83,roughness:1}),
  shirt: new THREE.MeshStandardMaterial({color:0x2e7182,roughness:1}),
  shirtLight: new THREE.MeshStandardMaterial({color:0x4e9b9b,roughness:1}),
  pants: new THREE.MeshStandardMaterial({color:0x354b59,roughness:1}),
  boots: new THREE.MeshStandardMaterial({color:0x473a35,roughness:1}),
  hair: new THREE.MeshStandardMaterial({color:0x49352e,roughness:1}),
  eye: new THREE.MeshStandardMaterial({color:0x182d35,roughness:1}),
  scarf: new THREE.MeshStandardMaterial({color:0xe1a45e,roughness:1})
};
function part(parent, material, sx, sy, sz, x, y, z) {
  const mesh = new THREE.Mesh(cubeGeometry, material);
  mesh.scale.set(sx,sy,sz);
  mesh.position.set(x,y,z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
part(visual, playerMats.shirt, .88, 1.02, .54, 0, 1.55, 0);
part(visual, playerMats.scarf, .94, .18, .58, 0, 2.03, 0);
part(visual, playerMats.skin, .72, .72, .68, 0, 2.48, -.015);
part(visual, playerMats.hair, .78, .22, .74, 0, 2.87, .02);
part(visual, playerMats.hair, .84, .18, .82, 0, 2.75, .02);
for (const ex of [-.19,.19]) part(visual, playerMats.eye, .075,.085,.045,ex,2.5,-.365);
const armPivots = [];
for (const x of [-.57,.57]) {
  const pivot = new THREE.Group();
  pivot.position.set(x,1.9,0);
  visual.add(pivot);
  part(pivot,playerMats.shirtLight,.3,.35,.34,0,-.13,0);
  part(pivot,playerMats.skin,.27,.62,.3,0,-.57,0);
  armPivots.push(pivot);
}
const legPivots = [];
for (const x of [-.23,.23]) {
  const pivot = new THREE.Group();
  pivot.position.set(x,.98,0);
  visual.add(pivot);
  part(pivot,playerMats.pants,.34,.62,.38,0,-.31,0);
  part(pivot,playerMats.boots,.36,.2,.5,0,-.68,-.045);
  legPivots.push(pivot);
}
scene.add(player);

const state = {
  started:false, paused:false, pointerLocked:false, dragFallback:false, dragging:false,
  yaw:0, pitch:.34, distance:8.7, verticalVelocity:0, grounded:true,
  velocity:new THREE.Vector3(), keys:Object.create(null), touchLook:false
};
const blockers = [
  {x:-9,z:-4,rx:3.4,rz:3.0},{x:-15,z:1,rx:3,rz:2.8},{x:8,z:2,rx:2.8,rz:2.7},
  {x:13,z:-5,rx:2.6,rz:2.5},{x:-3,z:-10,rx:2.5,rz:2.5}
];
const cameraRay = new THREE.Raycaster();
const cameraTarget = new THREE.Vector3();
const cameraDesired = new THREE.Vector3();
const cameraDirection = new THREE.Vector3();
const cameraObstacles = [voxelMesh];

function resetKeys(){ for(const key of Object.keys(state.keys)) state.keys[key]=false; }
function toast(message) {
  const el=$('toast');
  el.textContent=message;
  el.classList.add('show');
  clearTimeout(toast.timer);
  toast.timer=setTimeout(()=>el.classList.remove('show'),2200);
}
function requestLock() {
  if (!state.started || state.paused || matchMedia('(pointer:coarse)').matches) return;
  const canvas=renderer.domElement;
  if (document.pointerLockElement===canvas) return;
  try {
    const result=canvas.requestPointerLock();
    if (result && typeof result.catch==='function') result.catch(()=>{state.dragFallback=true;toast('Có thể kéo chuột trên màn hình để xoay camera.');});
  } catch {
    state.dragFallback=true;
    toast('Có thể kéo chuột trên màn hình để xoay camera.');
  }
}
function beginGame() {
  state.started=true;
  state.paused=false;
  $('startScreen').classList.add('leaving');
  $('hud').classList.remove('hidden');
  $('loading').classList.add('hidden');
  if (!matchMedia('(pointer:coarse)').matches) requestLock();
  else $('lookHint').textContent='KÉO MÀN HÌNH ĐỂ XOAY CAMERA';
}
function pauseGame(unlock=true) {
  if (!state.started) return;
  state.paused=true;
  resetKeys();
  $('pauseOverlay').classList.remove('hidden');
  if (unlock && document.pointerLockElement) document.exitPointerLock();
}
function resumeGame() {
  state.paused=false;
  $('pauseOverlay').classList.add('hidden');
  if (!matchMedia('(pointer:coarse)').matches) requestLock();
}
function returnToTitle() {
  state.started=false;
  state.paused=false;
  resetKeys();
  if (document.pointerLockElement) document.exitPointerLock();
  $('pauseOverlay').classList.add('hidden');
  $('hud').classList.add('hidden');
  $('startScreen').classList.remove('leaving');
  player.position.set(0,groundHeight(0,13.5),13.5);
  state.velocity.set(0,0,0);
  state.yaw=0;
  state.pitch=.34;
}
$('playButton').addEventListener('click',beginGame);
$('pauseButton').addEventListener('click',()=>pauseGame());
$('resumeButton').addEventListener('click',resumeGame);
$('backToTitle').addEventListener('click',returnToTitle);
document.addEventListener('pointerlockchange',()=>{
  state.pointerLocked=document.pointerLockElement===renderer.domElement;
  if (state.pointerLocked) {
    state.dragging=false;
    state.dragFallback=false;
  }
  $('lookHint').classList.toggle('hidden',state.pointerLocked || matchMedia('(pointer:coarse)').matches);
  if (!state.pointerLocked && state.started && !state.paused && !matchMedia('(pointer:coarse)').matches && !state.dragging) {
    pauseGame(false);
  }
});
document.addEventListener('pointerlockerror',()=>{
  state.dragFallback=true;
  $('lookHint').classList.remove('hidden');
  toast('Không khóa được chuột — hãy kéo chuột để xoay camera.');
});
document.addEventListener('mousemove',(event)=>{
  if (!state.started || state.paused || !state.pointerLocked) return;
  state.yaw -= event.movementX * .0024;
  state.pitch = clamp(state.pitch + event.movementY * .002, .12, .92);
});
renderer.domElement.addEventListener('pointerdown',(event)=>{
  if (!state.started || state.paused) return;
  if (event.pointerType==='mouse' && !state.pointerLocked) {
    // Begin drag immediately; Pointer Lock takes over only if the browser accepts it.
    state.dragging=true;
    state.dragFallback=true;
    state.lastTouchX=event.clientX;
    state.lastTouchY=event.clientY;
    renderer.domElement.setPointerCapture?.(event.pointerId);
    requestLock();
  } else if (event.pointerType!=='mouse') {
    state.dragging=true;
    state.touchLook=true;
    renderer.domElement.setPointerCapture?.(event.pointerId);
    state.lastTouchX=event.clientX;
    state.lastTouchY=event.clientY;
  }
});
renderer.domElement.addEventListener('pointermove',(event)=>{
  if (!state.started || state.paused || !state.dragging || (event.pointerType==='mouse' && state.pointerLocked)) return;
  if (state.touchLook || state.dragFallback) {
    const dx=event.clientX-(state.lastTouchX ?? event.clientX);
    const dy=event.clientY-(state.lastTouchY ?? event.clientY);
    state.lastTouchX=event.clientX;
    state.lastTouchY=event.clientY;
    const sensitivity=event.pointerType==='mouse' ? .0045 : .0035;
    state.yaw-=dx*sensitivity;
    state.pitch=clamp(state.pitch+dy*sensitivity,.12,.92);
  }
});
function endDrag(){state.dragging=false;state.touchLook=false;}
renderer.domElement.addEventListener('pointerup',endDrag);
renderer.domElement.addEventListener('pointercancel',endDrag);
renderer.domElement.addEventListener('lostpointercapture',endDrag);

window.addEventListener('keydown',(event)=>{
  if (['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.code)) event.preventDefault();
  state.keys[event.code]=true;
  if (event.code==='Escape' && state.started && !state.paused && !state.pointerLocked) pauseGame(false);
});
window.addEventListener('keyup',(event)=>{state.keys[event.code]=false;});
window.addEventListener('blur',resetKeys);
document.addEventListener('visibilitychange',()=>{if(document.hidden && state.started && !state.paused) pauseGame();});

function bindHoldButton(button,key) {
  const el=$(button);
  const down=(event)=>{event.preventDefault();state.keys[key]=true;el.setPointerCapture?.(event.pointerId);};
  const up=(event)=>{event.preventDefault();state.keys[key]=false;};
  el.addEventListener('pointerdown',down);
  ['pointerup','pointercancel','lostpointercapture','pointerleave'].forEach(name=>el.addEventListener(name,up));
}
document.querySelectorAll('[data-key]').forEach(el=>{
  const key=el.dataset.key;
  const down=e=>{e.preventDefault();state.keys[key]=true;el.setPointerCapture?.(e.pointerId);};
  const up=e=>{e.preventDefault();state.keys[key]=false;};
  el.addEventListener('pointerdown',down);
  ['pointerup','pointercancel','lostpointercapture','pointerleave'].forEach(name=>el.addEventListener(name,up));
});
bindHoldButton('mobileJump','Space');

function isBlocked(x,z) {
  for (const b of blockers) {
    if (Math.abs(x-b.x)<b.rx && Math.abs(z-b.z)<b.rz) return true;
  }
  return false;
}
function updatePlayer(dt,time) {
  const forward=new THREE.Vector3(Math.sin(state.yaw),0,-Math.cos(state.yaw));
  const right=new THREE.Vector3(Math.cos(state.yaw),0,Math.sin(state.yaw));
  const input=new THREE.Vector3();
  if (state.keys.KeyW || state.keys.ArrowUp) input.add(forward);
  if (state.keys.KeyS || state.keys.ArrowDown) input.sub(forward);
  if (state.keys.KeyD || state.keys.ArrowRight) input.add(right);
  if (state.keys.KeyA || state.keys.ArrowLeft) input.sub(right);
  const moving=input.lengthSq()>.001;
  if (moving) input.normalize();
  const sprint=state.keys.ShiftLeft || state.keys.ShiftRight;
  const speed=sprint?9.1:6.1;
  const targetVelocity=input.multiplyScalar(speed);
  const acceleration=moving?18:13;
  state.velocity.x=THREE.MathUtils.damp(state.velocity.x,targetVelocity.x,acceleration,dt);
  state.velocity.z=THREE.MathUtils.damp(state.velocity.z,targetVelocity.z,acceleration,dt);

  const oldX=player.position.x, oldZ=player.position.z;
  let nextX=oldX+state.velocity.x*dt;
  let nextZ=oldZ+state.velocity.z*dt;
  const r=Math.sqrt((nextX/24.8)**2+(nextZ/18.9)**2);
  if (r>.955) {
    const scale=.955/r;
    nextX*=scale;
    nextZ*=scale;
    state.velocity.x*=.2;
    state.velocity.z*=.2;
  }
  if (isBlocked(nextX,nextZ)) {
    if (!isBlocked(nextX,oldZ)) nextZ=oldZ;
    else if (!isBlocked(oldX,nextZ)) nextX=oldX;
    else {nextX=oldX;nextZ=oldZ;}
  }
  const currentFloor=groundHeight(oldX,oldZ);
  const nextFloor=groundHeight(nextX,nextZ);
  if (nextFloor<0 || nextFloor-currentFloor>1.45) {
    nextX=oldX;nextZ=oldZ;
    state.velocity.x*=.15;state.velocity.z*=.15;
  }
  player.position.x=nextX;
  player.position.z=nextZ;

  const floor=groundHeight(player.position.x,player.position.z);
  if (state.keys.Space && state.grounded) {
    state.verticalVelocity=8.3;
    state.grounded=false;
  }
  state.verticalVelocity-=22*dt;
  player.position.y+=state.verticalVelocity*dt;
  if (player.position.y<=floor) {
    player.position.y=floor;
    state.verticalVelocity=0;
    state.grounded=true;
  }
  if (moving) {
    const desiredYaw=Math.atan2(state.velocity.x,-state.velocity.z);
    let delta=THREE.MathUtils.euclideanModulo(desiredYaw-player.rotation.y+Math.PI,Math.PI*2)-Math.PI;
    player.rotation.y+=delta*Math.min(1,dt*12);
  }
  const stride=moving?Math.sin(time*10.5)*(sprint?.72:.48):0;
  legPivots[0].rotation.x=stride;
  legPivots[1].rotation.x=-stride;
  armPivots[0].rotation.x=-stride*.65;
  armPivots[1].rotation.x=stride*.65;
  // Bob the visual model only; never accumulate animation offset into physics height.
  visual.position.y = moving ? Math.abs(Math.sin(time * 10.5)) * 0.045 : 0;
}

function updateCamera(dt) {
  cameraTarget.set(player.position.x,player.position.y+1.72,player.position.z);
  const horizontal=Math.cos(state.pitch)*state.distance;
  cameraDesired.set(
    cameraTarget.x-Math.sin(state.yaw)*horizontal,
    cameraTarget.y+Math.sin(state.pitch)*state.distance,
    cameraTarget.z+Math.cos(state.yaw)*horizontal
  );
  cameraDirection.copy(cameraDesired).sub(cameraTarget);
  const distance=cameraDirection.length();
  cameraDirection.normalize();
  cameraRay.set(cameraTarget,cameraDirection);
  cameraRay.far=distance;
  const hits=cameraRay.intersectObjects(cameraObstacles,false);
  let safeDistance=distance;
  if (hits.length) safeDistance=Math.max(2.3,hits[0].distance-.45);
  cameraDesired.copy(cameraTarget).addScaledVector(cameraDirection,safeDistance);
  const smoothing=1-Math.exp(-dt*10);
  camera.position.lerp(cameraDesired,smoothing);
  camera.lookAt(cameraTarget);
}

function animateEnvironment(dt,time) {
  const attr=waterGeometry.attributes.position;
  for(let i=0;i<attr.count;i++){
    const x=waterBase[i*3], y=waterBase[i*3+1];
    const z = waterBase[i*3+2];
    attr.array[i*3+1]=Math.sin(x*.09+time*.8)*.055+Math.cos(z*.075-time*.55)*.045;
  }
  attr.needsUpdate=true;
  waterGeometry.computeVertexNormals();
  clouds.forEach(c=>{
    c.group.position.x+=c.speed*dt;
    if(c.group.position.x>78)c.group.position.x=-78;
  });
  foam.forEach((m,i)=>{
    m.position.y=-.04+Math.sin(time*1.2+i)*.025;
    m.scale.x=.85+Math.sin(time*1.5+i*.8)*.18;
  });
  player.position.y+=0;
}

const clock=new THREE.Clock();
let elapsed=0;
function frame() {
  requestAnimationFrame(frame);
  const dt=Math.min(clock.getDelta(),.033);
  elapsed+=dt;
  if(state.started&&!state.paused){
    updatePlayer(dt,elapsed);
    updateCamera(dt);
    animateEnvironment(dt,elapsed);
  } else {
    const target=new THREE.Vector3(15,12,24);
    camera.position.lerp(target,1-Math.exp(-dt*.55));
    camera.lookAt(0,3,0);
    animateEnvironment(dt,elapsed);
  }
  renderer.render(scene,camera);
}
function resize() {
  camera.aspect=innerWidth/innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.6));
  renderer.setSize(innerWidth,innerHeight);
}
window.addEventListener('resize',resize);

const spawnY=groundHeight(0,13.5);
player.position.set(0,spawnY,13.5);
camera.position.set(14,12,24);
camera.lookAt(0,3,0);
$('loading').classList.add('hidden');
requestAnimationFrame(frame);
