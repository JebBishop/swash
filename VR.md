# Swash VR for Valve Index

[Launch Swash VR](https://swash-vr.vercel.app/?vr=1) · [Stereo preview](https://swash-vr.vercel.app/?stereo=1) · [Standard desktop](https://swash-ten.vercel.app/)

The hosted version runs in Chrome without Node.js, Git or a local server. WebGPU support in WebXR is experimental. The settings below are starting points for a Valve Index and RTX 4080 Super on Windows. Performance and controller mappings still need testing on the headset.

## Set up SteamVR

1. Start SteamVR and confirm the Index, both controllers and base stations are tracking.
2. On your desktop, open **SteamVR → Settings → OpenXR**. If the tab is hidden, select **Show** under **Advanced Settings**.
3. Check **Current OpenXR Runtime**. If it lists another runtime, click **Set SteamVR as OpenXR Runtime**. This changes the default for other OpenXR apps too.
4. Under **Video**, start at **90 Hz** with **Render Resolution** set to **Custom, 100%**. Leave **Motion Smoothing** at its default.

## Set up Chrome

Update Chrome, then paste each Chrome address below into the address bar.

1. Open `chrome://settings/system` and turn on **Use graphics acceleration when available**.
2. Set both experimental flags to **Enabled** if they appear in your Chrome version.
   - **WebXR Projection Layers** — `chrome://flags/#webxr-projection-layers`
   - **WebXR/WebGPU Binding** — `chrome://flags/#webxr-webgpu-binding`
3. Click **Relaunch** to apply the changes.
4. Open `chrome://gpu`. Look for **WebGPU: Hardware accelerated** and confirm Chrome recognizes the NVIDIA GPU.

See [Chrome’s WebGPU troubleshooting guide](https://developer.chrome.com/docs/web-platform/webgpu/troubleshooting-tips) and [WebGPU in WebXR](https://toji.dev/2025/03/03/experimenting-with-webgpu-in-webxr.html) for background.

## Test the headset connection

Keep SteamVR running. Open each sample in Chrome, click **Enter XR** and allow virtual reality access when prompted. Exit the first session before starting the second.

| Test | Expected result in the Index |
| --- | --- |
| 1. [Standard WebXR session](https://immersive-web.github.io/webxr-samples/immersive-vr-session.html) | A simple WebGL scene appears in the headset. |
| 2. [WebGPU VR sample](https://immersive-web.github.io/webxr-samples/webgpu/vr-barebones.html) | A rainbow triangle appears in the headset. |

If the first test fails, check tracking, the active OpenXR runtime and Chrome’s **Virtual reality** site permission. If only the second fails, check WebGPU acceleration and the two flags. Chrome builds vary in their support for WebGPU in WebXR.

## Launch the hosted VR version

Exit the sample, keep SteamVR open and choose a preset below. Wait for Swash to finish loading, click **Enter VR** and allow virtual reality access for the Swash site.

| Preset | Swash quality | XR resolution scale |
| --- | --- | --- |
| [Start here](https://swash-vr.vercel.app/?vr=1&quality=low&vrScale=0.65) | Low | 65% |
| [Performance](https://swash-vr.vercel.app/?vr=1&quality=low&vrScale=0.5) | Low | 50% |
| [More detail](https://swash-vr.vercel.app/?vr=1&quality=medium&vrScale=0.75) | Medium | 75% |

These scales apply inside Swash. Leave SteamVR at 100% while comparing them. Exit VR before switching presets.

## Optional local Windows package

1. Install Node.js LTS from https://nodejs.org/ if needed. Extract the entire ZIP to a folder.
2. Start SteamVR. Confirm the headset and both controllers track. Select SteamVR as the active OpenXR runtime in SteamVR settings if needed.
3. Run Start-Swash.cmd and leave its window open. It serves only the dist folder on the local machine.
4. Open http://127.0.0.1:5180/?vr=1 in Chrome with hardware acceleration enabled. Allow the shaders to finish loading. Click Enter VR, approve the browser prompt and put on the headset.
5. Exit via SteamVR or the browser's Exit VR button. Press Ctrl+C in the server window to stop it. Open http://127.0.0.1:5180/ for ordinary desktop play.

## Headset-free stereo preview

Open the [hosted stereo preview](https://swash-vr.vercel.app/?stereo=1) or visit http://127.0.0.1:5180/?stereo=1 with the local server running. For Vite, append `/?stereo=1` to its local address. The Windows launcher also accepts `/stereo.html?stereo=1`.

Drag to look around, move with WASD, use Q and E to move down and up, and press R to reset. The preview renders two views 64 mm apart on the same screen. It requires WebGPU and runs without SteamVR. Head tracking and controller input still require a headset.

## VR controls

- Look, lean and move within your tracked play space. The first tracked pose sets your starting direction. No physical collision boundaries are simulated.
- Hold the left trigger and point at nearby ground. Release on a green ring to teleport. The right stick turns in 30 degree steps.
- Point the right controller at sand. Hold trigger to dig or squeeze the grip to pile sand. Press right A to spawn a pebble in front of you.
- Aim the right controller at a loose object. Hold trigger to pull it toward the controller. Release with a small wrist movement to toss it. Use the ring to aim. There are no hand models or finger tracking.
- These mappings assume the standard WebXR gamepad layout. Controller behavior and the headset view need hardware testing.

## Troubleshooting

If both samples work but Swash fails, check the Swash site’s **Virtual reality** permission and reload. Record any error shown in the desktop panel along with your Chrome version and which tests passed.

The desktop panel counts submitted XR frames per second. Check SteamVR frame timing too. If motion is uneven, try the 50% preset. Stop if movement feels uncomfortable.

## Building from the repository

Use Git LFS to populate public assets, then npm ci and npm run dev with Node 22 or 24. Append /?vr=1 to the URL printed by Vite. The prebuilt Windows package already includes these assets and needs no npm install.

To use the included Windows launcher from a source checkout, run `git lfs pull`, `npm ci` and `npm run build` first. Then run `Start-Swash.cmd` from the repository root. Rebuild after pulling source changes.
