# Kinetic Workshop

A browser physics playground with webcam, pointer, and touch controls. The parts bin and Build tools let you make an original scene, mark a target, and save named variations in this browser. The physics engine, hand model, fonts, and artwork all run locally once served.

## Play the private game

[Open Kinetic Workshop](https://kinetic-workshop-ragdoll-lab.harish128411.chatgpt.site/?mode=elemental) using an account with site access. Mouse and touch work immediately. Select **Enable hand tracking**, then **Use camera** to opt in. Your browser may also ask for camera permission. Video is processed on your device. **My builds** reads saves stored in the browser for this site address.

## Run locally

From this directory, run `python3 -m http.server 8129 --bind 127.0.0.1 --directory dist`, then open http://localhost:8129. Camera use requires localhost or HTTPS.

## Battle Yard

The opening map is a three-wave defense game. Select **Start wave 1** and defend the mint gate. It has three points. Bulwarks cost two points on breach. Other enemies cost one. Start the next wave when ready. In Bow mode, hold the mouse or touch the yard, aim while drawing, then release. Hand tracking and the B key also work. All three waves cross a 22 m yard. Blue Skimmers fly over pits and take one Foam hit. Lime Vipers weave along the ground and take two. They join fast teal Scouts (1), orange Strikers (2), and slow purple Bulwarks (4). Lit chest segments show remaining health, and the bow sight identifies the robot under your aim. A direct Shockwave deals 2 damage and Blast deals 3 within its radius. A ground enemy that falls into a crater counts as stopped. Saved builds include the wave, robot health, and crater recovery timers.

## Long Yard

Long Yard is a 20-metre 3D sandbox. Hold a part in **Aim throw**, point at a destination, and release. The dotted arc previews the shot. In **Grab**, lift by dragging or pinching. Scroll while holding with a mouse, or move a pinched hand toward or away from the webcam, to change depth. Select a part from the bin to place it on the floor or stack it on a piece.

With hand tracking, pinch a ball, push toward the webcam, and open your fingers during the push. Release speed controls the throw.

The yard uses metres and a fixed 120 Hz physics step. In `dist/yard-physics.js`, positive Y points up and negative Z leads toward the far fence. Add parts and starting arrangements there. Their models, lighting, picking and camera framing live in `dist/yard-view.js`. The `DepthYard` controller shares the same hand tracking and build controls as the side-view scenes. The scene field in each saved build selects the matching simulation when loaded.

## Tools on every map

Hold a V sign (index and middle fingers up) for half a second to send a tornado along the aimed lane. Each cast takes one health point from each enemy it catches and sends it spinning away from the gate. Aim and press **T**, or tap **Tornado** for a center-lane cast. Recharge takes seven simulation seconds.

Wave a forward-facing open palm about one palm-width to either side and back within a second to send a breaking wall of water across the map. The crest lifts loose pieces and pushes enemies away from the gate. Press **G** or tap **Flood** for the same move. Recharge takes six simulation seconds.

Choose **Freeze** or **Burn**, then face an open palm toward the webcam. Freeze holds a piece in place for four seconds after contact. Burn thaws it and consumes it with sustained exposure. With the mouse, point and hold **F**.

For the bow, raise your index finger and pinky with the middle and ring fingers folded. Move your index fingertip to aim. When the sight turns green, curl just your pinky to release one arrow. A longer draw gives the arrow more speed. Opening your whole hand or losing tracking cancels the draw. With the mouse, aim and hold **B**, then release. Arrows collide with pieces and can trigger marked targets in both physics engines.

The quiver works in every map. Foam fires quickly. Blast requires 1.5 seconds of draw and scatters nearby pieces on impact. Shockwave requires 2.2 seconds, pushes a larger area and excavates the collision surface. Disturbed ground stays open for 8 simulation seconds, then rises back to its original level over 3 seconds. A fresh impact restarts recovery only where it hits. Release when the sight turns green. Keys 1, 2, and 3 switch arrow types. The charge timings live in `dist/arrow-types.js`, and `dist/battle.js` controls waves and runners.

## Extend the game

- **New scene.** Add an entry to `scenes` in `dist/physics.js`. Its setup receives a sandbox. Use `s.part('crate', x, y)`, `s.part('ball', x, y)`, or `s.dummy(x, y, true)` for a suspended dummy. The floor is at `floorY`; scale horizontal positions against `s.width`. Scene selection populates from the registry.
- **New challenge.** Set the scene’s goal text and add its win condition in `Sandbox.step()`. A player can override it with the built-in collision target using Build tools.
- **New part.** Add its display name and dimensions to `catalog`, define its visual in `paintPart` and its preview dimensions in `thumbnail` in `dist/art.js`. Rectangular and round bodies use the existing physics, grab, flick, placement, and persistence code.
- **Controls.** `dist/hands.js` converts MediaPipe landmarks into a mirrored pointer and pinch state. `dist/app.js` maps gestures and pointer events to the same simulation, manages the fixed timestep and browser-local saves, and handles UI.

Run the physics and hand-control regression checks with `node --test tests/*.mjs` using Node 22.12 or newer.

## Elemental Battle

Choose **Elemental battle · 3D** in the scene menu or open `?mode=elemental`. Start the first wave to defend the crystal gate. Hold an open palm still to launch a fireball, or hold a fist to raise stone spires. Sweep two extended fingers sideways to lift spirits inside Tide Pearls. A quick sideways open-palm swipe pushes a cluster left or right. Start each sweep over your target and relax between casts. The five spell buttons and keys 1–5 select attacks for mouse and touch. Spirit stats, wave rosters and spell behavior live in `dist/elements.js`.
