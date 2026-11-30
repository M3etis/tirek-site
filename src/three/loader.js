import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { boxAt, merge, canvasTexture, drawWordmark, tireGeometry } from './util.js';

// Фронтальный погрузчик: задняя полурама с мотором и кабиной, передняя со стрелой и ковшом.
// Вперёд смотрит −X (въезжает справа налево).
export function createLoader() {
  const root = new THREE.Group();
  const M = {
    // графит и оранжевый — те же цвета и та же матовость, что у тягача в истории
    paint: new THREE.MeshStandardMaterial({ color: 0xc8611a, roughness: 0.6, metalness: 0.15, envMapIntensity: 0.6 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1c1d20, roughness: 0.6, metalness: 0.4 }),
    steel: new THREE.MeshStandardMaterial({ color: 0x55585d, roughness: 0.5, metalness: 0.7 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xe5e7ea, roughness: 0.15, metalness: 1 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.95 }),
    rim: new THREE.MeshStandardMaterial({ color: 0x2a2b2f, roughness: 0.5, metalness: 0.4 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x1a222b, roughness: 0.05, metalness: 0.2, clearcoat: 1, transparent: true, opacity: 0.85 }),
    light: new THREE.MeshBasicMaterial({ color: 0xfff4dd }),
  };

  // Ливрея на капоте
  const decal = canvasTexture(1024, 384, (ctx) => {
    ctx.clearRect(0, 0, 1024, 384);
    drawWordmark(ctx, 40, 250, 200, '#17181b', '#17181b');
    ctx.font = '600 44px Unbounded, sans-serif';
    ctx.fillStyle = '#17181b';
    ctx.fillText('СТРОИТЕЛЬНАЯ ГРУППА', 46, 330);
  });

  // Задняя полурама: моторный отсек
  const body = new THREE.Group();
  const hood = new THREE.Mesh(new RoundedBoxGeometry(2.6, 1.35, 2.1, 4, 0.18), M.paint);
  hood.position.set(1.55, 1.75, 0);
  const counter = new THREE.Mesh(new RoundedBoxGeometry(0.55, 1.2, 2.3, 4, 0.12), M.paint);
  counter.position.set(3.0, 1.35, 0);
  const louvers = [];
  for (let i = 0; i < 6; i++) louvers.push(boxAt(1.6, 0.05, 0.03, 1.7, 1.6 + i * 0.12, 1.06));
  for (let i = 0; i < 6; i++) louvers.push(boxAt(1.6, 0.05, 0.03, 1.7, 1.6 + i * 0.12, -1.06));
  const exhaust = new THREE.CylinderGeometry(0.07, 0.07, 0.7, 12);
  exhaust.translate(1.0, 2.75, 0.55);
  body.add(hood, counter, new THREE.Mesh(merge(louvers), M.dark), new THREE.Mesh(exhaust, M.dark));
  const decalMat = new THREE.MeshStandardMaterial({ map: decal, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 });
  const dR = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.64), decalMat);
  dR.position.set(1.6, 1.95, 1.055);
  const dL = dR.clone();
  dL.rotation.y = Math.PI;
  dL.position.z = -1.055;
  body.add(dR, dL);

  // Кабина
  const cab = new THREE.Group();
  const pillars = [];
  [[-0.75, -0.8], [-0.75, 0.8], [0.75, -0.8], [0.75, 0.8]].forEach(([x, z]) => pillars.push(boxAt(0.1, 1.55, 0.1, x, 0.78, z)));
  cab.add(new THREE.Mesh(merge(pillars), M.dark));
  cab.add(new THREE.Mesh(new RoundedBoxGeometry(1.75, 0.16, 1.85, 3, 0.06), M.paint).translateY(1.6));
  cab.add(new THREE.Mesh(boxAt(1.45, 1.45, 1.55, 0, 0.78, 0), M.glass));
  cab.position.set(0.0, 2.4, 0);
  body.add(cab);
  // Площадка, лестница, крылья над задними колёсами
  body.add(new THREE.Mesh(merge([boxAt(3.4, 0.25, 2.3, 0.9, 1.0, 0), boxAt(1.4, 0.08, 0.5, 1.9, 2.35, 1.2), boxAt(1.4, 0.08, 0.5, 1.9, 2.35, -1.2)]), M.dark));
  root.add(body);

  // Передняя полурама и стрела
  const front = new THREE.Group();
  front.add(new THREE.Mesh(merge([boxAt(2.0, 0.6, 1.1, -1.4, 1.1, 0), boxAt(0.4, 0.9, 1.5, -0.7, 1.2, 0)]), M.paint));
  front.add(new THREE.Mesh(merge([boxAt(1.4, 0.08, 0.55, -2.0, 1.95, 1.18), boxAt(1.4, 0.08, 0.55, -2.0, 1.95, -1.18)]), M.dark));
  front.add(new THREE.Mesh(merge([boxAt(0.2, 0.14, 0.32, -2.3, 2.02, 0.7), boxAt(0.2, 0.14, 0.32, -2.3, 2.02, -0.7)]), M.light));
  root.add(front);

  const arm = new THREE.Group();
  arm.position.set(-0.75, 1.75, 0);
  const armShape = new THREE.Shape();
  armShape.moveTo(0, -0.18);
  armShape.quadraticCurveTo(-1.4, -0.55, -2.9, -1.05);
  armShape.lineTo(-2.9, -0.7);
  armShape.quadraticCurveTo(-1.4, -0.12, 0, 0.18);
  armShape.closePath();
  const armGeo = new THREE.ExtrudeGeometry(armShape, { depth: 0.22, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
  [-0.82, 0.6].forEach((z) => {
    const a = new THREE.Mesh(armGeo, M.paint);
    a.position.z = z;
    arm.add(a);
  });
  arm.add(new THREE.Mesh(boxAt(0.25, 0.3, 1.6, -1.5, -0.45, 0), M.paint));
  root.add(arm);

  // Гидроцилиндры подъёма
  const cylA = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1, 12), M.dark);
  const cylB = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 12), M.chrome);
  root.add(cylA, cylB);

  // Ковш
  const bucket = new THREE.Group();
  const bShape = new THREE.Shape();
  bShape.moveTo(0, 0);
  bShape.lineTo(-1.25, -0.05);
  bShape.lineTo(-1.15, 0.12);
  bShape.lineTo(-0.2, 0.18);
  bShape.quadraticCurveTo(0.12, 0.6, 0.0, 1.25);
  bShape.lineTo(-0.16, 1.2);
  bShape.quadraticCurveTo(-0.05, 0.6, -0.22, 0.3);
  bShape.lineTo(-1.2, 0.12);
  bShape.closePath();
  const bGeo = new THREE.ExtrudeGeometry(bShape, { depth: 2.9, bevelEnabled: false });
  bGeo.translate(0, 0, -1.45);
  const shell = new THREE.Mesh(bGeo, M.steel);
  const sides = new THREE.Mesh(merge([boxAt(1.2, 1.2, 0.08, -0.55, 0.6, 1.45), boxAt(1.2, 1.2, 0.08, -0.55, 0.6, -1.45)]), M.paint);
  const teeth = [];
  for (let i = 0; i < 8; i++) teeth.push(boxAt(0.3, 0.07, 0.14, -1.35, -0.03, -1.25 + i * 0.36));
  bucket.add(shell, sides, new THREE.Mesh(merge(teeth), M.dark));
  root.add(bucket);

  // Колёса
  const tg = tireGeometry({ r: 0.86, w: 0.62, inner: 0.55, round: 0.1, segs: 40, lugs: 22, axis: 'z' });
  const rimG = new THREE.CylinderGeometry(0.5, 0.5, 0.64, 24);
  rimG.rotateX(Math.PI / 2);
  const wheels = [];
  [[-1.75, 1.05], [-1.75, -1.05], [1.75, 1.05], [1.75, -1.05]].forEach(([x, z]) => {
    const w = new THREE.Group();
    w.add(new THREE.Mesh(tg, M.tire), new THREE.Mesh(rimG, M.rim));
    w.position.set(x, 0.86, z * 1.0);
    root.add(w);
    wheels.push(w);
  });

  root.traverse((o) => o.isMesh && (o.castShadow = true));

  const _a = new THREE.Vector3();
  const _b = new THREE.Vector3();
  const _up = new THREE.Vector3(0, 1, 0);
  function placeCyl(m, a, b) {
    const d = _b.copy(b).sub(a);
    m.scale.set(1, d.length(), 1);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(_up, d.normalize());
  }

  return {
    root,
    // lift ∈ [0..1]: стрела поднимает ковш, ковш запрокидывается
    setLift(lift) {
      const ang = -0.15 + lift * 0.95;
      arm.rotation.z = -ang;
      const tip = new THREE.Vector3(-2.9, -0.88, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), -ang).add(arm.position);
      bucket.position.copy(tip);
      bucket.rotation.z = -lift * 0.7;
      const base = _a.set(-1.0, 1.0, 0);
      const mid = new THREE.Vector3(-1.5, -0.42, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), -ang).add(arm.position);
      placeCyl(cylA, base, base.clone().lerp(mid, 0.55));
      placeCyl(cylB, base.clone().lerp(mid, 0.5), mid);
    },
    setSpin(a) {
      wheels.forEach((w) => (w.rotation.z = a));
    },
  };
}
