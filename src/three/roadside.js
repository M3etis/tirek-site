import * as THREE from 'three';
import { canvasTexture, seededRandom } from './util.js';

// Трасса для облёта грузовика: асфальт с разметкой, который растворяется по краям и вдаль в светлый фон сайта.
// Группа поворачивается вместе с грузовиком, поэтому разворот машины читается как облёт камеры по трассе.
const ROAD_W = 9; // две полосы и обочины, м
const ROAD_L = 700;
const TILE = 12; // длина одного повтора разметки, м

function roadTexture() {
  const rnd = seededRandom(17);
  const t = canvasTexture(512, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#3b3c3e';
    ctx.fillRect(0, 0, w, h);
    // зерно асфальта и пятна
    for (let i = 0; i < 26000; i++) {
      const v = 40 + rnd() * 50;
      ctx.fillStyle = `rgba(${v},${v},${v + 2},${0.25 + rnd() * 0.35})`;
      ctx.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = `rgba(20,20,22,${0.08 + rnd() * 0.08})`;
      ctx.beginPath();
      ctx.ellipse(rnd() * w, rnd() * h, 30 + rnd() * 80, 60 + rnd() * 160, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // колеи светлее
    [0.3, 0.42, 0.58, 0.7].forEach((k) => {
      const g = ctx.createLinearGradient(w * k - 24, 0, w * k + 24, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.5, 'rgba(255,255,255,0.05)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(w * k - 24, 0, 48, h);
    });
    // разметка: сплошные по краям, прерывистая по оси
    ctx.fillStyle = 'rgba(236,234,226,0.92)';
    ctx.fillRect(w * 0.1, 0, w * 0.018, h);
    ctx.fillRect(w * 0.882, 0, w * 0.018, h);
    ctx.fillRect(w * 0.493, 0, w * 0.014, h * 0.33);
    // гравийная обочина за линией
    ctx.fillStyle = 'rgba(120,112,98,0.55)';
    ctx.fillRect(0, 0, w * 0.06, h);
    ctx.fillRect(w * 0.94, 0, w * 0.06, h);
  });
  t.wrapS = THREE.ClampToEdgeWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, ROAD_L / TILE);
  return t;
}

// Прозрачность полотна: обочины уходят в фон, дорога тает к обоим концам
function roadAlpha() {
  return canvasTexture(
    256,
    1024,
    (ctx, w, h) => {
      const across = ctx.createLinearGradient(0, 0, w, 0);
      across.addColorStop(0, '#000');
      across.addColorStop(0.1, '#fff');
      across.addColorStop(0.9, '#fff');
      across.addColorStop(1, '#000');
      ctx.fillStyle = across;
      ctx.fillRect(0, 0, w, h);
      const along = ctx.createLinearGradient(0, 0, 0, h);
      along.addColorStop(0, '#000');
      along.addColorStop(0.32, '#fff');
      along.addColorStop(0.68, '#fff');
      along.addColorStop(1, '#000');
      ctx.globalCompositeOperation = 'multiply';
      ctx.fillStyle = along;
      ctx.fillRect(0, 0, w, h);
    },
    { srgb: false }
  );
}

// Цвета силуэта города из 2D-горизонта (.skyline__near / .skyline__far)
const CITY_NEAR = 0xc4c0b7;
const CITY_FAR = 0xd6d3cb;

// Коробка с запечённой подсветкой граней: торцы светлее, боковины темнее, крыша светлее всех.
// Без освещения цвет предсказуем и совпадает с плоским силуэтом из вида сбоку.
function shadedBox() {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0); // основание на земле, чтобы масштаб по Y «выращивал» здание
  const shade = [0.93, 0.93, 1.05, 1, 1, 1]; // +x, -x, +y, -y, +z, -z
  const colors = [];
  for (let face = 0; face < 6; face++) for (let i = 0; i < 4; i++) colors.push(shade[face], shade[face], shade[face]);
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return g;
}

// Кварталы вдоль трассы: ближний ряд темнее, дальний светлее, как в 2D-силуэте.
// side -1 — сторона за грузовиком при виде сбоку: камера туда не смотрит сквозь дома, поэтому ряд тянется
// и позади машины и встаёт сразу на смену 2D-горизонту. side 1 — сторона камеры: только впереди по ходу
// (z < -10) и встаёт позже, когда камера уже ушла за машину.
function cityBlocks() {
  const rnd = seededRandom(11);
  const list = [];
  const add = (side, x, z, w, d, h, color) => list.push({ side, x, z, w, d, h, color });
  const cx = -1.6; // ось дороги
  [-1, 1].forEach((side) => {
    const start = side < 0 ? 70 : -12;
    // ближний ряд
    for (let z = start - rnd() * 6; z > -260; ) {
      const w = 6 + rnd() * 9;
      const d = 7 + rnd() * 12;
      const off = 16 + rnd() * 8 + w / 2;
      const h = 4 + rnd() * 10;
      add(side, cx + side * off, z - d / 2, w, d, h, CITY_NEAR);
      // ступенчатая надстройка у части домов
      if (rnd() > 0.7) add(side, cx + side * off, z - d / 2, w * 0.55, d * 0.55, h + 3 + rnd() * 7, CITY_NEAR);
      z -= d + 3 + rnd() * 10;
    }
    // дальний ряд: выше и реже
    for (let z = start - 20 - rnd() * 20; z > -320; ) {
      const w = 8 + rnd() * 14;
      const d = 8 + rnd() * 14;
      const off = 40 + rnd() * 30;
      const h = 12 + rnd() * 22;
      add(side, cx + side * off, z - d / 2, w, d, h, CITY_FAR);
      z -= d + 6 + rnd() * 18;
    }
  });
  return list;
}

function createCity() {
  const blocks = cityBlocks();
  const mesh = new THREE.InstancedMesh(shadedBox(), new THREE.MeshBasicMaterial({ vertexColors: true }), blocks.length);
  const col = new THREE.Color();
  blocks.forEach((b, i) => mesh.setColorAt(i, col.setHex(b.color)));
  mesh.frustumCulled = false; // границы инстансов меняются при росте
  // Волна роста идёт от грузовика вдаль: ближние к машине встают первыми
  const reach = Math.max(...blocks.map((b) => Math.abs(b.z)));
  blocks.forEach((b) => (b.delay = 0.6 * (Math.abs(b.z) / reach)));

  const m = new THREE.Matrix4();
  let lastBack = -1;
  let lastFront = -1;
  // back, front 0..1: рост стороны за грузовиком и стороны камеры
  function update(back, front) {
    mesh.visible = back > 0.001 || front > 0.001;
    if (!mesh.visible || (back === lastBack && front === lastFront)) return;
    lastBack = back;
    lastFront = front;
    blocks.forEach((b, i) => {
      const rise = b.side < 0 ? back : front;
      const k = THREE.MathUtils.clamp((rise - b.delay) / 0.4, 0, 1);
      const e = k * k * (3 - 2 * k);
      m.makeScale(b.w, Math.max(1e-3, b.h * e), b.d).setPosition(b.x, 0, b.z);
      mesh.setMatrixAt(i, m);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  return { mesh, update };
}

export function createRoadside(renderer) {
  const group = new THREE.Group();
  group.visible = false;
  const aniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 8;

  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(ROAD_W, ROAD_L),
    new THREE.MeshStandardMaterial({ map: roadTexture(), alphaMap: roadAlpha(), transparent: true, roughness: 0.92, metalness: 0, depthWrite: false })
  );
  road.material.map.anisotropy = aniso;
  road.rotation.x = -Math.PI / 2;
  road.position.set(-1.6, 0.004, 0);
  road.receiveShadow = true;
  group.add(road);

  // Даль растворяется в цвете фона сцены (#e8e7e3)
  const fog = new THREE.Fog(0xe8e7e3, 1e4, 2e4);

  const city = createCity();
  group.add(city.mesh);

  // fade 0..1: появление трассы; riseBack, riseFront 0..1: дома вырастают по сторонам от неё
  function update(fade, riseBack = fade, riseFront = fade) {
    group.visible = fade > 0.001;
    city.update(group.visible ? riseBack : 0, group.visible ? riseFront : 0);
    if (!group.visible) {
      fog.near = 1e4;
      fog.far = 2e4;
      return;
    }
    const e = fade * fade * (3 - 2 * fade);
    road.scale.y = 0.03 + 0.97 * e; // дорога вытягивается из-под колёс в обе стороны
    road.material.opacity = Math.min(1, fade * 2.2);
    fog.near = 40 + (1 - e) * 400;
    fog.far = 180 + (1 - e) * 900;
  }

  return { group, fog, update };
}
