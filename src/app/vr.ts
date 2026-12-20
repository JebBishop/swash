import { Euler, Quaternion, Vector3 } from 'three/webgpu';
import type { App } from './App.ts';

// WebXR WebGPU bindings are still missing from @types/webxr.
interface Binding {
  getPreferredColorFormat(): GPUTextureFormat;
  createProjectionLayer(init: { colorFormat: GPUTextureFormat; scaleFactor: number }): XRProjectionLayer;
  getViewSubImage(layer: XRProjectionLayer, view: XRView): {
    colorTexture: GPUTexture;
    getViewDescriptor(): GPUTextureViewDescriptor;
    viewport: XRViewport;
  };
}
declare const XRGPUBinding: new (session: XRSession, device: GPUDevice) => Binding;

const up = new Vector3(0, 1, 0);
const position = (t: XRRigidTransform) => new Vector3(t.position.x, t.position.y, t.position.z);
const rotation = ({ orientation: q }: XRRigidTransform) => new Quaternion(q.x, q.y, q.z, q.w);
const yaw = (q: Quaternion) => new Euler().setFromQuaternion(q, 'YXZ').y;

class Rig {
  private origin = new Vector3();
  private turn = new Quaternion();
  private ready = false;
  private latched = false;
  private aiming = false;
  private held = false;
  private pressed = false;
  private spawnDown = false;
  private last = new Vector3();
  private speed = new Vector3();
  private pointer?: Vector3;
  private valid = false;

  constructor(private app: App) {}

  private world(t: XRRigidTransform): Vector3 {
    return position(t).applyQuaternion(this.turn).add(this.origin);
  }

  pose(t: XRRigidTransform): void {
    const camera = this.app.view.camera;
    camera.position.copy(this.world(t));
    camera.quaternion.copy(this.turn).multiply(rotation(t));
  }

  marker(view: XRView): number[] | undefined {
    if (!this.pointer) return;
    const camera = this.app.view.camera;
    const v = this.pointer.clone().sub(camera.position).applyQuaternion(camera.quaternion.clone().invert());
    if (v.z > -0.05) return;
    const p = view.projectionMatrix;
    return [(1 - p[0] * v.x / v.z - p[8]) / 2, (1 + p[5] * v.y / v.z + p[9]) / 2, +this.valid, 1];
  }

  cancel(): void {
    if (this.held) this.app.physics.release();
    this.held = this.pressed = this.aiming = this.spawnDown = false;
    this.pointer = undefined;
  }

  update(head: XRRigidTransform, frame: XRFrame, space: XRReferenceSpace, dt: number): void {
    const { view, physics, world } = this.app;
    if (!this.ready) {
      const { x, z } = view.camera.position;
      this.turn.setFromAxisAngle(up, yaw(view.camera.quaternion) - yaw(rotation(head)));
      this.origin.set(x, 0, z).sub(position(head).applyQuaternion(this.turn));
      this.origin.y = physics.sample(x, z).sand;
      this.ready = true;
    }
    this.pose(head);
    if (frame.session.visibilityState !== 'visible') { this.cancel(); return; }
    const inputs = Array.from(frame.session.inputSources);
    const left = inputs.find(i => i.handedness === 'left');
    const right = inputs.find(i => i.handedness === 'right');
    const pad = right?.gamepad;
    const stick = pad?.axes[2] ?? 0;
    if (Math.abs(stick) < 0.35) this.latched = false;
    if (!this.held && !this.latched && Math.abs(stick) > 0.75) {
      const before = this.world(head);
      this.turn.multiply(new Quaternion().setFromAxisAngle(up, -Math.sign(stick) * Math.PI / 6));
      this.origin.add(before.sub(this.world(head)));
      this.pose(head);
      this.latched = true;
    }
    const spawn = !!pad?.buttons[4]?.pressed;
    if (spawn && !this.spawnDown && !this.held) this.app.spawn('pebble');
    this.spawnDown = spawn;

    const aim = !!left?.gamepad?.buttons[0]?.pressed && !this.held;
    const teleport = aim || this.aiming;
    const source = teleport ? left : right;
    const ray = source && frame.getPose(source.targetRaySpace, space)?.transform;
    if (!ray) { this.cancel(); return; }
    const from = this.world(ray);
    const dir = new Vector3(0, 0, -1).applyQuaternion(rotation(ray)).applyQuaternion(this.turn);
    const ground = physics.pickGround(from, dir, teleport ? 9 : 3);
    const body = physics.pickBody(from, dir, ground?.distance ?? (teleport ? 9 : 3));
    const hit = body ?? ground;
    this.pointer = hit ? new Vector3().copy(hit.point) : undefined;
    this.valid = false;
    if (teleport) {
      this.aiming = aim;
      if (ground && !body && ground.depth < 0.45) {
        this.valid = true;
        if (!aim) {
          const { x, z } = ground.point;
          this.origin.add(new Vector3(x, 0, z).sub(this.world(head)));
          this.origin.y = physics.sample(x, z).sand;
          this.pose(head);
          view.under.cut();
        }
      }
      return;
    }
    const trigger = !!pad?.buttons[0]?.pressed;
    const grip = !!pad?.buttons[1]?.pressed;
    this.valid = body ? body.grabbable : ground?.kind === 'sand';
    if (!this.pressed && trigger && body?.grabbable && physics.grab(body.body, body.point)) {
      this.held = true;
      this.last.copy(from);
      this.speed.setScalar(0);
    }
    this.pressed = trigger;
    if (this.held) {
      this.pointer = undefined;
      this.speed.lerp(from.clone().sub(this.last).divideScalar(dt).clampLength(0, 9), 0.45);
      this.last.copy(from);
      if (trigger) physics.hold(from.addScaledVector(dir, 0.24), 0, 0);
      else { physics.release(this.speed.clone()); this.held = false; }
    } else if (ground?.kind === 'sand' && !body && (trigger || grip)) {
      const { x, z } = ground.point;
      world.sand.brush({ x, z, radius: 0.15, strength: 0.25, mode: trigger ? 'dig' : 'pour' });
    }
  }
}

export function installVR(app: App, panel: HTMLElement, query: URLSearchParams, unlock: () => void): void {
  const button = document.createElement('button');
  button.style.cssText = 'padding:10px 18px;border:0;border-radius:9px;font:bold 16px system-ui;background:#9bf1db;color:#093336;cursor:pointer';
  const stereo = document.createElement('button');
  stereo.textContent = 'Stereo Preview';
  stereo.style.cssText = button.style.cssText;
  stereo.style.background = 'transparent';
  stereo.style.color = '#9bf1db';
  stereo.style.boxShadow = 'inset 0 0 0 1px currentColor';
  stereo.onclick = () => {
    const url = new URL(location.href);
    url.searchParams.delete('vr');
    url.searchParams.set('stereo', '1');
    location.assign(url);
  };
  const info = document.createElement('div');
  info.style.cssText = 'font-size:14px;margin-top:8px;max-width:380px';
  const desktop = document.createElement('a');
  desktop.href = './?vr=0';
  desktop.textContent = 'Desktop mode';
  desktop.style.color = 'white';
  const guide = document.createElement('a');
  guide.href = 'https://github.com/JebBishop/swash/blob/feature/index-vr/VR.md';
  guide.textContent = 'Setup & compatibility tests';
  guide.target = '_blank';
  guide.rel = 'noopener noreferrer';
  guide.style.color = '#9bf1db';
  const actions = document.createElement('div');
  actions.style.cssText = 'display:flex;align-items:center;flex-wrap:wrap;gap:8px 18px';
  actions.append(button, stereo, guide, desktop);
  panel.replaceChildren(actions, info);
  const scale = Math.max(0.35, Math.min(1, Number(query.get('vrScale')) || 0.65));
  let active: XRSession | undefined;
  const ready = () => {
    button.disabled = false;
    button.textContent = 'Enter VR';
    info.textContent = 'Swash · ' + app.quality + ' · ' + Math.round(scale * 100) + '% XR resolution';
  };
  ready();
  if (!navigator.xr || !('XRGPUBinding' in window)) {
    button.disabled = true;
    button.textContent = 'VR unavailable';
    info.textContent = 'Check SteamVR, OpenXR and Chrome WebXR/WebGPU Binding and Projection Layers flags. Restart Chrome after changing flags.';
    return;
  }
  button.onclick = async () => {
    if (active) { await active.end(); return; }
    button.disabled = true;
    button.textContent = 'Connecting…';
    unlock();
    const { camera } = app.view;
    const saved = camera.clone();
    const rig = new Rig(app);
    let failure = '';
    const fail = (e: unknown) => {
      failure = String(e);
      console.error('[Swash VR]', e);
      info.textContent = failure;
    };
    try {
      const session = await navigator.xr!.requestSession('immersive-vr', { requiredFeatures: ['webgpu', 'local-floor'] });
      active = session;
      app.immersive = true;
      session.addEventListener('end', () => {
        active = undefined;
        rig.cancel();
        camera.copy(saved);
        app.view.post.cut();
        app.view.under.cut();
        app.immersive = false;
        ready();
        if (failure) info.textContent = failure;
      }, { once: true });
      const binding = new XRGPUBinding(session, app.gpu.device);
      const colorFormat = binding.getPreferredColorFormat();
      const layer = binding.createProjectionLayer({ colorFormat, scaleFactor: scale });
      session.updateRenderState({ layers: [layer], depthNear: camera.near, depthFar: camera.far });
      const space = await session.requestReferenceSpace('local-floor');
      if (!active) return;
      button.textContent = 'Exit VR';
      button.disabled = false;
      let last = 0, since = 0, count = 0;
      const tick = (now: number, frame: XRFrame) => {
        if (active !== session) return;
        try {
          const pose = frame.getViewerPose(space);
          if (pose) {
            const dt = last ? Math.max(0.001, Math.min(0.05, (now - last) / 1000)) : 1 / 90;
            last = now;
            rig.update(pose.transform, frame, space, dt);
            app.xrFrame(dt, () => {
              for (const [i, eye] of pose.views.entries()) {
                const sub = binding.getViewSubImage(layer, eye);
                const { width, height, x, y } = sub.viewport;
                if (x || y || width !== sub.colorTexture.width || height !== sub.colorTexture.height)
                  throw new Error('This prototype requires full-size WebGPU texture array views.');
                rig.pose(eye.transform);
                app.view.render(dt / pose.views.length, undefined, dt / pose.views.length, {
                  width, height, target: sub.colorTexture.createView(sub.getViewDescriptor()),
                  format: colorFormat, projection: eye.projectionMatrix, secondary: i > 0, pointer: rig.marker(eye),
                });
              }
            });
            rig.pose(pose.transform);
            if (!since) since = now;
            count++;
            if (now - since >= 1000) {
              info.textContent = Math.round(count * 1000 / (now - since)) + ' XR frames/s · ' + app.view.pixels.width + ' × ' + app.view.pixels.height + ' per eye';
              count = 0;
              since = now;
            }
          } else rig.cancel();
          session.requestAnimationFrame(tick);
        } catch (e) { fail(e); void session.end(); }
      };
      session.requestAnimationFrame(tick);
    } catch (e) {
      if (active) await active.end().catch(() => {});
      ready();
      fail(e);
    }
  };
}
