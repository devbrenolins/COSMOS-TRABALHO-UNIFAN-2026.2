export const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export const supportsWebGL = () => {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
  } catch {
    return false;
  }
};

const isConstrainedDevice = () => {
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  const smallScreen = Math.min(window.screen.width, window.screen.height) < 700;
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  return cores <= 4 || memory <= 4 || (smallScreen && coarse);
};

export const getQualityProfile = () => (isConstrainedDevice()
  ? { name: 'low', stars: 2600, dust: 260, band: 2200, maxPixelRatio: 1, fps: 30, octaves: 4, nebulaResolution: 384 }
  : { name: 'high', stars: 7500, dust: 900, band: 6000, maxPixelRatio: 1.5, fps: 60, octaves: 6, nebulaResolution: 768 });
