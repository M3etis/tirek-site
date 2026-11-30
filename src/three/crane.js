import * as THREE from 'three';
import { strut, boxAt, merge } from './util.js';

// Башенный кран: решётчатая башня, стрела-ферма, противовесная консоль, оголовок с вантами.
// Начало координат: верх башни (опорно-поворотное устройство). Башня уходит вниз на mastHeight.
export function createCrane({ mastHeight = 60, jib = 42, counter = 13, color = 0xd98a3a, envIntensity = 1 } = {}) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.35, envMapIntensity: envIntensity });
  const steel = new THREE.MeshStandardMaterial({ color: 0x9fa3a8, roughness: 0.4, metalness: 0.8 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.6, metalness: 0.3 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0xb9b7b0, roughness: 0.9 });
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x1a2430, roughness: 0.1, metalness: 0.2, clearcoat: 1 });

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const s = 1.7; // сечение башни
  const t = 0.11;
  const parts = [];

  // Башня
  for (const [x, z] of [
    [-s / 2, -s / 2],
    [s / 2, -s / 2],
    [s / 2, s / 2],
    [-s / 2, s / 2],
  ]) {
    parts.push(strut(V(x, -mastHeight, z), V(x, 0, z), t * 1.4));
  }
  for (let y = -mastHeight, i = 0; y < 0; y += s, i++) {
    const y2 = Math.min(0, y + s);
    const faces = [
      [V(-s / 2, 0, -s / 2), V(s / 2, 0, -s / 2)],
      [V(s / 2, 0, -s / 2), V(s / 2, 0, s / 2)],
      [V(s / 2, 0, s / 2), V(-s / 2, 0, s / 2)],
      [V(-s / 2, 0, s / 2), V(-s / 2, 0, -s / 2)],
    ];
    faces.forEach(([a, b], k) => {
      const flip = (i + k) % 2;
      const p1 = (flip ? a : b).clone().setY(y);
      const p2 = (flip ? b : a).clone().setY(y2);
      parts.push(strut(p1, p2, t));
      parts.push(strut(a.clone().setY(y), b.clone().setY(y), t * 0.8));
    });
  }

  // Поворотная платформа и кабина
  parts.push(boxAt(2.4, 0.5, 2.4, 0, 0.25, 0));

  // Стрела: треугольная ферма вдоль +X
  const jb = 1.5;
  const jh = 1.6;
  const y0 = 0.6;
  const bl = (x) => V(x, y0, -jb / 2);
  const br = (x) => V(x, y0, jb / 2);
  const tp = (x) => V(x, y0 + jh * (1 - (x / jib) * 0.35), 0);
  parts.push(strut(bl(0), bl(jib), t * 1.3), strut(br(0), br(jib), t * 1.3), strut(tp(0), tp(jib), t * 1.3));
  const step = 1.6;
  for (let x = 0; x < jib - 0.01; x += step) {
    const x2 = Math.min(jib, x + step);
    const xm = (x + x2) / 2;
    parts.push(strut(bl(x), tp(xm), t), strut(tp(xm), bl(x2), t));
    parts.push(strut(br(x), tp(xm), t), strut(tp(xm), br(x2), t));
    parts.push(strut(bl(x), br(x), t * 0.8));
  }
  parts.push(strut(bl(jib), br(jib), t), strut(br(jib), tp(jib), t), strut(tp(jib), bl(jib), t));

  // Противовесная консоль вдоль −X
  const cl = (x) => V(-x, y0, -0.9);
  const cr = (x) => V(-x, y0, 0.9);
  parts.push(strut(cl(0), cl(counter), t * 1.4), strut(cr(0), cr(counter), t * 1.4));
  for (let x = 0; x < counter; x += 1.3) {
    parts.push(strut(cl(x), cr(x + 1.3), t), strut(cl(x), cr(x), t));
  }
  // Оголовок
  const apex = V(0, 7.2, 0);
  for (const [x, z] of [
    [-0.8, -0.8],
    [0.8, -0.8],
    [0.8, 0.8],
    [-0.8, 0.8],
  ]) {
    parts.push(strut(V(x, 0.5, z), apex, t * 1.2));
  }
  const frame = new THREE.Mesh(merge(parts), paint);
  frame.castShadow = true;
  g.add(frame);

  // Ванты
  const ties = merge([
    strut(apex, tp(jib * 0.62), 0.05, true),
    strut(apex, tp(jib * 0.3), 0.05, true),
    strut(apex, V(-counter + 0.6, y0 + 0.2, 0), 0.05, true),
  ]);
  g.add(new THREE.Mesh(ties, steel));

  // Противовес и кабина
  const weights = [];
  for (let i = 0; i < 4; i++) weights.push(boxAt(0.9, 2.2, 2.2, -counter + 1.1 + i * 0.95, y0 - 0.6, 0));
  const w = new THREE.Mesh(merge(weights), concrete);
  w.castShadow = true;
  g.add(w);
  const cab = new THREE.Mesh(boxAt(1.6, 1.8, 1.8, 0.5, -0.5, 2.0), dark);
  const cabGlass = new THREE.Mesh(boxAt(1.62, 1.0, 1.4, 0.5, -0.3, 2.05), glass);
  g.add(cab, cabGlass);

  // Тележка, канаты и крюковая подвеска
  const trolley = new THREE.Group();
  trolley.add(new THREE.Mesh(boxAt(1.2, 0.35, 1.3, 0, y0 - 0.25, 0), dark));
  g.add(trolley);

  const ropeGeo = new THREE.CylinderGeometry(0.025, 0.025, 1, 6);
  ropeGeo.translate(0, -0.5, 0);
  const ropes = new THREE.Group();
  [-0.18, 0.18].forEach((x) => {
    const r = new THREE.Mesh(ropeGeo, steel);
    r.position.x = x;
    ropes.add(r);
  });
  trolley.add(ropes);

  const hook = new THREE.Group();
  const blockMat = new THREE.MeshStandardMaterial({ color: 0xe0b04a, roughness: 0.45, metalness: 0.4 });
  const block = new THREE.Mesh(merge([boxAt(0.62, 0.95, 0.42, 0, 0.1, 0)]), blockMat);
  const sheave = new THREE.CylinderGeometry(0.26, 0.26, 0.46, 20);
  sheave.rotateX(Math.PI / 2);
  sheave.translate(0, 0.45, 0);
  const shank = new THREE.CylinderGeometry(0.07, 0.07, 0.4, 10);
  shank.translate(0, -0.55, 0);
  const curve = new THREE.TorusGeometry(0.24, 0.075, 10, 24, Math.PI * 1.45);
  curve.rotateZ(-Math.PI * 0.95);
  curve.translate(0, -0.95, 0);
  hook.add(block, new THREE.Mesh(merge([sheave, shank, curve]), dark));
  hook.traverse((o) => o.isMesh && (o.castShadow = true));
  g.add(hook);

  return {
    group: g,
    hook,
    trolley,
    materials: [paint, steel, dark, concrete, glass, blockMat],
    jibY: y0,
    // Положение тележки по стреле и длина подвеса (в локальных координатах крана).
    setHoist(x, hookY) {
      trolley.position.x = x;
      const len = Math.max(0.2, y0 - 0.4 - hookY - 0.55);
      ropes.scale.y = len;
      ropes.position.y = y0 - 0.4;
      hook.position.set(x, hookY, 0);
    },
    setOpacity(o) {
      this.materials.forEach((m) => {
        m.transparent = o < 1;
        m.opacity = o;
        m.depthWrite = o > 0.5;
      });
      g.visible = o > 0.01;
    },
  };
}
