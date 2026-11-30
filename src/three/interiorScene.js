import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { P, range } from '../phases.js';
import { boxAt, merge, canvasTexture, seededRandom, clamp01, easeOut, easeInOut, lerp, strut } from './util.js';

// Квартира на 9 этаже: та же комната проходит путь от голой плиты до сдачи.
const RW = 9; // ширина
const RD = 11.5; // глубина
const RH = 2.95;

function noiseTex(base, amp, seed, size = 512, repeat = 4) {
  const rnd = seededRandom(seed);
  const t = canvasTexture(size, size, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i++) {
      const a = (rnd() - 0.5) * amp;
      ctx.fillStyle = a > 0 ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${-a})`;
      const s = 1 + rnd() * 3;
      ctx.fillRect(rnd() * w, rnd() * h, s, s);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat, repeat);
  return t;
}

function woodTex() {
  const rnd = seededRandom(9);
  const t = canvasTexture(1024, 1024, (ctx, w, h) => {
    const pw = 128;
    for (let x = 0; x < w; x += pw) {
      let y = -rnd() * 600;
      while (y < h) {
        const len = 500 + rnd() * 500;
        const tone = 186 + rnd() * 26;
        ctx.fillStyle = `rgb(${tone},${tone * 0.8},${tone * 0.6})`;
        ctx.fillRect(x, y, pw, len);
        ctx.strokeStyle = 'rgba(110,72,40,0.18)';
        for (let i = 0; i < 9; i++) {
          ctx.beginPath();
          const gx = x + 8 + rnd() * (pw - 16);
          ctx.moveTo(gx, y);
          ctx.bezierCurveTo(gx + 6, y + len * 0.3, gx - 6, y + len * 0.6, gx + 3, y + len);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(70,45,25,0.35)';
        ctx.fillRect(x, y, pw, 2);
        y += len;
      }
      ctx.fillStyle = 'rgba(70,45,25,0.4)';
      ctx.fillRect(x, 0, 2, h);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 3);
  return t;
}

function outsideTex() {
  return canvasTexture(2048, 1024, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#3a557a');
    g.addColorStop(0.55, '#8ea6c2');
    g.addColorStop(0.75, '#d9c8b2');
    g.addColorStop(1, '#3b3a3a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const rnd = seededRandom(4);
    for (let x = 0; x < w; ) {
      const bw = 40 + rnd() * 120;
      const bh = 60 + rnd() * 260;
      const y = h * 0.78 - bh;
      ctx.fillStyle = `rgb(${70 + rnd() * 30},${78 + rnd() * 30},${96 + rnd() * 30})`;
      ctx.fillRect(x, y, bw, bh + h);
      for (let yy = y + 8; yy < h * 0.78; yy += 14)
        for (let xx = x + 6; xx < x + bw - 6; xx += 12)
          if (rnd() > 0.7) {
            ctx.fillStyle = 'rgba(255,204,140,0.9)';
            ctx.fillRect(xx, yy, 5, 6);
          }
      x += bw + 6;
    }
    // Байтерек вдали
    ctx.fillStyle = '#5b6c86';
    ctx.fillRect(w * 0.62, h * 0.3, 10, h * 0.5);
    ctx.beginPath();
    ctx.arc(w * 0.62 + 5, h * 0.28, 26, 0, Math.PI * 2);
    ctx.fillStyle = '#e9c27a';
    ctx.fill();
  });
}

export function createInteriorScene(env) {
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.5;
  scene.background = new THREE.Color(0x1d2129);
  const camera = new THREE.PerspectiveCamera(58, 1, 0.05, 300);

  const hemi = new THREE.HemisphereLight(0xe8eefc, 0x6b6156, 0.85);
  scene.add(hemi);
  const day = new THREE.DirectionalLight(0xc9d8ff, 1.3);
  day.position.set(20, 8, -4);
  day.castShadow = true;
  day.shadow.mapSize.set(1024, 1024);
  Object.assign(day.shadow.camera, { left: -12, right: 12, top: 8, bottom: -8, far: 60 });
  scene.add(day);
  const warmLights = [];
  for (let i = 0; i < 3; i++) {
    const l = new THREE.PointLight(0xffd7a8, 0, 9, 1.5);
    l.position.set(-1.2 + (i % 2) * 2.4, RH - 0.25, -2.5 - i * 3.2);
    scene.add(l);
    warmLights.push(l);
  }
  const workLight = new THREE.PointLight(0xfff1d6, 14, 10, 1.4);
  workLight.position.set(-2.2, 1.8, -6.2);
  scene.add(workLight);

  const M = {
    concrete: new THREE.MeshStandardMaterial({ map: noiseTex('#86847f', 0.16, 1), roughness: 0.95 }),
    ceiling: new THREE.MeshStandardMaterial({ map: noiseTex('#8e8c87', 0.12, 2), roughness: 0.95 }),
    drywall: new THREE.MeshStandardMaterial({ color: 0xd9d8d2, roughness: 0.9 }),
    paint: new THREE.MeshStandardMaterial({ color: 0xf1efea, roughness: 0.85 }),
    stud: new THREE.MeshStandardMaterial({ color: 0xa8acb1, roughness: 0.4, metalness: 0.8 }),
    frame: new THREE.MeshStandardMaterial({ color: 0x1e2226, roughness: 0.4, metalness: 0.6 }),
    glass: new THREE.MeshPhysicalMaterial({ color: 0xcfe0ef, roughness: 0.02, metalness: 0, transparent: true, opacity: 0.12, depthWrite: false }),
    wood: new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.55 }),
    white: new THREE.MeshPhysicalMaterial({ color: 0xf4f3f0, roughness: 0.35, clearcoat: 0.4 }),
    quartz: new THREE.MeshPhysicalMaterial({ color: 0xf7f6f3, roughness: 0.15, clearcoat: 0.8 }),
    black: new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.5, metalness: 0.5 }),
    oak: new THREE.MeshStandardMaterial({ color: 0xb48d62, roughness: 0.55 }),
    fabric: new THREE.MeshStandardMaterial({ color: 0x8c8a85, roughness: 1 }),
    alu: new THREE.MeshStandardMaterial({ color: 0xbfc3c8, roughness: 0.35, metalness: 0.85 }),
    orange: new THREE.MeshStandardMaterial({ color: 0xee8a2b, roughness: 0.5 }),
    lampOn: new THREE.MeshBasicMaterial({ color: 0xfff3dc }),
    rail: new THREE.MeshPhysicalMaterial({ color: 0xbcd0de, roughness: 0.05, transparent: true, opacity: 0.25, side: THREE.DoubleSide, depthWrite: false }),
    balcony: new THREE.MeshStandardMaterial({ color: 0xe6e2da, roughness: 0.6 }),
    green: new THREE.MeshStandardMaterial({ color: 0x4e6b3d, roughness: 0.9, flatShading: true }),
    cable: new THREE.MeshStandardMaterial({ color: 0x232426, roughness: 0.6 }),
  };

  const x0 = -RW / 2;
  const x1 = RW / 2;
  const z1 = -RD;

  /* ---------- Коробка: плита, потолок, колонны, витраж ---------- */
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), M.concrete);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, -RD / 2);
  floor.receiveShadow = true;
  scene.add(floor);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(RW, RD), M.ceiling);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.set(0, RH + 0.25, -RD / 2);
  scene.add(ceil);

  // Витраж справа с выходом на волнистый балкон
  const glazing = [];
  for (let z = 0; z >= z1; z -= 1.55) glazing.push(boxAt(0.09, RH + 0.25, 0.09, x1, (RH + 0.25) / 2, z));
  glazing.push(boxAt(0.1, 0.1, RD, x1, 0.05, -RD / 2), boxAt(0.12, 0.12, RD, x1, RH + 0.2, -RD / 2));
  scene.add(new THREE.Mesh(merge(glazing), M.frame));
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(RD, RH + 0.2), M.glass);
  glass.rotation.y = -Math.PI / 2;
  glass.position.set(x1, (RH + 0.2) / 2, -RD / 2);
  scene.add(glass);

  // Балкон: волнистая плита и стеклянное ограждение
  const bShape = new THREE.Shape();
  const pts = [];
  // x — координата z комнаты, y — вынос балкона наружу
  for (let i = 0; i <= 48; i++) {
    const z = 1.5 - (i / 48) * (RD + 3);
    pts.push(new THREE.Vector2(z, 1.5 + 0.9 * Math.sin(z * 0.55 + 1.3)));
  }
  // после поворотов ниже ось x фигуры превращается в −z, поэтому берём −z
  bShape.moveTo(-pts[0].x, 0);
  pts.forEach((p) => bShape.lineTo(-p.x, p.y));
  bShape.lineTo(-pts[pts.length - 1].x, 0);
  bShape.closePath();
  const bGeo = new THREE.ExtrudeGeometry(bShape, { depth: 0.3, bevelEnabled: false });
  bGeo.rotateX(Math.PI / 2);
  bGeo.rotateY(Math.PI / 2);
  const bal = new THREE.Mesh(bGeo, M.balcony);
  bal.position.set(x1, 0.02, 0);
  scene.add(bal);
  const rp = [];
  const ri = [];
  pts.forEach((p, i) => {
    rp.push(x1 + p.y, 0, p.x, x1 + p.y, 1.05, p.x);
    if (i) ri.push((i - 1) * 2, (i - 1) * 2 + 1, i * 2, (i - 1) * 2 + 1, i * 2 + 1, i * 2);
  });
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3));
  rg.setIndex(ri);
  rg.computeVertexNormals();
  scene.add(new THREE.Mesh(rg, M.rail));
  // Верхний балкон (потолок снаружи)
  const balTop = bal.clone();
  balTop.position.y = RH + 0.6;
  scene.add(balTop);

  // Вид наружу: вечерний город
  const outMat = new THREE.MeshBasicMaterial({ map: outsideTex(), fog: false });
  const outR = new THREE.Mesh(new THREE.PlaneGeometry(120, 60), outMat);
  outR.rotation.y = -Math.PI / 2;
  outR.position.set(46, 6, -10);
  scene.add(outR);
  const outB = new THREE.Mesh(new THREE.PlaneGeometry(90, 45), outMat);
  outB.position.set(0, 4, -50);
  scene.add(outB);

  // Задняя стена с окном, левая с проёмами (бетон: всегда)
  const backParts = [
    boxAt(3.0, RH + 0.25, 0.25, x0 + 1.5, (RH + 0.25) / 2, z1),
    boxAt(3.0, RH + 0.25, 0.25, x1 - 1.5, (RH + 0.25) / 2, z1),
    boxAt(3.0, 0.8, 0.25, 0, 0.4, z1),
    boxAt(3.0, 0.45, 0.25, 0, RH + 0.25 - 0.225, z1),
  ];
  const backWall = new THREE.Mesh(merge(backParts), M.concrete);
  backWall.receiveShadow = true;
  scene.add(backWall);
  scene.add(new THREE.Mesh(merge([boxAt(3.0, 0.08, 0.08, 0, 0.82, z1 + 0.1), boxAt(3.0, 0.08, 0.08, 0, RH - 0.2, z1 + 0.1), boxAt(0.08, RH - 1, 0.08, 0, 1.75, z1 + 0.1)]), M.frame));
  const leftConcrete = new THREE.Mesh(boxAt(0.25, RH + 0.25, RD, x0, (RH + 0.25) / 2, -RD / 2), M.concrete);
  scene.add(leftConcrete);
  const cols = new THREE.Mesh(merge([boxAt(0.5, RH + 0.25, 0.5, x1 - 0.4, (RH + 0.25) / 2, -4.2), boxAt(0.5, RH + 0.25, 0.5, x1 - 0.4, (RH + 0.25) / 2, -8.4)]), M.concrete);
  scene.add(cols);

  /* ---------- Стадия 1: черновая (стремянка, кабель, прожектор, профиль) ---------- */
  const rough = new THREE.Group();
  const ladder = new THREE.Group();
  const lp = [];
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  [[-0.32, 0.32]].forEach(([a, b]) => {
    lp.push(strut(V(a, 0, 0.45), V(a, 1.9, 0), 0.06), strut(V(b, 0, 0.45), V(b, 1.9, 0), 0.06));
    lp.push(strut(V(a, 0, -0.55), V(a, 1.85, -0.02), 0.05), strut(V(b, 0, -0.55), V(b, 1.85, -0.02), 0.05));
  });
  for (let i = 1; i < 6; i++) lp.push(boxAt(0.62, 0.04, 0.12, 0, i * 0.33, 0.45 - (i * 0.33 * 0.45) / 1.9));
  lp.push(boxAt(0.7, 0.06, 0.26, 0, 1.92, 0));
  ladder.add(new THREE.Mesh(merge(lp), M.alu));
  ladder.position.set(-2.9, 0, -3.6);
  ladder.rotation.y = 0.5;
  rough.add(ladder);
  const coil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 40), M.cable);
  coil.rotation.x = Math.PI / 2;
  coil.position.set(0.4, 0.04, -4.2);
  const coil2 = coil.clone();
  coil2.scale.setScalar(0.8);
  coil2.position.y = 0.09;
  rough.add(coil, coil2);
  const tripod = new THREE.Group();
  tripod.add(new THREE.Mesh(merge([strut(V(0, 1.6, 0), V(0.4, 0, 0.2), 0.03), strut(V(0, 1.6, 0), V(-0.4, 0, 0.2), 0.03), strut(V(0, 1.6, 0), V(0, 0, -0.45), 0.03)]), M.black));
  tripod.add(new THREE.Mesh(boxAt(0.42, 0.3, 0.12, 0, 1.75, 0), M.orange));
  tripod.add(new THREE.Mesh(boxAt(0.36, 0.24, 0.02, 0, 1.75, 0.07), M.lampOn));
  tripod.position.set(-2.2, 0, -6.4);
  rough.add(tripod);
  const buckets = [];
  [[-1.8, -8.6], [-1.3, -8.9], [1.6, -7.8]].forEach(([x, z]) => {
    const b = new THREE.CylinderGeometry(0.17, 0.15, 0.38, 18);
    b.translate(x, 0.19, z);
    buckets.push(b);
  });
  rough.add(new THREE.Mesh(merge(buckets), M.white));
  rough.add(new THREE.Mesh(merge([boxAt(1.2, 0.18, 2.4, 1.4, 0.09, -2.6), boxAt(1.2, 0.04, 2.4, 1.42, 0.2, -2.62)]), M.drywall));
  rough.add(new THREE.Mesh(boxAt(0.3, 0.12, 0.2, 0.9, 0.06, -5.2), M.orange)); // шуруповёрт
  // металлический профиль и подвесы потолка
  const studs = [];
  for (let z = -0.3; z > z1; z -= 0.6) studs.push(boxAt(0.05, RH, 0.07, x0 + 0.3, RH / 2, z));
  for (let x = x0 + 0.6; x < x1 - 0.5; x += 1.2) studs.push(boxAt(0.04, 0.04, RD, x, RH, -RD / 2));
  for (let z = -1; z > z1; z -= 1.2) studs.push(boxAt(RW - 1, 0.04, 0.04, 0, RH - 0.02, z));
  const studMesh = new THREE.Mesh(merge(studs), M.stud);
  rough.add(studMesh);
  rough.traverse((o) => o.isMesh && (o.castShadow = true));
  scene.add(rough);

  /* ---------- Стадия 2: перегородки и потолок ---------- */
  const walls = new THREE.Group();
  const wallL = new THREE.Mesh(boxAt(0.1, RH, RD, x0 + 0.32, RH / 2, -RD / 2), M.drywall);
  const wallB = new THREE.Mesh(merge([boxAt(3.0, RH, 0.08, x0 + 1.5, RH / 2, z1 + 0.17), boxAt(3.0, RH, 0.08, x1 - 1.5, RH / 2, z1 + 0.17)]), M.drywall);
  const doorFrames = new THREE.Mesh(merge([boxAt(0.14, 2.15, 1.0, x0 + 0.36, 1.075, -6.2), boxAt(0.14, 2.15, 1.0, x0 + 0.36, 1.075, -9.6)]), M.black);
  const ceilPanel = new THREE.Mesh(new THREE.PlaneGeometry(RW - 0.6, RD - 0.2), M.drywall);
  ceilPanel.rotation.x = Math.PI / 2;
  ceilPanel.position.set(-0.1, RH, -RD / 2);
  // световой короб вдоль окна
  const cove = new THREE.Mesh(boxAt(0.9, 0.22, RD - 0.4, x1 - 1.0, RH - 0.11, -RD / 2), M.drywall);
  walls.add(wallL, wallB, doorFrames, ceilPanel, cove);
  wallL.receiveShadow = wallB.receiveShadow = true;
  scene.add(walls);

  /* ---------- Стадия 3: пол, покраска, свет ---------- */
  const wood = new THREE.Mesh(new THREE.PlaneGeometry(RW - 0.4, RD), M.wood);
  wood.rotation.x = -Math.PI / 2;
  wood.receiveShadow = true;
  const woodPivot = new THREE.Group();
  woodPivot.position.set(-0.05, 0.012, z1);
  wood.position.set(0, 0, RD / 2);
  woodPivot.add(wood);
  scene.add(woodPivot);
  const downlights = [];
  for (let z = -1.6; z > z1 + 0.5; z -= 1.9)
    for (const x of [-2.4, 0.4]) {
      const d = new THREE.CircleGeometry(0.07, 16);
      d.rotateX(Math.PI / 2);
      d.translate(x, RH - 0.005, z);
      downlights.push(d);
    }
  const dl = new THREE.Mesh(merge(downlights), M.lampOn);
  scene.add(dl);
  const coveLight = new THREE.Mesh(boxAt(0.02, 0.05, RD - 0.6, x1 - 0.56, RH - 0.25, -RD / 2), M.lampOn);
  scene.add(coveLight);

  /* ---------- Стадия 4: кухня, мебель ---------- */
  const furn = new THREE.Group();
  const kitchen = new THREE.Group();
  kitchen.add(new THREE.Mesh(boxAt(0.62, 2.3, 4.4, x0 + 0.7, 1.15, -8.0), M.white));
  kitchen.add(new THREE.Mesh(boxAt(0.66, 0.04, 4.4, x0 + 0.72, 0.92, -8.0), M.quartz));
  const handles = [];
  for (let z = -6.0; z > -10.1; z -= 0.6) handles.push(boxAt(0.03, 0.5, 0.02, x0 + 1.02, 1.6, z));
  kitchen.add(new THREE.Mesh(merge(handles), M.black));
  kitchen.add(new THREE.Mesh(boxAt(0.04, 0.5, 0.7, x0 + 1.02, 1.35, -7.0), M.black)); // духовка
  furn.add(kitchen);
  const island = new THREE.Group();
  island.add(new THREE.Mesh(new RoundedBoxGeometry(1.0, 0.88, 3.2, 3, 0.02), M.white));
  const top = new THREE.Mesh(new RoundedBoxGeometry(1.15, 0.05, 3.35, 3, 0.02), M.quartz);
  top.position.y = 0.46;
  island.add(top);
  island.position.set(-1.6, 0.44, -6.8);
  furn.add(island);
  const stools = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const s = new THREE.Group();
    const seat = new THREE.CylinderGeometry(0.2, 0.2, 0.05, 20);
    seat.translate(0, 0.72, 0);
    const legs = [];
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.6;
      legs.push(strut(V(Math.cos(a) * 0.13, 0.7, Math.sin(a) * 0.13), V(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2), 0.025));
    }
    s.add(new THREE.Mesh(seat, M.oak), new THREE.Mesh(merge(legs), M.black));
    s.position.set(-0.85, 0, -5.9 - i * 0.85);
    stools.add(s);
  }
  furn.add(stools);
  const dining = new THREE.Group();
  dining.add(new THREE.Mesh(merge([boxAt(1.0, 0.04, 1.9, 0, 0.75, 0), strut(V(-0.4, 0, -0.8), V(-0.4, 0.73, -0.8), 0.04), strut(V(0.4, 0, -0.8), V(0.4, 0.73, -0.8), 0.04), strut(V(-0.4, 0, 0.8), V(-0.4, 0.73, 0.8), 0.04), strut(V(0.4, 0, 0.8), V(0.4, 0.73, 0.8), 0.04)]), M.oak));
  [[-0.7, -0.45], [-0.7, 0.45], [0.7, -0.45], [0.7, 0.45]].forEach(([x, z]) => {
    const c = new THREE.Group();
    c.add(new THREE.Mesh(merge([boxAt(0.44, 0.05, 0.44, 0, 0.45, 0), boxAt(0.44, 0.42, 0.04, 0, 0.7, x > 0 ? 0.2 : -0.2)]), M.fabric));
    c.add(new THREE.Mesh(merge([strut(V(-0.18, 0, -0.18), V(-0.18, 0.45, -0.18), 0.025), strut(V(0.18, 0, -0.18), V(0.18, 0.45, -0.18), 0.025), strut(V(-0.18, 0, 0.18), V(-0.18, 0.45, 0.18), 0.025), strut(V(0.18, 0, 0.18), V(0.18, 0.45, 0.18), 0.025)]), M.black));
    c.position.set(x, 0, z);
    c.rotation.y = x > 0 ? Math.PI / 2 : -Math.PI / 2;
    dining.add(c);
  });
  dining.position.set(1.9, 0, -8.6);
  furn.add(dining);
  const pendant = new THREE.Mesh(merge([boxAt(0.01, 0.9, 0.01, 1.9, RH - 0.45, -8.6), new THREE.CylinderGeometry(0.18, 0.24, 0.22, 24).translate(1.9, RH - 0.95, -8.6)]), M.black);
  furn.add(pendant);
  const plant = new THREE.Group();
  plant.add(new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.18, 0.5, 20).translate(0, 0.25, 0), M.white));
  plant.add(new THREE.Mesh(new THREE.IcosahedronGeometry(0.5, 1).scale(1, 1.4, 1).translate(0, 1.05, 0), M.green));
  plant.position.set(3.7, 0, -2.4);
  furn.add(plant);
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 3.2), new THREE.MeshStandardMaterial({ color: 0xcfc6b8, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(1.9, 0.02, -8.6);
  furn.add(rug);
  furn.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  scene.add(furn);
  const furnItems = [kitchen, island, stools, dining, pendant, plant, rug];

  const camA = new THREE.Vector3();
  const camB = new THREE.Vector3();
  const lookA = new THREE.Vector3();
  const lookB = new THREE.Vector3();
  function layout({ width, height }) {
    camera.aspect = width / height;
    camera.fov = camera.aspect < 0.8 ? 72 : 56;
    camA.set(-0.2, 1.62, 0.4);
    camB.set(0.1, 1.55, -1.6);
    lookA.set(0.6, 1.4, -11);
    lookB.set(0.2, 1.35, -11);
    camera.updateProjectionMatrix();
  }

  const pop = (obj, t, base = 1) => {
    const s = Math.max(0.0001, easeOut(t));
    obj.visible = t > 0.001;
    obj.scale.setScalar(s * base);
  };
  const paintFrom = new THREE.Color(0xd9d8d2);
  const paintTo = new THREE.Color(0xf3f1ec);

  function update(p) {
    const f = range(p, P.fitout);
    const sRough = 1 - clamp01((f - 0.42) / 0.12);
    const sWalls = clamp01((f - 0.16) / 0.2);
    const sFloor = clamp01((f - 0.45) / 0.22);
    const sFurn = clamp01((f - 0.7) / 0.25);

    rough.visible = sRough > 0.001;
    rough.children.forEach((c) => {
      if (c === studMesh) return;
      c.scale.setScalar(Math.max(0.0001, sRough));
    });
    studMesh.visible = sWalls < 1;
    ladder.position.x = lerp(-2.9, -3.3, sWalls);
    workLight.intensity = 14 * sRough;

    // Гипсокартон: стены «поднимаются» из пола, потолок закрывается
    wallL.scale.y = Math.max(0.0001, easeOut(sWalls));
    wallB.scale.y = Math.max(0.0001, easeOut(clamp01(sWalls * 1.3 - 0.2)));
    walls.visible = sWalls > 0.001;
    ceilPanel.position.y = RH + (1 - easeOut(clamp01(sWalls * 1.2 - 0.2))) * 0.3;
    ceilPanel.visible = sWalls > 0.25;
    doorFrames.visible = sWalls > 0.6;
    cove.visible = sWalls > 0.5;
    M.drywall.color.copy(paintFrom).lerp(paintTo, sFloor);

    // Паркет раскатывается от задней стены к камере
    woodPivot.visible = sFloor > 0.001;
    woodPivot.scale.set(1, 1, Math.max(0.0001, easeInOut(sFloor)));
    dl.visible = coveLight.visible = sFloor > 0.6;
    warmLights.forEach((l) => (l.intensity = sFloor > 0.6 ? 3.2 * clamp01((sFloor - 0.6) / 0.4) : 0));

    furnItems.forEach((it, i) => pop(it, clamp01(sFurn * 1.6 - i * 0.1)));
    furn.visible = sFurn > 0.001;

    const ct = easeInOut(f);
    camera.position.lerpVectors(camA, camB, ct);
    const look = new THREE.Vector3().lerpVectors(lookA, lookB, ct);
    // при входе с балкона камера «доезжает» внутрь
    const enter = easeOut(range(p, [P.sceneInterior, P.fitout[0] + 0.4]));
    camera.position.x += (1 - enter) * 2.6;
    camera.position.z += (1 - enter) * 1.2;
    camera.lookAt(look);
  }

  return { scene, camera, layout, update };
}
