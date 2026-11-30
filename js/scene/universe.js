import * as THREE from 'three';
import { getQualityProfile, prefersReducedMotion } from './quality.js';

/* ---------- Shaders ---------- */

const STAR_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  uniform float uPixelRatio;
  uniform float uWarp;
  varying vec3 vColor;
  varying float vFade;
  uniform float uDustOffset;
  uniform float uDustDepth;
  void main() {
    vec3 p = position;
    #ifdef DUST
      p.z = mod(p.z + uDustOffset, uDustDepth) - uDustDepth;
    #endif
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    float depth = -mv.z;
    gl_PointSize = aSize * uPixelRatio * (1100.0 / depth) * (1.0 + uWarp * 1.6);
    gl_PointSize = clamp(gl_PointSize, 1.0, 14.0 * uPixelRatio);
    vColor = aColor;
    vFade = smoothstep(1400.0, 300.0, depth);
    gl_Position = projectionMatrix * mv;
  }
`;

const STAR_FRAGMENT = /* glsl */ `
  varying vec3 vColor;
  varying float vFade;
  void main() {
    vec2 p = gl_PointCoord - 0.5;
    float d = length(p);
    float core = smoothstep(0.18, 0.0, d);
    float halo = exp(-d * 9.0) * 0.55;
    float alpha = (core + halo) * (0.35 + vFade * 0.65);
    if (alpha < 0.01) discard;
    gl_FragColor = vec4(vColor, alpha);
  }
`;

const BAKE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const DISPLAY_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const DISPLAY_FRAGMENT = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uIntensity;
  varying vec2 vUv;
  void main() {
    vec4 texel = texture2D(uMap, vUv);
    gl_FragColor = vec4(texel.rgb, min(texel.a * uIntensity, 0.85));
  }
`;

const NEBULA_FRAGMENT = (octaves) => /* glsl */ `
  uniform float uSeed;
  uniform vec3 uColorA;
  uniform vec3 uColorB;
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p); vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
  float fbm(vec2 p) {
    float v = 0.0; float a = 0.5;
    for (int i = 0; i < ${octaves}; i++) { v += a * noise(p); p = p * 2.03 + 17.0; a *= 0.5; }
    return v;
  }
  void main() {
    vec2 uv = vUv * 2.0 - 1.0;
    vec2 p = uv * 2.2 + uSeed;
    float t = 0.0;
    vec2 warp = vec2(fbm(p + t), fbm(p - t + 4.7));
    float density = fbm(p + warp * 1.8);
    float filaments = pow(fbm(p * 1.7 + warp * 2.6 - t), 3.0);
    float mask = smoothstep(1.0, 0.15, length(uv * vec2(1.0, 1.25)));
    float shape = smoothstep(0.28, 0.78, density) * mask;
    vec3 color = mix(uColorA, uColorB, smoothstep(0.3, 0.8, warp.x));
    color += vec3(0.9, 0.85, 1.0) * filaments * 0.35 * mask;
    float alpha = shape * 0.75 + filaments * mask * 0.6;
    gl_FragColor = vec4(color, clamp(alpha, 0.0, 1.0));
  }
`;

/* ---------- Construção da cena ---------- */

const STAR_PALETTE = [
  new THREE.Color('#9fb4ff'), new THREE.Color('#cdd8ff'), new THREE.Color('#ffffff'),
  new THREE.Color('#fff1dc'), new THREE.Color('#ffd2a1'),
];

const pickStarColor = () => {
  const r = Math.random();
  if (r < 0.18) return STAR_PALETTE[0];
  if (r < 0.48) return STAR_PALETTE[1];
  if (r < 0.82) return STAR_PALETTE[2];
  if (r < 0.95) return STAR_PALETTE[3];
  return STAR_PALETTE[4];
};

const createPoints = (count, placeFn, sizeFn, material) => {
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const v = new THREE.Vector3();
  for (let i = 0; i < count; i += 1) {
    placeFn(v, i);
    v.toArray(positions, i * 3);
    pickStarColor().toArray(colors, i * 3);
    sizes[i] = sizeFn();
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  return new THREE.Points(geometry, material);
};

const randomOnShell = (v, min, max) => {
  const u = Math.random() * 2 - 1;
  const theta = Math.random() * Math.PI * 2;
  const r = min + Math.random() * (max - min);
  const s = Math.sqrt(1 - u * u);
  return v.set(r * s * Math.cos(theta), r * u, r * s * Math.sin(theta));
};

const gaussian = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;

/**
 * A nebulosa é calculada uma única vez numa textura (ruído fractal é caro por pixel);
 * a cada quadro só se desenha a textura. O movimento vem da câmera e de uma rotação lenta.
 */
const bakeNebulaTexture = (renderer, { colorA, colorB, seed, octaves, resolution }) => {
  const target = new THREE.WebGLRenderTarget(resolution, resolution, { depthBuffer: false });
  const material = new THREE.ShaderMaterial({
    vertexShader: BAKE_VERTEX,
    fragmentShader: NEBULA_FRAGMENT(octaves),
    uniforms: { uSeed: { value: seed }, uColorA: { value: new THREE.Color(colorA) }, uColorB: { value: new THREE.Color(colorB) } },
    depthTest: false,
    depthWrite: false,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  const bakeScene = new THREE.Scene();
  bakeScene.add(quad);
  renderer.setRenderTarget(target);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(bakeScene, new THREE.Camera());
  renderer.setRenderTarget(null);
  quad.geometry.dispose();
  material.dispose();
  return target.texture;
};

const createNebula = (renderer, { size, position, rotation, intensity, ...bake }) => {
  const material = new THREE.ShaderMaterial({
    vertexShader: DISPLAY_VERTEX,
    fragmentShader: DISPLAY_FRAGMENT,
    uniforms: { uMap: { value: bakeNebulaTexture(renderer, bake) }, uIntensity: { value: intensity } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), material);
  mesh.position.set(...position);
  mesh.rotation.set(...rotation);
  mesh.userData.baseIntensity = intensity;
  return mesh;
};

/* ---------- API pública ---------- */

export const createUniverse = (canvas) => {
  const quality = getQualityProfile();
  const reducedMotion = prefersReducedMotion();

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' });
  const pixelRatio = Math.min(window.devicePixelRatio || 1, quality.maxPixelRatio);
  renderer.setPixelRatio(pixelRatio);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 3000);
  const rig = new THREE.Group();
  rig.add(camera);
  scene.add(rig);

  const starMaterial = new THREE.ShaderMaterial({
    vertexShader: STAR_VERTEX,
    fragmentShader: STAR_FRAGMENT,
    uniforms: { uPixelRatio: { value: pixelRatio }, uWarp: { value: 0 }, uDustOffset: { value: 0 }, uDustDepth: { value: 1 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const dustMaterial = starMaterial.clone();
  dustMaterial.defines = { DUST: '' };

  // Fundo estelar distante, distribuído em casca esférica.
  const farStars = createPoints(quality.stars, (v) => randomOnShell(v, 500, 1300), () => 0.6 + Math.random() ** 3 * 2.4, starMaterial);

  // Faixa galáctica: densidade concentrada em um disco inclinado, que compõe a diagonal da cena.
  const galacticBand = createPoints(quality.band, (v) => {
    const angle = Math.random() * Math.PI * 2;
    const r = 650 + Math.random() * 450;
    v.set(Math.cos(angle) * r, gaussian() * 55, Math.sin(angle) * r);
  }, () => 0.35 + Math.random() * 0.9, starMaterial);
  galacticBand.rotation.set(0.35, 0, -0.55);

  // Poeira próxima: dá a sensação de flutuar pelo espaço.
  const dustDepth = 260;
  const dust = createPoints(quality.dust, (v) => v.set((Math.random() - 0.5) * 320, (Math.random() - 0.5) * 200, -Math.random() * dustDepth), () => 0.5 + Math.random() * 1.2, dustMaterial);
  dustMaterial.uniforms.uDustDepth.value = dustDepth;
  dust.frustumCulled = false;

  const res = quality.nebulaResolution;
  const nebulae = [
    createNebula(renderer, { size: 1100, position: [-260, 120, -820], rotation: [0, 0.2, 0.4], colorA: '#3a2a8f', colorB: '#7a5cff', intensity: 1.3, seed: 3.1, octaves: quality.octaves, resolution: res }),
    createNebula(renderer, { size: 900, position: [380, -160, -700], rotation: [0, -0.25, -0.6], colorA: '#0f4a6e', colorB: '#3aa0d0', intensity: 1.05, seed: 9.4, octaves: quality.octaves, resolution: res }),
    createNebula(renderer, { size: 700, position: [120, 260, -560], rotation: [0, 0, 1.2], colorA: '#4a1850', colorB: '#c0569a', intensity: 0.7, seed: 21.7, octaves: quality.octaves, resolution: res }),
  ];

  renderer.setClearColor('#05070f', 1);
  scene.add(...nebulae, galacticBand, farStars, dust);
  let dustOffset = 0;

  /* ---------- Estado de animação ---------- */
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const warp = { value: 0, target: 0 };
  let scrollDepth = 0;
  let frameId = null;
  let lastFrame = 0;
  const timer = new THREE.Timer();
  const frameInterval = 1000 / quality.fps;

  const resize = () => {
    const { innerWidth: w, innerHeight: h } = window;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    if (reducedMotion) renderer.render(scene, camera);
  };

  const update = (elapsed, delta) => {
    pointer.x += (pointer.tx - pointer.x) * Math.min(1, delta * 2.2);
    pointer.y += (pointer.ty - pointer.y) * Math.min(1, delta * 2.2);
    warp.value += (warp.target - warp.value) * Math.min(1, delta * 2.8);
    const w = warp.value;

    // Câmera: deriva orbital lenta + parallax do ponteiro + avanço durante a "viagem".
    rig.rotation.y = Math.sin(elapsed * 0.021) * 0.08 + pointer.x * 0.06;
    rig.rotation.x = Math.cos(elapsed * 0.017) * 0.04 - pointer.y * 0.04;
    camera.rotation.z = Math.sin(elapsed * 0.012) * 0.02;
    camera.position.set(pointer.x * 6, -pointer.y * 4, -scrollDepth * 0.04 - w * 140);
    camera.fov = 60 - w * 22;
    camera.updateProjectionMatrix();

    galacticBand.rotation.y = elapsed * 0.004;
    farStars.rotation.y = elapsed * 0.0025;

    // Poeira: só um uniform muda por quadro; o deslocamento acontece no shader.
    dustOffset = (dustOffset + (4 + w * 260) * delta) % dustDepth;
    dustMaterial.uniforms.uDustOffset.value = dustOffset;
    dust.position.z = camera.position.z;

    starMaterial.uniforms.uWarp.value = w;
    dustMaterial.uniforms.uWarp.value = w;
    nebulae.forEach((nebula, i) => {
      nebula.rotation.z += delta * 0.004 * (i % 2 ? -1 : 1);
      nebula.material.uniforms.uIntensity.value = nebula.userData.baseIntensity * (1 + w * 0.6);
    });
  };

  const loop = (now) => {
    frameId = requestAnimationFrame(loop);
    if (now - lastFrame < frameInterval - 1) return;
    lastFrame = now;
    timer.update(now);
    update(timer.getElapsed(), Math.min(timer.getDelta(), 0.1));
    renderer.render(scene, camera);
  };

  const start = () => {
    if (reducedMotion || frameId !== null) return;
    timer.reset();
    frameId = requestAnimationFrame(loop);
  };

  const stop = () => {
    if (frameId !== null) cancelAnimationFrame(frameId);
    frameId = null;
  };

  const onPointerMove = (event) => {
    pointer.tx = (event.clientX / window.innerWidth) * 2 - 1;
    pointer.ty = (event.clientY / window.innerHeight) * 2 - 1;
  };

  window.addEventListener('resize', resize);
  window.addEventListener('scroll', () => { scrollDepth = window.scrollY; }, { passive: true });
  if (!reducedMotion) window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    stop();
    document.documentElement.classList.remove('has-universe');
  });

  resize();
  update(0, 0.016);
  renderer.render(scene, camera);
  start();

  return {
    quality: quality.name,
    /** Avanço de câmera em direção à imagem aberta (0 = repouso, 1 = viagem). */
    setWarp: (active) => {
      warp.target = active ? 1 : 0;
      if (reducedMotion) return;
      start();
    },
  };
};
