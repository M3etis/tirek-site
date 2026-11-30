import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { boxAt, merge, corrugated, canvasTexture, drawBeam, drawWordmark, clamp01, easeOut, tireGeometry } from './util.js';

// Седельный тягач с контейнером. Начало координат: центр колёсной базы на уровне земли,
// задние двери контейнера смотрят в +Z, кабина в −Z.
export const TRUCK = {
  W: 2.5,
  H: 2.7,
  L: 7.6,
  deck: 1.32,
  rearZ: 5.0, // задняя плоскость контейнера
};

const PAL = {
  box: 0x25262a,
  frame: 0x111214,
  cab: 0x9aa0a7,
  orange: 0xee8a2b,
  glass: 0x0d1117,
};

function doorTexture() {
  return canvasTexture(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#26272b';
    ctx.fillRect(0, 0, w, h);
    // Вертикальная гофра: светлые и тёмные полосы
    for (let x = 0; x < w; x += 34) {
      const g = ctx.createLinearGradient(x, 0, x + 34, 0);
      g.addColorStop(0, 'rgba(255,255,255,0.05)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.0)');
      g.addColorStop(0.55, 'rgba(0,0,0,0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0.0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 34, h);
    }
    // Шов между створками
    ctx.fillStyle = '#121315';
    ctx.fillRect(w / 2 - 3, 0, 6, h);
    drawBeam(ctx, w * 0.22, h * 0.17, w * 0.56, h * 0.66, '#ee8a2b');
    ctx.fillStyle = '#121315';
    ctx.fillRect(w / 2 - 3, h * 0.17, 6, h * 0.66);
    // Маркировка на правой створке между швом и внутренней запорной штангой (x < 0,79 ширины),
    // иначе штанги перекрывают цифры
    ctx.fillStyle = 'rgba(240,240,236,0.9)';
    ctx.font = '600 28px "IBM Plex Mono", monospace';
    ctx.textAlign = 'right';
    ctx.fillText('TRKU 004718 2', w * 0.775, 70);
    ctx.font = '500 19px "IBM Plex Mono", monospace';
    ctx.fillText('45G1 · MAX 32 500 KG', w * 0.775, 102);
  });
}

function sideTexture() {
  return canvasTexture(2048, 728, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    // Диагональные оранжевые полосы у заднего края
    ctx.fillStyle = '#ee8a2b';
    ctx.beginPath();
    ctx.moveTo(60, 0);
    ctx.lineTo(250, 0);
    ctx.lineTo(560, h);
    ctx.lineTo(370, h);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(1640, 0);
    ctx.lineTo(1730, 0);
    ctx.lineTo(1520, h);
    ctx.lineTo(1430, h);
    ctx.closePath();
    ctx.fill();
    ctx.globalAlpha = 1;
    const wm = drawWordmark(ctx, 700, 330, 190, '#f4f3ef', '#ee8a2b');
    ctx.fillStyle = 'rgba(244,243,239,0.85)';
    ctx.font = '600 44px Unbounded, sans-serif';
    ctx.fillText('СТРОИТЕЛЬНАЯ ГРУППА', 704, 410);
    ctx.font = '500 34px "IBM Plex Mono", monospace';
    ctx.fillStyle = '#ee8a2b';
    ctx.fillText('МЕТАЛЛ · БЕТОН · ИНФРАСТРУКТУРА', 704, 520);
    ctx.fillStyle = 'rgba(244,243,239,0.7)';
    ctx.fillText('tirek.kz', 704 + Math.max(0, wm - 300), 600);
  });
}

function cabTexture() {
  return canvasTexture(1024, 1024, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#ee8a2b';
    ctx.beginPath();
    ctx.moveTo(w * 0.05, h * 0.38);
    ctx.lineTo(w * 0.24, h * 0.38);
    ctx.lineTo(w * 0.5, h);
    ctx.lineTo(w * 0.31, h);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(w * 0.8, h * 0.38);
    ctx.lineTo(w * 0.95, h * 0.38);
    ctx.lineTo(w * 0.6, h);
    ctx.lineTo(w * 0.45, h);
    ctx.closePath();
    ctx.fill();
    drawWordmark(ctx, w * 0.3, h * 0.72, 92, '#17181b', '#17181b');
  });
}

function wheel(mats, dual = false) {
  const g = new THREE.Group();
  const tire = tireGeometry({ r: 0.52, w: 0.34 });
  const rim = new THREE.CylinderGeometry(0.33, 0.33, 0.3, 28);
  rim.rotateZ(Math.PI / 2);
  const hub = new THREE.CylinderGeometry(0.12, 0.14, 0.36, 16);
  hub.rotateZ(Math.PI / 2);
  const nuts = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const n = new THREE.CylinderGeometry(0.025, 0.025, 0.36, 6);
    n.rotateZ(Math.PI / 2);
    n.translate(0, Math.cos(a) * 0.2, Math.sin(a) * 0.2);
    nuts.push(n);
  }
  const offs = dual ? [-0.18, 0.18] : [0];
  offs.forEach((o) => {
    const t = new THREE.Mesh(tire, mats.tire);
    t.position.x = o;
    t.castShadow = true;
    g.add(t);
    const rm = new THREE.Mesh(rim, mats.rim);
    rm.position.x = o;
    g.add(rm);
  });
  const h = new THREE.Mesh(merge([hub, ...nuts]), mats.hub);
  g.add(h);
  return g;
}

export function createTruck(envIntensity = 1) {
  const root = new THREE.Group();
  root.name = 'truck';

  const mats = {
    box: new THREE.MeshStandardMaterial({ color: PAL.box, roughness: 0.55, metalness: 0.45, envMapIntensity: envIntensity, side: THREE.DoubleSide }),
    inner: new THREE.MeshStandardMaterial({ color: 0x3a3c41, roughness: 0.8, metalness: 0.3, side: THREE.BackSide }),
    frame: new THREE.MeshStandardMaterial({ color: PAL.frame, roughness: 0.6, metalness: 0.5 }),
    cab: new THREE.MeshPhysicalMaterial({ color: PAL.cab, roughness: 0.28, metalness: 0.75, clearcoat: 0.8, clearcoatRoughness: 0.15, envMapIntensity: envIntensity }),
    cabDark: new THREE.MeshStandardMaterial({ color: 0x1d1f22, roughness: 0.5, metalness: 0.6 }),
    glass: new THREE.MeshPhysicalMaterial({ color: PAL.glass, roughness: 0.05, metalness: 0.1, clearcoat: 1, envMapIntensity: envIntensity * 1.6 }),
    tire: new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.92, metalness: 0 }),
    rim: new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.3, metalness: 0.9 }),
    hub: new THREE.MeshStandardMaterial({ color: 0x8a8e93, roughness: 0.35, metalness: 0.9 }),
    orange: new THREE.MeshStandardMaterial({ color: PAL.orange, roughness: 0.45, metalness: 0.2 }),
    lightW: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: 2.2 }),
    lightR: new THREE.MeshStandardMaterial({ color: 0x5a0a06, emissive: 0xff2a14, emissiveIntensity: 1.6 }),
    rail: new THREE.MeshStandardMaterial({ color: 0x9a9da2, roughness: 0.3, metalness: 0.9 }),
  };
  const { W, H, L, deck, rearZ } = TRUCK;
  const frontZ = rearZ - L;

  /* ---------- Контейнер ---------- */
  const container = new THREE.Group();
  container.name = 'container';
  root.add(container);

  const side = corrugated(L - 0.2, H - 0.24, 0.3, 0.06);
  const sideR = new THREE.Mesh(side, mats.box);
  sideR.rotation.y = Math.PI / 2;
  sideR.position.set(W / 2 - 0.03, deck + H / 2, rearZ - L / 2);
  const sideL = sideR.clone();
  sideL.rotation.y = -Math.PI / 2;
  sideL.position.x = -W / 2 + 0.03;
  [sideR, sideL].forEach((m) => {
    m.castShadow = true;
    m.receiveShadow = true;
    container.add(m);
  });

  // Внутренняя обшивка, видна только изнутри при «влёте» камеры
  const innerBox = new THREE.Mesh(new THREE.BoxGeometry(W - 0.14, H - 0.16, L - 0.12, 1, 1, 1), mats.inner);
  innerBox.position.set(0, deck + H / 2, rearZ - L / 2);
  container.add(innerBox);
  const innerRibs = [];
  for (let z = rearZ - 0.4; z > frontZ + 0.3; z -= 0.3) {
    innerRibs.push(boxAt(0.04, H - 0.2, 0.08, W / 2 - 0.1, deck + H / 2, z));
    innerRibs.push(boxAt(0.04, H - 0.2, 0.08, -W / 2 + 0.1, deck + H / 2, z));
  }
  // рёбра почти в тон стенке: внутри не «штрихкод», а мягкая гофра
  const ribs = new THREE.Mesh(merge(innerRibs), new THREE.MeshStandardMaterial({ color: 0x3c3e43, roughness: 0.9, metalness: 0.15 }));
  container.add(ribs);

  // Крыша, торцевая стенка, рама
  const roof = new THREE.Mesh(corrugated(L - 0.2, W - 0.1, 0.5, 0.03), mats.box);
  roof.rotation.set(-Math.PI / 2, 0, Math.PI / 2);
  roof.position.set(0, deck + H - 0.02, rearZ - L / 2);
  container.add(roof);

  const frameParts = [
    // нижние и верхние продольные балки
    boxAt(0.16, 0.16, L, W / 2 - 0.08, deck + 0.08, rearZ - L / 2),
    boxAt(0.16, 0.16, L, -W / 2 + 0.08, deck + 0.08, rearZ - L / 2),
    boxAt(0.12, 0.12, L, W / 2 - 0.06, deck + H - 0.06, rearZ - L / 2),
    boxAt(0.12, 0.12, L, -W / 2 + 0.06, deck + H - 0.06, rearZ - L / 2),
    // угловые стойки
    boxAt(0.18, H, 0.18, W / 2 - 0.09, deck + H / 2, rearZ - 0.09),
    boxAt(0.18, H, 0.18, -W / 2 + 0.09, deck + H / 2, rearZ - 0.09),
    boxAt(0.18, H, 0.18, W / 2 - 0.09, deck + H / 2, frontZ + 0.09),
    boxAt(0.18, H, 0.18, -W / 2 + 0.09, deck + H / 2, frontZ + 0.09),
    // задние поперечины
    boxAt(W, 0.2, 0.16, 0, deck + 0.1, rearZ - 0.08),
    boxAt(W, 0.22, 0.16, 0, deck + H - 0.11, rearZ - 0.08),
    boxAt(W, 0.2, 0.16, 0, deck + 0.1, frontZ + 0.08),
    boxAt(W, 0.22, 0.16, 0, deck + H - 0.11, frontZ + 0.08),
  ];
  // угловые фитинги
  [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ].forEach(([sx, sz]) => {
    frameParts.push(boxAt(0.22, 0.2, 0.22, (sx * (W - 0.22)) / 2, deck + 0.1, sz > 0 ? rearZ - 0.11 : frontZ + 0.11));
    frameParts.push(boxAt(0.22, 0.2, 0.22, (sx * (W - 0.22)) / 2, deck + H - 0.1, sz > 0 ? rearZ - 0.11 : frontZ + 0.11));
  });
  const cFrame = new THREE.Mesh(merge(frameParts), mats.frame);
  cFrame.castShadow = true;
  container.add(cFrame);

  // Ливрея на бортах
  const sideTex = sideTexture();
  const livMat = new THREE.MeshStandardMaterial({ map: sideTex, transparent: true, roughness: 0.5, metalness: 0.2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const livGeo = new THREE.PlaneGeometry(L - 0.4, (L - 0.4) * (728 / 2048));
  const livR = new THREE.Mesh(livGeo, livMat);
  livR.rotation.y = Math.PI / 2;
  livR.position.set(W / 2 + 0.035, deck + H / 2, rearZ - L / 2);
  const livL = livR.clone();
  livL.rotation.y = -Math.PI / 2;
  livL.position.x = -W / 2 - 0.035;
  container.add(livR, livL);

  // Торцевые двери спереди (для перехода «изнутри контейнера на площадку»)
  const farDoors = [];
  const farTex = new THREE.MeshStandardMaterial({ color: 0x45484e, roughness: 0.7, metalness: 0.4, side: THREE.DoubleSide });
  [-1, 1].forEach((sx) => {
    const pivot = new THREE.Group();
    pivot.position.set((sx * (W - 0.36)) / 2, deck + H / 2, frontZ + 0.2);
    const d = new THREE.Mesh(new THREE.BoxGeometry((W - 0.36) / 2, H - 0.42, 0.05), farTex);
    d.position.x = (-sx * (W - 0.36)) / 4;
    pivot.add(d);
    pivot.userData.sx = sx;
    container.add(pivot);
    farDoors.push(pivot);
  });

  // Задние двери: две створки на петлях по внешним краям
  const dTex = doorTexture();
  const doors = [];
  const dw = (W - 0.36) / 2;
  const dh = H - 0.42;
  [-1, 1].forEach((sx) => {
    const pivot = new THREE.Group();
    pivot.position.set((sx * (W - 0.36)) / 2, deck + H / 2, rearZ - 0.02);
    const body = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, 0.06), mats.box);
    body.position.set((-sx * dw) / 2, 0, -0.03);
    body.castShadow = true;
    const face = new THREE.PlaneGeometry(dw, dh);
    const uv = face.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 0.5 + (sx > 0 ? 0.5 : 0));
    // Лицевая плоскость с отступом и polygonOffset: при покачивании на стропах не мерцает поверх корпуса
    const faceMesh = new THREE.Mesh(
      face,
      new THREE.MeshStandardMaterial({ map: dTex, roughness: 0.5, metalness: 0.35, envMapIntensity: envIntensity, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
    );
    faceMesh.position.set((-sx * dw) / 2, 0, 0.012);
    // запорные штанги
    const bars = [];
    [0.18, 0.42].forEach((k) => {
      const bx = -sx * dw * k;
      const rod = new THREE.CylinderGeometry(0.022, 0.022, dh * 0.96, 8);
      rod.translate(bx, 0, 0.05);
      bars.push(rod);
      bars.push(boxAt(0.1, 0.12, 0.06, bx, -dh * 0.2, 0.06));
    });
    const hinges = [-0.38, -0.12, 0.12, 0.38].map((k) => boxAt(0.14, 0.08, 0.06, sx * 0.02, dh * k, 0.03));
    const hw = new THREE.Mesh(merge([...bars, ...hinges]), mats.rail);
    pivot.add(body, faceMesh, hw);
    pivot.userData.sx = sx;
    container.add(pivot);
    doors.push(pivot);
  });

  /* ---------- Полуприцеп и тягач (собираются после посадки) ---------- */
  const chassis = new THREE.Group();
  chassis.name = 'chassis';
  root.add(chassis);

  const trailerParts = [
    boxAt(0.18, 0.32, L - 0.3, 0.55, deck - 0.2, rearZ - L / 2),
    boxAt(0.18, 0.32, L - 0.3, -0.55, deck - 0.2, rearZ - L / 2),
    boxAt(W - 0.1, 0.12, L - 0.2, 0, deck - 0.04, rearZ - L / 2),
    // противоподкатный брус
    boxAt(2.2, 0.14, 0.14, 0, 0.62, rearZ - 0.2),
    boxAt(0.1, 0.5, 0.1, 0.7, 0.85, rearZ - 0.3),
    boxAt(0.1, 0.5, 0.1, -0.7, 0.85, rearZ - 0.3),
    // опорные стойки
    boxAt(0.12, 0.8, 0.12, 0.8, 0.7, rearZ - L + 2.0),
    boxAt(0.12, 0.8, 0.12, -0.8, 0.7, rearZ - L + 2.0),
    // боковая защита
    boxAt(0.04, 0.3, 2.6, W / 2 - 0.12, 0.85, rearZ - 4.2),
    boxAt(0.04, 0.3, 2.6, -W / 2 + 0.12, 0.85, rearZ - 4.2),
  ];
  const trailer = new THREE.Mesh(merge(trailerParts), mats.frame);
  trailer.castShadow = true;
  chassis.add(trailer);

  const tailL = new THREE.Mesh(boxAt(0.36, 0.12, 0.05, 0.85, 0.72, rearZ - 0.12), mats.lightR);
  const tailR = new THREE.Mesh(boxAt(0.36, 0.12, 0.05, -0.85, 0.72, rearZ - 0.12), mats.lightR);
  chassis.add(tailL, tailR);

  // Брызговики
  const flaps = new THREE.Mesh(
    merge([boxAt(0.6, 0.5, 0.02, 0.85, 0.42, rearZ - 0.55), boxAt(0.6, 0.5, 0.02, -0.85, 0.42, rearZ - 0.55)]),
    mats.cabDark
  );
  chassis.add(flaps);

  // Тягач
  const cabZ = frontZ - 1.25;
  const tractor = new THREE.Group();
  tractor.name = 'tractor';
  chassis.add(tractor);

  const tFrame = new THREE.Mesh(
    merge([
      boxAt(0.18, 0.3, 5.0, 0.5, 0.95, frontZ + 0.4),
      boxAt(0.18, 0.3, 5.0, -0.5, 0.95, frontZ + 0.4),
      boxAt(1.2, 0.12, 1.0, 0, 1.18, frontZ + 1.4), // седельное устройство
      boxAt(2.36, 0.4, 0.32, 0, 0.62, cabZ - 1.12), // бампер
    ]),
    mats.frame
  );
  tFrame.castShadow = true;
  tractor.add(tFrame);

  const cabBody = new THREE.Mesh(new RoundedBoxGeometry(W - 0.06, 2.5, 2.3, 5, 0.16), mats.cab);
  cabBody.position.set(0, 2.42, cabZ);
  cabBody.castShadow = true;
  tractor.add(cabBody);

  // Обтекатель между крышей кабины и контейнером
  const fair = new THREE.Mesh(new RoundedBoxGeometry(W - 0.12, 0.5, 1.9, 3, 0.12), mats.cab);
  fair.position.set(0, 3.84, cabZ + 0.15);
  fair.rotation.x = -0.12;
  tractor.add(fair);

  const glassParts = [
    boxAt(W - 0.3, 0.92, 0.04, 0, 3.0, cabZ - 1.16), // лобовое
    boxAt(0.04, 0.72, 1.0, W / 2 - 0.02, 3.0, cabZ - 0.45),
    boxAt(0.04, 0.72, 1.0, -W / 2 + 0.02, 3.0, cabZ - 0.45),
  ];
  const glass = new THREE.Mesh(merge(glassParts), mats.glass);
  glass.rotation.x = 0;
  tractor.add(glass);

  const grilleParts = [boxAt(1.5, 0.9, 0.05, 0, 1.75, cabZ - 1.16)];
  for (let i = 0; i < 6; i++) grilleParts.push(boxAt(1.42, 0.05, 0.08, 0, 1.38 + i * 0.15, cabZ - 1.19));
  tractor.add(new THREE.Mesh(merge(grilleParts), mats.cabDark));
  tractor.add(new THREE.Mesh(merge([boxAt(0.42, 0.14, 0.06, 0.92, 1.12, cabZ - 1.17), boxAt(0.42, 0.14, 0.06, -0.92, 1.12, cabZ - 1.17)]), mats.lightW));
  // Козырёк, зеркала, ступени, бак
  tractor.add(new THREE.Mesh(boxAt(W - 0.2, 0.08, 0.3, 0, 3.55, cabZ - 1.22), mats.cabDark));
  tractor.add(
    new THREE.Mesh(
      merge([
        // зеркала на кронштейнах от стойки кабины, одинаковые с обеих сторон
        boxAt(0.34, 0.05, 0.05, 1.38, 3.12, cabZ - 1.18),
        boxAt(0.3, 0.04, 0.04, 1.37, 2.7, cabZ - 1.18),
        boxAt(0.09, 0.52, 0.2, 1.57, 2.9, cabZ - 1.18),
        boxAt(0.34, 0.05, 0.05, -1.38, 3.12, cabZ - 1.18),
        boxAt(0.3, 0.04, 0.04, -1.37, 2.7, cabZ - 1.18),
        boxAt(0.09, 0.52, 0.2, -1.57, 2.9, cabZ - 1.18),
        boxAt(0.5, 0.06, 0.4, 1.0, 0.8, cabZ - 0.2),
        boxAt(0.5, 0.06, 0.4, -1.0, 0.8, cabZ - 0.2),
      ]),
      mats.cabDark
    )
  );
  const tank = new THREE.CylinderGeometry(0.32, 0.32, 1.2, 20);
  tank.rotateX(Math.PI / 2);
  tank.translate(1.0, 0.92, frontZ + 0.2);
  const tank2 = tank.clone();
  tank2.translate(-2.0, 0, 0);
  tractor.add(new THREE.Mesh(merge([tank, tank2]), mats.rail));

  // Ливрея кабины
  const cabMat = new THREE.MeshStandardMaterial({ map: cabTexture(), transparent: true, roughness: 0.4, metalness: 0.3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const cabDecal = new THREE.PlaneGeometry(2.2, 2.2);
  const cdR = new THREE.Mesh(cabDecal, cabMat);
  cdR.rotation.y = Math.PI / 2;
  cdR.position.set(W / 2 - 0.02, 2.2, cabZ + 0.05);
  const cdL = cdR.clone();
  cdL.rotation.y = -Math.PI / 2;
  cdL.position.x = -W / 2 + 0.02;
  tractor.add(cdR, cdL);

  // Колёса
  const wheels = [];
  const axles = [
    { z: rearZ - 1.1, dual: true },
    { z: rearZ - 2.5, dual: true },
    { z: frontZ + 1.4, dual: true },
    { z: cabZ - 0.2, dual: false },
  ];
  axles.forEach((a) => {
    [-1, 1].forEach((sx) => {
      const w = wheel(mats, a.dual);
      w.position.set(sx * (a.dual ? 0.92 : 1.02), 0.52, a.z);
      chassis.add(w);
      wheels.push(w);
    });
  });

  root.traverse((o) => {
    if (o.isMesh) o.castShadow = true;
  });

  const containerCenter = new THREE.Vector3(0, deck + H / 2, rearZ - L / 2);

  return {
    root,
    container,
    chassis,
    tractor,
    doors,
    farDoors,
    wheels,
    mats,
    containerCenter,
    rearFace: new THREE.Vector3(0, deck + H / 2, rearZ),
    setDoors(t) {
      const a = easeOut(t) * 1.75;
      doors.forEach((d) => (d.rotation.y = d.userData.sx * a));
    },
    setFarDoors(t) {
      const a = easeOut(t) * 1.6;
      farDoors.forEach((d) => (d.rotation.y = -d.userData.sx * a));
    },
    setSpin(angle) {
      wheels.forEach((w) => (w.rotation.x = angle));
    },
    // Сборка тягача и шасси после посадки контейнера: колёса и рама «вырастают» по очереди.
    setAssemble(t) {
      const s = (k) => Math.max(0.0001, easeOut(clamp01((t - k) / 0.45)));
      trailer.scale.setScalar(s(0));
      trailer.visible = t > 0.001;
      flaps.visible = tailL.visible = tailR.visible = t > 0.2;
      wheels.forEach((w, i) => {
        const v = s(0.1 + (i % 4) * 0.05);
        w.scale.setScalar(v);
        w.visible = t > 0.001;
      });
      tractor.position.z = (1 - easeOut(clamp01((t - 0.3) / 0.7))) * 4.5;
      tractor.visible = t > 0.3;
    },
  };
}
