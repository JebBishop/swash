/** Keep the launch UI and GPU initialization in sync. Stereo uses ordinary WebGPU. */
export function headsetMode(url: Pick<Location, 'hostname' | 'search'> = location): boolean {
  const params = new URLSearchParams(url.search);
  if (params.get('stereo') === '1') return false;
  return params.has('vr') ? params.get('vr') === '1' : url.hostname === 'swash-vr.vercel.app';
}
