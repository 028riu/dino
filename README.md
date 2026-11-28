# FRUITBOUND — Voxel Seas

A browser-based 3D voxel island exploration foundation built with Three.js.

## Build 0.2.0 — World & Controls Foundation

This build intentionally focuses on the technical and visual foundation. Gameplay systems such as quests, combat, fruit abilities, enemies, XP and inventory are not included yet.

### World
- Rebuilt tropical island with layered voxel terrain, beach shelves and rocky underlayers
- Distant satellite islands and open ocean
- Instanced voxel environment to reduce draw calls
- Hand-built voxel houses, pier, boat, palms, rocks, lanterns and small environmental details
- Animated ocean surface, drifting clouds, atmospheric fog and directional shadows
- Warm, consistent color palette and a fully voxel-styled player character

### Controls
- WASD / arrow keys: move relative to camera direction
- Mouse: camera look (click the world to capture pointer; Escape releases it)
- Shift: sprint
- Space: jump
- If Pointer Lock is unavailable, drag the world with the mouse
- Mobile: on-screen directional pad and jump; drag the world to rotate the camera

### Run locally
Use VS Code Live Server or another local HTTP server. Three.js is loaded as an ES module from jsDelivr, so an internet connection is required.

### Technical notes
- Player movement uses acceleration and damping instead of instant position jumps
- Camera follows the player with smoothed orbit and terrain/object clipping checks
- Keyboard state is reset on window blur and pause
- Terrain height is sampled consistently by both world generation and player movement
- Static voxel environment is batched into a single InstancedMesh
- Responsive desktop/mobile HUD
- No external game assets are required

## Inspirations and implementation references
- Three.js Pointer Lock API concepts: https://threejs.org/docs/pages/PointerLockControls.html
- Three.js voxel terrain optimization study: https://github.com/Tarcizioo/Voxel-Terrain-Engine
- Modular browser voxel architecture study: https://github.com/aleksanderpalamar/voxterra
- Blox Fruits' broad island-exploration and progression structure informed the long-term world direction; this prototype does not copy its assets, code, branding or maps.

## Current scope
This is a world and controls prototype, not a complete RPG. Verify camera lock behavior in a desktop browser and touch controls on a mobile browser before expanding gameplay.
