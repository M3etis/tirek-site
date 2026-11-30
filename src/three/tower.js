import * as THREE from 'three';
import { boxAt, merge, canvasTexture, seededRandom, clamp01, easeOut } from './util.js';

// 15-этажная башня с волнообразными балконами на стилобате.
// build ∈ [0..1]: сначала растёт монолитный каркас, следом с отставанием идут фасад и балконы.
export const TOWER = {
  floors: 15,
  fh: 3.2,
  podium: 7,
  w: 26,
  d: 18,
};

function facadeTexture(rows, cols, seed) {
  const rnd = seededRandom(seed);
  const cell = 64;
  const W = cols * cell;
  const H = rows * cell;
  const lit = [];
  const color = canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = '#1b2430';
    ctx.fillRect(0, 0, W, H);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = c * cell;
        const y = r * cell;
        const g = ctx.createLinearGradient(x, y, x, y + cell);
        g.addColorStop(0, '#2a3a4e');
        g.addColorStop(1, '#16202b');
        ctx.fillStyle = g;
        ctx.fillRect(x + 3, y + 3, cell - 6, cell - 10);
        // штора или светлый интерьер
        if (rnd() > 0.55) {
          ctx.fillStyle = 'rgba(210,214,220,0.16)';
          ctx.fillRect(x + 3, y + 3, cell - 6, (cell - 10) * (0.2 + rnd() * 0.6));
        }
        lit.push(rnd());
      }
    }
    ctx.fillStyle = '#0c1016';
    for (let c = 0; c <= cols; c++) ctx.fillRect(c * cell - 2, 0, 4, H);
    for (let r = 0; r <= rows; r++) ctx.fillRect(0, r * cell - 5, W, 8);
  });
  const emissive = canvasTexture(W, H, (ctx) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    let i = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const v = lit[i++];
        if (v > 0.6) {
          const warm = v > 0.8 ? '#ffd9a0' : '#ffbf6e';
          const g = ctx.createRadialGradient(c * cell + cell / 2, r * cell + cell * 0.7, 2, c * cell + cell / 2, r * cell + cell / 2, cell * 0.7);
          g.addColorStop(0, warm);
          g.addColorStop(1, 'rgba(255,170,90,0.35)');
          ctx.fillStyle = g;
          ctx.fillRect(c * cell + 3, r * cell + 3, cell - 6, cell - 10);
        }
      }
    }
  });
  return { color, emissive };
}

function waveZ(x, phase, w) {
  const k = (Math.PI * 2) / (w * 0.52);
  return 1.25 + 0.85 * Math.sin(x * k + phase) + 0.25 * Math.sin(x * k * 2.1 - phase * 0.7);
}

function balconyGeometry(w, depthBase, phase, side = 1) {
  const pts = [];
  const n = 64;
  const half = w / 2 + 0.6;
  for (let i = 0; i <= n; i++) {
    const x = -half + (i / n) * half * 2;
    const edge = x < -w / 2 || x > w / 2 ? 0.2 + (1 - Math.min(1, (Math.abs(x) - w / 2) / 0.6)) * waveZ(x, phase, w) : waveZ(x, phase, w);
    pts.push(new THREE.Vector2(x, depthBase + Math.max(0.15, edge)));
  }
  const shape = new THREE.Shape();
  shape.moveTo(-half, depthBase - 0.2);
  pts.forEach((p) => shape.lineTo(p.x, p.y));
  shape.lineTo(half, depthBase - 0.2);
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: 0.32, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3, curveSegments: 4 });
  // shape лежит в XY: поворот переводит y → z, экструзия уходит вниз, поднимаем её на толщину плиты
  g.rotateX(Math.PI / 2);
  g.translate(0, 0.32, 0);
  if (side < 0) g.rotateY(Math.PI);
  return { geo: g, pts };
}

function railGeometry(pts, h, side = 1) {
  const pos = [];
  const idx = [];
  pts.forEach((p, i) => {
    pos.push(p.x, 0, p.y * side, p.x, h, p.y * side);
    if (i > 0) {
      const a = (i - 1) * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function createTower() {
  const { floors, fh, podium, w, d } = TOWER;
  const group = new THREE.Group();

  const mats = {
    concrete: new THREE.MeshStandardMaterial({ color: 0xb8b6b0, roughness: 0.92 }),
    slab: new THREE.MeshStandardMaterial({ color: 0xe9e6df, roughness: 0.55, metalness: 0.05 }),
    soffit: new THREE.MeshStandardMaterial({ color: 0xf1e6d2, roughness: 0.6, emissive: 0xffc27a, emissiveIntensity: 0 }),
    rail: new THREE.MeshPhysicalMaterial({ color: 0xa9c0d2, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false }),
    podium: new THREE.MeshPhysicalMaterial({ color: 0x1a1d22, roughness: 0.2, metalness: 0.6, clearcoat: 0.6 }),
    fin: new THREE.MeshStandardMaterial({ color: 0x3a3631, roughness: 0.5, metalness: 0.5 }),
    warm: new THREE.MeshBasicMaterial({ color: 0xffc27a }),
  };

  const tex = facadeTexture(floors, 14, 3);
  const texSide = facadeTexture(floors, 10, 5);
  const rowOf = (t, i) => {
    const c = t.clone();
    c.repeat.set(1, 1 / floors);
    c.offset.set(0, i / floors);
    c.needsUpdate = true;
    return c;
  };

  // Стилобат с вертикальными ламелями и тёплым светом в витринах
  const pod = new THREE.Group();
  pod.add(new THREE.Mesh(boxAt(w + 6, podium, d + 4, 0, podium / 2, 0), mats.podium));
  const glow = new THREE.Mesh(boxAt(w + 5.4, 3.0, 0.05, 0, 1.7, (d + 4) / 2 + 0.02), mats.warm);
  pod.add(glow);
  const fins = [];
  for (let x = -(w + 6) / 2 + 0.4; x < (w + 6) / 2; x += 0.9) fins.push(boxAt(0.12, podium - 0.4, 0.5, x, podium / 2 + 0.2, (d + 4) / 2 + 0.25));
  pod.add(new THREE.Mesh(merge(fins), mats.fin));
  pod.add(new THREE.Mesh(boxAt(w + 6.4, 0.4, d + 4.4, 0, podium, 0), mats.slab));
  group.add(pod);

  const floorsArr = [];
  for (let i = 0; i < floors; i++) {
    const y0 = podium + i * fh;
    const f = new THREE.Group();
    f.position.y = y0;

    // Каркас: плита + колонны
    const skel = new THREE.Group();
    const slab = new THREE.Mesh(boxAt(w, 0.32, d, 0, 0.16, 0), mats.concrete);
    const cols = [];
    for (let cx = 0; cx < 6; cx++)
      for (let cz = 0; cz < 4; cz++) cols.push(boxAt(0.55, fh - 0.32, 0.55, -w / 2 + 0.6 + (cx * (w - 1.2)) / 5, (fh - 0.32) / 2 + 0.32, -d / 2 + 0.6 + (cz * (d - 1.2)) / 3));
    const colMesh = new THREE.Mesh(merge(cols), mats.concrete);
    skel.add(slab, colMesh);
    f.add(skel);

    // Фасад: стекло с окнами, балконы, ограждения
    const fac = new THREE.Group();
    const gMat = new THREE.MeshPhysicalMaterial({
      map: rowOf(tex.color, i),
      emissiveMap: rowOf(tex.emissive, i),
      emissive: 0xffffff,
      emissiveIntensity: 0,
      roughness: 0.12,
      metalness: 0.4,
      clearcoat: 1,
      envMapIntensity: 0.9,
    });
    const sMat = gMat.clone();
    sMat.map = rowOf(texSide.color, i);
    sMat.emissiveMap = rowOf(texSide.emissive, i);
    const glassBox = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, fh - 0.3, d - 0.6), [sMat, sMat, mats.concrete, mats.concrete, gMat, gMat]);
    glassBox.position.y = fh / 2 + 0.15;
    fac.add(glassBox);
    const phase = i * 0.62;
    const front = balconyGeometry(w, d / 2 - 0.3, phase, 1);
    const back = balconyGeometry(w, d / 2 - 0.3, phase + 1.7, 1);
    back.geo.rotateY(Math.PI);
    const bal = new THREE.Mesh(merge([front.geo, back.geo]), mats.slab);
    bal.position.y = 0.05;
    fac.add(bal);
    const soffit = new THREE.Mesh(front.geo.clone(), mats.soffit);
    soffit.position.y = -0.02;
    soffit.scale.y = 0.2;
    fac.add(soffit);
    const railF = railGeometry(front.pts, 1.05);
    const railB = railGeometry(back.pts, 1.05);
    railB.rotateY(Math.PI);
    const rail = new THREE.Mesh(merge([railF, railB]), mats.rail);
    rail.position.y = 0.42;
    fac.add(rail);
    f.add(fac);

    group.add(f);
    floorsArr.push({ group: f, skel, colMesh, fac, gMat, sMat, rnd: Math.random() });
  }

  // Крыша и техэтаж
  const roof = new THREE.Group();
  roof.add(new THREE.Mesh(boxAt(w + 0.8, 0.5, d + 0.8, 0, 0.25, 0), mats.slab));
  roof.add(new THREE.Mesh(boxAt(10, 3.2, 7, -3, 2.1, -2), mats.podium));
  roof.position.y = podium + floors * fh;
  group.add(roof);

  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  let lightsLevel = 0;

  return {
    group,
    mats,
    floors: floorsArr,
    topAt(build) {
      return podium + Math.min(floors, build * 1.3 * floors) * fh;
    },
    // Отрисовка стадии стройки
    setBuild(b, lights = 0) {
      const S = clamp01(b) * 1.3 * floors; // каркас
      const F = (clamp01(b) * 1.3 - 0.32) * floors; // фасад
      floorsArr.forEach((fl, i) => {
        const sk = clamp01(S - i);
        fl.group.visible = sk > 0;
        fl.skel.visible = sk > 0;
        fl.colMesh.scale.y = Math.max(0.001, easeOut(sk));
        fl.colMesh.position.y = 0;
        const fa = clamp01(F - i);
        fl.fac.visible = fa > 0;
        fl.fac.scale.set(1, Math.max(0.001, easeOut(fa)), 1);
      });
      roof.visible = F >= floors - 0.01;
      if (lights !== lightsLevel) {
        lightsLevel = lights;
        floorsArr.forEach((fl) => {
          const k = clamp01(lights * 1.6 - fl.rnd * 0.6);
          fl.gMat.emissiveIntensity = k * 0.85;
          fl.sMat.emissiveIntensity = k * 0.7;
        });
        mats.soffit.emissiveIntensity = lights * 0.22;
        mats.warm.color.setRGB(1 * (0.5 + lights * 0.5), 0.76 * (0.5 + lights * 0.5), 0.48 * (0.5 + lights * 0.5));
      }
    },
  };
}
