import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { prefersReducedMotion } from './quality.js';

const DRACO_PATH = new URL('../vendor/three/addons/libs/draco/', import.meta.url).href;

const disposeObject = (object) => {
  object.traverse((child) => {
    if (!child.isMesh) return;
    child.geometry.dispose();
    const materials = Array.isArray(child.material) ? child.material : [child.material];
    materials.forEach((material) => {
      Object.values(material).forEach((value) => value?.isTexture && value.dispose());
      material.dispose();
    });
  });
};

export const createModelViewer = (container) => {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  container.append(renderer.domElement);
  renderer.domElement.setAttribute('aria-hidden', 'true');

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  const key = new THREE.DirectionalLight('#fff4e0', 2.2);
  key.position.set(3, 4, 5);
  const rim = new THREE.DirectionalLight('#8b9cff', 1.4);
  rim.position.set(-4, 1, -3);
  scene.add(key, rim, new THREE.AmbientLight('#1a2140', 0.6));

  const camera = new THREE.PerspectiveCamera(40, 1, 0.01, 100);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 1.2;
  controls.maxDistance = 8;
  controls.autoRotate = !prefersReducedMotion();
  controls.autoRotateSpeed = 0.8;

  const draco = new DRACOLoader().setDecoderPath(DRACO_PATH);
  const loader = new GLTFLoader().setDRACOLoader(draco);

  let model = null;
  let frameId = null;
  const homePosition = new THREE.Vector3(2.4, 1.1, 2.6);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = container;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(container);

  const loop = () => {
    frameId = requestAnimationFrame(loop);
    controls.update();
    renderer.render(scene, camera);
  };

  const reset = () => {
    camera.position.copy(homePosition);
    controls.target.set(0, 0, 0);
    controls.update();
  };

  const frame = (object) => {
    const box = new THREE.Box3().setFromObject(object);
    const size = box.getSize(new THREE.Vector3());
    const center = box.getCenter(new THREE.Vector3());
    const scale = 2 / Math.max(size.x, size.y, size.z);
    object.scale.setScalar(scale);
    object.position.copy(center.multiplyScalar(-scale));
  };

  return {
    load: (url, onProgress) => new Promise((resolve, reject) => {
      loader.load(url, (gltf) => {
        if (model) {
          scene.remove(model);
          disposeObject(model);
        }
        model = gltf.scene;
        frame(model);
        scene.add(model);
        resize();
        reset();
        if (frameId === null) loop();
        resolve();
      }, (event) => {
        if (event.lengthComputable) onProgress?.(event.loaded / event.total);
      }, reject);
    }),
    rotate: (radians) => {
      const offset = camera.position.clone().sub(controls.target);
      offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), radians);
      camera.position.copy(controls.target).add(offset);
    },
    zoom: (factor) => {
      const offset = camera.position.clone().sub(controls.target);
      const distance = THREE.MathUtils.clamp(offset.length() * factor, controls.minDistance, controls.maxDistance);
      camera.position.copy(controls.target).add(offset.setLength(distance));
    },
    reset,
    setAutoRotate: (enabled) => { controls.autoRotate = enabled; },
    isAutoRotating: () => controls.autoRotate,
    pause: () => {
      if (frameId !== null) cancelAnimationFrame(frameId);
      frameId = null;
    },
    resume: () => { if (model && frameId === null) loop(); },
  };
};
