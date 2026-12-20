import { Euler, Vector3 } from 'three/webgpu';
import { headsetMode } from './vrMode.ts';
import type { App } from './App.ts';

export function preview(app: App, panel: HTMLElement, unlock: () => void) {
  app.immersive = true;
  const { camera } = app.view;
  const device = app.gpu.device, format = navigator.gpu.getPreferredCanvasFormat();
  app.canvas.style.display = 'none';
  const stage = document.createElement('div');
  stage.style.cssText = 'display:flex;height:100vh;cursor:grab;touch-action:none;user-select:none';
  document.body.prepend(stage);
  const eyes = [-1, 1].map(side => {
    const canvas = stage.appendChild(document.createElement('canvas'));
    canvas.style.cssText = 'height:100%;width:50%;min-width:0';
    const ctx = canvas.getContext('webgpu')!;
    ctx.configure({ device, format, alphaMode: 'opaque' });
    return { side, canvas, ctx };
  });
  const start = camera.position.clone(), initial = new Euler().setFromQuaternion(camera.quaternion,'YXZ');
  const center = start.clone();
  let yaw = initial.y, pitch = initial.x, drag = false;
  const keys = new Set<string>();
  stage.onpointerdown = e => { stage.setPointerCapture(e.pointerId); drag = true; stage.style.cursor='grabbing'; unlock(); };
  stage.onlostpointercapture = () => { drag=false; stage.style.cursor='grab'; };
  stage.onpointermove = e => {
    if (drag) { yaw -= e.movementX * .004; pitch = Math.max(-1.5, Math.min(1.5,pitch - e.movementY * .004)); }
  };
  window.onkeydown = e => {
    keys.add(e.code);
    if (e.code === 'KeyR') { center.copy(start); yaw = initial.y; pitch = initial.x; }
  };
  window.onkeyup = e => keys.delete(e.code);
  window.onblur = () => keys.clear();
  panel.style.cssText='position:fixed;bottom:20px;left:50%;transform:translateX(-50%);display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 16px;box-sizing:border-box;width:max-content;max-width:92vw;padding:10px 18px;border-radius:12px;background:#07222ce8;color:white;font:14px/1.6 system-ui;text-align:center;user-select:none';
  panel.innerHTML = '<b style="color:#a4efdb">Stereo preview</b><span>Drag to look · WASD move · Q/E down/up · R reset</span><a href="/?vr=0&quality=low" style="color:white">Desktop</a>';
  const back = document.createElement('button');
  back.textContent = 'Back to VR';
  back.style.cssText = 'padding:8px 14px;border:0;border-radius:9px;font:bold 14px system-ui;background:#9bf1db;color:#093336;cursor:pointer';
  back.onclick = () => {
    const url = new URL('./', location.href);
    url.search = location.search;
    url.searchParams.delete('stereo');
    url.searchParams.delete('vr');
    if (!headsetMode(url)) url.searchParams.set('vr', '1');
    location.assign(url);
  };
  panel.prepend(back);
  const divider=document.body.appendChild(document.createElement('div'));
  divider.style.cssText='position:fixed;left:50%;top:0;height:100%;width:2px;background:#081b22;pointer-events:none;z-index:1';
  panel.style.zIndex='2';
  let last=performance.now();
  const axis=(a:string,b:string)=>Number(keys.has('Key'+a))-Number(keys.has('Key'+b));
  const tick=(now:number)=>{
    const dt=Math.min(.05,Math.max(.001,(now-last)/1000)); last=now;
    const w=Math.max(2,Math.min(720,Math.floor(innerWidth/2))), h=Math.max(2,Math.round(w*innerHeight*2/innerWidth));
    center.addScaledVector(new Vector3(axis('D','A'),axis('E','Q'),axis('S','W')).applyAxisAngle(new Vector3(0,1,0),yaw),dt*1.5);
    camera.position.copy(center);
    camera.rotation.set(pitch,yaw,0,'YXZ');
    const offset=new Vector3(.032,0,0).applyQuaternion(camera.quaternion);
    app.xrFrame(dt,()=>{
      for(const {side,canvas,ctx} of eyes) {
        if(canvas.width!==w || canvas.height!==h) {canvas.width=w; canvas.height=h;}
        camera.position.copy(center).addScaledVector(offset,side);
        app.view.render(dt/2,undefined,dt/2,{width:w,height:h,format,secondary:side>0,target:ctx.getCurrentTexture().createView(),
          projection:new Float32Array([h/w,0,0,0,0,1,0,0,0,0,-1,-1,0,0,-.05,0])});
      }
    });
    camera.position.copy(center);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
