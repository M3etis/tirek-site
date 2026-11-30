import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// Общая настройка WebGL-рендерера: пин-история и мини-сцены секций используют одну и ту же.
export function createRenderer(canvas, { shadows = true, toneMapping = THREE.ACESFilmicToneMapping } = {}) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = toneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  return { renderer, env };
}

// Подгоняет буфер под CSS-размер элемента; на узких экранах снижает плотность пикселей.
export function sizeRenderer(renderer, el) {
  const w = el.clientWidth;
  const h = el.clientHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, w < 700 ? 1.6 : 2));
  renderer.setSize(w, h, false);
  return { width: w, height: h };
}
