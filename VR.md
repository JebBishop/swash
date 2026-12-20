# Swash VR for Valve Index

Experimental WebXR build for Windows, SteamVR and Chrome. Start with the headset at 90 Hz and the default low preset. No performance target has been verified on an Index.

## Run the Windows package

1. Install Node.js LTS from https://nodejs.org/ if needed. Extract the entire ZIP to a folder.
2. Start SteamVR. Confirm the headset and both controllers track. Select SteamVR as the active OpenXR runtime in SteamVR settings if needed.
3. Run Start-Swash.cmd and leave its window open. It serves only the dist folder on the local machine.
4. Open http://127.0.0.1:5180/?vr=1 in Chrome with hardware acceleration enabled. Allow the shaders to finish loading. Click Enter VR, approve the browser prompt and put on the headset.
5. Exit via SteamVR or the browser's Exit VR button. Press Ctrl+C in the server window to stop it. Open http://127.0.0.1:5180/ for ordinary desktop play.

## Headset-free stereo preview

Open http://127.0.0.1:5180/?stereo=1 with the local server running. For Vite, append `/?stereo=1` to its local address. The Windows launcher also accepts `/stereo.html?stereo=1`.

Drag to look around, move with WASD, use Q and E to move down and up, and press R to reset. The preview renders two views 64 mm apart on the same screen. It requires WebGPU and runs without SteamVR. Head tracking and controller input still require a headset.

## VR controls

- Look, lean and move within your tracked play space. The first tracked pose sets your starting direction. No physical collision boundaries are simulated.
- Hold the left trigger and point at nearby ground. Release on a green ring to teleport. The right stick turns in 30 degree steps.
- Point the right controller at sand. Hold trigger to dig or squeeze the grip to pile sand. Press right A to spawn a pebble in front of you.
- Aim the right controller at a loose object. Hold trigger to pull it toward the controller. Release with a small wrist movement to toss it. Use the ring to aim. There are no hand models or finger tracking.
- These mappings assume the standard WebXR gamepad layout. Controller behavior and the headset view need hardware testing.

## Troubleshooting

If Enter VR is unavailable or the session request fails, confirm Chrome can run the WebGPU VR sample at https://immersive-web.github.io/webxr-samples/webgpu/vr-barebones.html . Check chrome://flags for WebXR/WebGPU Binding and WebXR Projection Layers if available. Restart Chrome after changes. Browser support varies. If the sample also fails, check the runtime and browser before changing Swash.

The desktop panel reports submitted XR frames per second, not compositor timing. Check SteamVR frame timing too. If motion is uneven, try http://127.0.0.1:5180/?vr=1&vrScale=0.5 . Default scale is 0.65. For more detail try http://127.0.0.1:5180/?vr=1&quality=medium&vrScale=0.75 . Restart the VR session after reloading. Stop if movement feels uncomfortable.

## Building from the repository

Use Git LFS to populate public assets, then npm ci and npm run dev with Node 22 or 24. Append /?vr=1 to the URL printed by Vite. The prebuilt Windows package already includes these assets and needs no npm install.

To use the included Windows launcher from a source checkout, run `git lfs pull`, `npm ci` and `npm run build` first. Then run `Start-Swash.cmd` from the repository root. Rebuild after pulling source changes.
