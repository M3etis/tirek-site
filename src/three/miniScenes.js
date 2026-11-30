import * as THREE from 'three';
import { createRenderer, sizeRenderer } from './core.js';
import { createLoader } from './loader.js';
import { createTruck } from './truck.js';
import { easeOut, easeInOut, clamp01, lerp } from './util.js';

// Небольшие сцены для секций после истории. Каждая рендерит кадр только при смене прогресса
// и только пока секция видна.
function mini(canvas, opts) {
  const { renderer, env } = createRenderer(canvas, opts);
  const size = () => {
    const { width, height } = sizeRenderer(renderer, canvas);
    return { w: width, h: height };
  };
  return { renderer, env, size };
}

export function createLoaderScene(canvas) {
  const { renderer, env, size } = mini(canvas);
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.7;
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 200);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d4cc, 1.0));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(-8, 14, 10);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8 });
  scene.add(key);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ opacity: 0.18 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  const loader = createLoader();
  scene.add(loader.root);
  loader.root.rotation.y = -0.38;

  let aspect = 1;
  function layout() {
    const { w, h } = size();
    aspect = w / h;
    camera.aspect = aspect;
    const dist = aspect < 0.9 ? 48 : 26;
    camera.position.set(-2, 3.2, dist);
    camera.lookAt(aspect < 0.9 ? 0 : -1.5, 2.2, 0);
    camera.updateProjectionMatrix();
  }

  function render(p) {
    const arrive = easeOut(clamp01(p / 0.55));
    const lift = easeInOut(clamp01((p - 0.45) / 0.5));
    const x = lerp(24, aspect < 0.9 ? 0 : 4.2, arrive);
    loader.root.position.x = x;
    loader.setSpin((22 - x) / 0.86);
    loader.setLift(lift);
    renderer.render(scene, camera);
  }

  return { layout, render };
}

const xrayVert = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;
const xrayFrag = /* glsl */ `
  uniform vec3 uBase;
  uniform vec3 uRim;
  uniform float uAlpha;
  varying vec3 vN;
  varying vec3 vV;
  void main() {
    float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.6);
    vec3 c = mix(uBase, uRim, f);
    gl_FragColor = vec4(c, (0.1 + f * 0.65) * uAlpha);
  }
`;

export function createXrayScene(canvas) {
  const { renderer, env, size } = mini(canvas, { shadows: false });
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.85;
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfcac0, 0.9));
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(-14, 26, 20);
  scene.add(key);
  const camera = new THREE.PerspectiveCamera(24, 1, 0.1, 200);
  const truck = createTruck();
  scene.add(truck.root);
  truck.setAssemble(1);

  // Тот же тягач в материалах истории проявляется поверх чертежа во второй половине прокрутки
  const solid = createTruck();
  solid.setAssemble(1);
  scene.add(solid.root);
  const solidMats = [];
  solid.root.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.transparent = true;
    o.material.userData.baseOpacity = o.material.opacity;
    o.material.opacity = 0;
    solidMats.push(o.material);
  });

  const ghost = new THREE.ShaderMaterial({
    vertexShader: xrayVert,
    fragmentShader: xrayFrag,
    uniforms: { uBase: { value: new THREE.Color(0xd9d8d3) }, uRim: { value: new THREE.Color(0x2a2b2f) }, uAlpha: { value: 1 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const lineMat = new THREE.LineBasicMaterial({ color: 0x2b2c30, transparent: true, opacity: 0.32 });
  const toLine = [];
  truck.root.traverse((o) => {
    if (!o.isMesh) return;
    const decal = o.material && o.material.map && o.material.transparent;
    if (decal) {
      o.material = o.material.clone();
      o.material.opacity = 0.95;
      o.material.depthTest = false;
      o.renderOrder = 5;
      return;
    }
    o.material = ghost;
    o.castShadow = false;
    toLine.push(o);
  });
  toLine.forEach((o) => {
    const e = new THREE.LineSegments(new THREE.EdgesGeometry(o.geometry, 28), lineMat);
    o.add(e);
  });
  // скрываем внутренние детали, чтобы рентген не превращался в кашу
  truck.root.traverse((o) => {
    if (o.isMesh && o.material === ghost && o.geometry.type === 'BoxGeometry' && o.parent === truck.container && o.geometry.parameters?.depth > 7) o.visible = false;
  });

  let aspect = 1;
  function layout() {
    const { w, h } = size();
    aspect = w / h;
    camera.aspect = aspect;
    camera.updateProjectionMatrix();
  }

  function render(p) {
    const t = easeInOut(clamp01(p));
    truck.root.rotation.y = lerp(-0.9, -1.35, t);
    truck.setSpin(-p * 14);
    solid.root.rotation.y = truck.root.rotation.y;
    solid.setSpin(-p * 14);
    const fill = easeInOut(clamp01((p - 0.5) / 0.3));
    solidMats.forEach((m) => {
      m.opacity = m.userData.baseOpacity * fill;
      m.depthWrite = fill > 0.98;
    });
    solid.root.visible = fill > 0.001;
    const d = aspect < 0.9 ? 38 : 27;
    camera.position.set(lerp(-6, 4, t), lerp(6.5, 4.2, t), d);
    camera.lookAt(0, 1.9, 0);
    ghost.uniforms.uAlpha.value = clamp01(p * 4) * (1 - fill);
    lineMat.opacity = 0.32 * clamp01(p * 4) * (1 - fill * 0.8);
    renderer.render(scene, camera);
  }

  return { layout, render };
}
