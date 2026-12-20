import type { PerspectiveCamera } from 'three/webgpu';

export interface EyeTarget {
  width: number;
  height: number;
  target: GPUTextureView;
  format: GPUTextureFormat;
  projection: Float32Array;
  secondary: boolean;
  pointer?: number[];
}

// Preserve the headset's asymmetric frustum, but use Swash's reversed Z and
// clipping distances. The opaque pass extends the same frustum for refraction.
export function projectEye(camera: PerspectiveCamera, p: Float32Array, w: number, h: number,
  x: number, y: number, width: number, height: number): void {
  camera.setViewOffset(w, h, x + p[8] * w / 2, y - p[9] * h / 2, width, height);
  camera.aspect = p[5] / p[0];
  camera.updateProjectionMatrix();
}
