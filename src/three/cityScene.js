import * as THREE from 'three';
import { createTower, TOWER } from './tower.js';
import { createCrane } from './crane.js';
import { P, range } from '../phases.js';
import { boxAt, merge, canvasTexture, seededRandom, lerp, smooth, easeInOut } from './util.js';

// Небо для отражений в стекле: градиент синего часа, запекается в PMREM.
function skyEnv(renderer) {
  const s = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 16);
  const col = [];
  const top = new THREE.Color('#38506f');
  const mid = new THREE.Color('#9db0c6');
  const hor = new THREE.Color('#e6cfb2');
  const gnd = new THREE.Color('#2b2d30');
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 50;
    const c = y > 0.25 ? mid.clone().lerp(top, (y - 0.25) / 0.75) : y > 0 ? hor.clone().lerp(mid, y / 0.25) : gnd;
    col.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(s, 0.02).texture;
  pm.dispose();
  return tex;
}

function groundTexture() {
  const t = canvasTexture(1024, 1024, (ctx, w, h) => {
    ctx.fillStyle = '#6f6f6c';
    ctx.fillRect(0, 0, w, h);
    const rnd = seededRandom(11);
    for (let i = 0; i < 9000; i++) {
      const v = 95 + rnd() * 40;
      ctx.fillStyle = `rgba(${v},${v},${v - 4},0.25)`;
      ctx.fillRect(rnd() * w, rnd() * h, 2, 2);
    }
    ctx.strokeStyle = 'rgba(40,40,40,0.16)';
    ctx.lineWidth = 2;
    for (let x = 0; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(16, 16);
  return t;
}

function blockTexture(cols, rows, seed, base = '#8b7f72') {
  const rnd = seededRandom(seed);
  const cw = 40;
  const ch = 48;
  const map = canvasTexture(cols * cw, rows * ch, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = '#20252c';
        ctx.fillRect(c * cw + 9, r * ch + 10, cw - 18, ch - 20);
      }
  });
  const em = canvasTexture(cols * cw, rows * ch, (ctx, w, h) => {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, w, h);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++)
        if (rnd() > 0.74) {
          ctx.fillStyle = rnd() > 0.5 ? '#ffcf8a' : '#ffb35e';
          ctx.fillRect(c * cw + 9, r * ch + 10, cw - 18, ch - 20);
        }
  });
  return { map, em };
}

export function createCityScene(env, renderer) {
  const scene = new THREE.Scene();
  const sky = renderer ? skyEnv(renderer) : env;
  scene.environment = sky;
  scene.fog = new THREE.Fog(0xa3b1c2, 100, 300);
  const camera = new THREE.PerspectiveCamera(32, 1, 0.5, 1200);

  scene.add(new THREE.HemisphereLight(0xa9bddb, 0x3a3936, 1.15));
  const sun = new THREE.DirectionalLight(0xffd2a6, 1.4);
  sun.position.set(-60, 40, 50);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -60, right: 60, top: 70, bottom: -20, far: 260 });
  sun.shadow.bias = -0.0005;
  scene.add(sun);

  // Земля: площадь, тротуар, проезжая часть
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, 1200),
    new THREE.MeshStandardMaterial({ map: groundTexture(), color: 0x9a9a96, roughness: 0.95 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(1200, 14), new THREE.MeshStandardMaterial({ color: 0x2c2d30, roughness: 0.85 }));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, 0.02, 40);
  road.receiveShadow = true;
  scene.add(road);
  const marks = [];
  for (let x = -300; x < 300; x += 8) marks.push(boxAt(4, 0.02, 0.22, x, 0.04, 40));
  scene.add(new THREE.Mesh(merge(marks), new THREE.MeshBasicMaterial({ color: 0xd8d6cf })));
  // Бортик и забор стройплощадки
  // Забор стройплощадки убирается после сдачи объекта
  const fence = new THREE.Mesh(boxAt(70, 2.2, 0.08, 0, 1.1, 22), new THREE.MeshStandardMaterial({ color: 0x3c4148, roughness: 0.7 }));
  scene.add(fence);

  // Фонари вдоль улицы
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.5, metalness: 0.6 });
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xffe2b0 });
  const poles = [];
  const lamps = [];
  for (let x = -66; x <= 66; x += 22) {
    poles.push(boxAt(0.18, 6.5, 0.18, x, 3.25, 32));
    poles.push(boxAt(1.4, 0.12, 0.18, x + 0.6, 6.45, 32));
    lamps.push(boxAt(0.6, 0.14, 0.34, x + 1.2, 6.35, 32));
  }
  scene.add(new THREE.Mesh(merge(poles), poleMat));
  scene.add(new THREE.Mesh(merge(lamps), lampMat));
  [-22, 0, 22].forEach((x) => {
    const pl = new THREE.PointLight(0xffc98a, 30, 26, 1.6);
    pl.position.set(x + 1.2, 6, 32);
    scene.add(pl);
  });

  // Деревья бульвара
  const rnd = seededRandom(21);
  const trunks = [];
  const crowns = [];
  for (let x = -78; x <= 78; x += 9) {
    if (Math.abs(x) < 6) continue;
    const s = 0.8 + rnd() * 0.5;
    trunks.push(boxAt(0.22, 2.6 * s, 0.22, x + rnd() * 2, 1.3 * s, 28 + rnd() * 1.5));
    const c = new THREE.IcosahedronGeometry(1.7 * s, 3);
    c.scale(1, 1.25, 1);
    c.translate(x + rnd() * 2, 3.6 * s, 28 + rnd() * 1.5);
    crowns.push(c);
  }
  scene.add(new THREE.Mesh(merge(trunks), new THREE.MeshStandardMaterial({ color: 0x2e2620 })));
  const crownMesh = new THREE.Mesh(merge(crowns), new THREE.MeshStandardMaterial({ color: 0x3f4f33, roughness: 0.95 }));
  crownMesh.castShadow = true;
  scene.add(crownMesh);

  // Соседние кварталы
  // [x, высота, ширина, глубина, цвет, seed, z]: низкие кирпичные дома по бокам, дальние башни в дымке
  const blocks = [
    [-46, 12, 26, 16, '#8c5d48', 31, 6],
    [-76, 15.5, 30, 18, '#7a5243', 32, 2],
    [-104, 10, 24, 16, '#93664f', 37, 8],
    [48, 11, 28, 16, '#885a46', 33, 6],
    [80, 14.5, 30, 18, '#96705b', 34, 1],
    [108, 10, 24, 16, '#8c5d48', 38, 8],
    [-70, 44, 22, 20, '#8a93a0', 35, -150],
    [76, 36, 24, 20, '#8f97a2', 36, -160],
  ];
  blocks.forEach(([x, h, w, d, base, seed, z]) => {
    const t = blockTexture(Math.round(w / 3.2), Math.round(h / 3.2), seed, base);
    const m = new THREE.MeshStandardMaterial({ map: t.map, emissiveMap: t.em, emissive: 0xffffff, emissiveIntensity: 0.55, roughness: 0.85 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    b.position.set(x, h / 2, z);
    b.castShadow = true;
    b.receiveShadow = true;
    scene.add(b);
  });

  const tower = createTower();
  scene.add(tower.group);

  const crane = createCrane({ mastHeight: 80, jib: 44, counter: 14, color: 0xd1782a });
  scene.add(crane.group);
  crane.group.rotation.y = -0.5;

  let aspect = 1;
  const camA = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const camB = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const camC = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const top = TOWER.podium + TOWER.floors * TOWER.fh;
  const zoomFloor = 9;

  function layout({ width, height }) {
    aspect = width / height;
    camera.aspect = aspect;
    camera.fov = aspect < 0.8 ? 42 : 32;
    const tanH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    // На узком экране дистанцию считаем по ширине кадра, чтобы башня с соседями помещалась
    const dB = aspect < 0.8 ? Math.max(70, 46 / (2 * tanH * aspect)) : 98;
    const dA = aspect < 0.8 ? dB * 0.85 : 82;
    camA.pos.set(-2, 3.2, dA);
    camA.look.set(0, aspect < 0.8 ? 24 : 19, 0);
    camB.pos.set(5, 2.2, dB);
    camB.look.set(0, top * (aspect < 0.8 ? 0.62 : 0.52) + 1, 0);
    const fy = TOWER.podium + zoomFloor * TOWER.fh + 1.6;
    camC.pos.set(2.5, fy, TOWER.d / 2 + 1.0);
    camC.look.set(2.5, fy - 0.2, -10);
    camera.updateProjectionMatrix();
  }

  const pos = new THREE.Vector3();
  const look = new THREE.Vector3();

  function update(p) {
    const b = range(p, P.build);
    const zoom = easeInOut(range(p, P.zoom));
    const lights = smooth(range(p, [P.build[0] + 1.8, P.build[1] + 0.2]));
    tower.setBuild(b, lights);

    // Кран растёт вместе с башней и уходит после завершения каркаса
    const craneTop = Math.max(26, tower.topAt(b) + 10);
    crane.group.position.set(-19, craneTop, -4);
    const gone = smooth(range(p, [P.build[1] - 0.6, P.build[1]]));
    crane.setOpacity(1 - gone);
    fence.visible = b < 0.97;
    crane.setHoist(18 + Math.sin(p * 3) * 4, -8 - Math.sin(p * 2) * 2);

    const camT = easeInOut(range(p, [P.sceneCity, P.build[1]]));
    pos.lerpVectors(camA.pos, camB.pos, camT);
    look.lerpVectors(camA.look, camB.look, camT);
    if (zoom > 0) {
      pos.lerp(camC.pos, zoom);
      look.lerp(camC.look, zoom);
    }
    camera.position.copy(pos);
    camera.lookAt(look);
  }

  // Вид на площадку для проёма торцевых дверей контейнера (рендер в текстуру).
  // У города небо нарисовано CSS, поэтому на этот проход подставляем градиентный фон.
  const portalSky = canvasTexture(4, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#2d4462');
    g.addColorStop(0.45, '#6d88aa');
    g.addColorStop(0.8, '#b3bfcb');
    g.addColorStop(1, '#d9cdbd');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
  function portal(r, target, p) {
    const prevAspect = camera.aspect;
    update(p);
    camera.aspect = target.width / target.height;
    camera.updateProjectionMatrix();
    scene.background = portalSky;
    r.setRenderTarget(target);
    r.render(scene, camera);
    r.setRenderTarget(null);
    scene.background = null;
    camera.aspect = prevAspect;
    camera.updateProjectionMatrix();
  }

  // Портретный снимок 3:4 готовой башни для секции «Бетон» и текстуры цифр.
  // Делается один раз под прелоадером: буфер временно меняет размер, затем restore() возвращает раскладку.
  function snapshot(r, restore) {
    if (!r) return null;
    const W = 720;
    const H = 960;
    tower.setBuild(1, 1);
    crane.setOpacity(0);
    const prev = { aspect: camera.aspect, fov: camera.fov, ratio: r.getPixelRatio() };
    r.setPixelRatio(1);
    r.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = 32;
    camera.position.set(0, 4, 118);
    camera.lookAt(0, top * 0.5, 0);
    camera.updateProjectionMatrix();
    r.setClearColor(0xb7c3d0, 1);
    r.render(scene, camera);
    const url = r.domElement.toDataURL('image/jpeg', 0.86);
    r.setClearColor(0x000000, 0);
    r.setPixelRatio(prev.ratio);
    camera.aspect = prev.aspect;
    camera.fov = prev.fov;
    camera.updateProjectionMatrix();
    restore && restore();
    return url;
  }

  return { scene, camera, layout, update, snapshot, portal, tower };
}
