# Kinetic Workshop

A browser physics playground with webcam, pointer, and touch controls. The parts bin and Build tools let you make an original scene, mark a target, and save named variations in this browser. The physics engine, hand model, fonts, and artwork all run locally once served.

## Run locally

From this directory, run `python3 -m http.server 8129 --bind 127.0.0.1 --directory dist`, then open http://localhost:8129. Camera use requires localhost or HTTPS.

## Extend the game

- **New scene.** Add an entry to `scenes` in `dist/physics.js`. Its setup receives a sandbox. Use `s.part('crate', x, y)`, `s.part('ball', x, y)`, or `s.dummy(x, y, true)` for a suspended dummy. The floor is at `floorY`; scale horizontal positions against `s.width`. Scene selection populates from the registry.
- **New challenge.** Set the scene’s goal text and add its win condition in `Sandbox.step()`. A player can override it with the built-in collision target using Build tools.
- **New part.** Add its display name and dimensions to `catalog`, define its visual in `paintPart` and its preview dimensions in `thumbnail` in `dist/art.js`. Rectangular and round bodies use the existing physics, grab, flick, placement, and persistence code.
- **Controls.** `dist/hands.js` converts MediaPipe landmarks into a mirrored pointer and pinch state. `dist/app.js` maps gestures and pointer events to the same simulation, manages the fixed timestep and browser-local saves, and handles UI.

Run the physics and hand-control regression checks with `node --test tests/*.mjs` using Node 22.12 or newer.
