import * as THREE from 'three';
import { createTruck, TRUCK } from './truck.js';
import { createCrane } from './crane.js';
import { createRoadside } from './roadside.js';
import { P, range } from '../phases.js';
import { lerp, easeInOut, easeOut, smooth } from './util.js';

const FOV = 24;
const HANG = 15; // высота подвеса контейнера над землёй в hero
const PAPER = new THREE.Color(0xe8e7e3); // фон сцены, совпадает с CSS
const DARK = new THREE.Color(0x1d2129); // фон после влёта в контейнер

// Сцена истории: кран держит контейнер вместо буквы «І», контейнер садится и становится тягачом,
// грузовик едет над тёмной панелью, разворачивается, открывает двери, камера влетает внутрь.
export function createStoryScene(env) {
  const scene = new THREE.Scene();
  scene.environment = env;
  scene.environmentIntensity = 0.85;

  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 600);

  const hemi = new THREE.HemisphereLight(0xffffff, 0xcfcac0, 0.9);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(-14, 26, 20);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -14;
  key.shadow.camera.right = 14;
  key.shadow.camera.top = 14;
  key.shadow.camera.bottom = -14;
  key.shadow.camera.far = 90;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.03;
  scene.add(key, key.target);
  const fill = new THREE.DirectionalLight(0xdfe6ff, 0.7);
  fill.position.set(18, 8, -6);
  scene.add(fill);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: 0.16 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = 0.012; // над асфальтом: тень ложится на дорогу мягким пятном
  ground.receiveShadow = true;
  scene.add(ground);

  const truck = createTruck(1);
  scene.add(truck.root);

  // Трасса проявляется под грузовиком, когда тёмная панель уходит и начинается облёт
  const roadside = createRoadside();
  scene.add(roadside.group);
  scene.fog = roadside.fog;

  // Свет внутри контейнера, включается при влёте
  const inner = new THREE.PointLight(0xdfe7ff, 0, 14, 1.4);
  truck.root.add(inner);
  inner.position.set(0, TRUCK.deck + TRUCK.H - 0.4, TRUCK.rearZ - 3);

  // Тёплый свет из проёма дальних дверей, когда они открываются
  const portalLight = new THREE.PointLight(0xfff1dc, 0, 10, 1.6);
  truck.root.add(portalLight);
  portalLight.position.set(0, TRUCK.deck + TRUCK.H / 2, TRUCK.rearZ - TRUCK.L + 0.8);

  // Яркий проём за торцевыми дверями
  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(TRUCK.W - 0.3, TRUCK.H - 0.4),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  glow.position.set(0, TRUCK.deck + TRUCK.H / 2, TRUCK.rearZ - TRUCK.L + 0.12);
  truck.root.add(glow);

  const crane = createCrane({ mastHeight: 70, jib: 62, counter: 16, color: 0xc06a1f });
  scene.add(crane.group);

  // Стропы от крюка к угловым фитингам контейнера
  const slingMat = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: 0.6, metalness: 0.3, transparent: true });
  const slingGeo = new THREE.CylinderGeometry(0.03, 0.03, 1, 6);
  const slings = Array.from({ length: 4 }, () => {
    const m = new THREE.Mesh(slingGeo, slingMat);
    scene.add(m);
    return m;
  });
  const { W, H, L, deck, rearZ } = TRUCK;
  const corners = [
    new THREE.Vector3(W / 2 - 0.12, deck + H, rearZ - 0.12),
    new THREE.Vector3(-W / 2 + 0.12, deck + H, rearZ - 0.12),
    new THREE.Vector3(W / 2 - 0.12, deck + H, rearZ - L + 0.12),
    new THREE.Vector3(-W / 2 + 0.12, deck + H, rearZ - L + 0.12),
  ];

  const K = {
    hero: { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: FOV },
    side: { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: FOV },
    rear: { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: FOV },
    inside: { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 62 },
  };
  const tanH = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  let aspect = 1;
  let portalPush = 0;
  const craneBase = new THREE.Vector3();
  const _v = new THREE.Vector3();
  const _w = new THREE.Vector3();
  const _q = new THREE.Quaternion();
  const _up = new THREE.Vector3(0, 1, 0);

  function layout({ width, height, slot, panelFrac }) {
    aspect = width / height;
    camera.aspect = aspect;

    // Hero: задний торец контейнера стоит ровно в «прорези» вместо буквы І
    const slotH = Math.max(40, slot.height);
    const dist = (H * height) / (slotH * 2 * tanH);
    const sx = ((slot.x + slot.width / 2) / width) * 2 - 1;
    const sy = 1 - ((slot.y + slot.height / 2) / height) * 2;
    const face = new THREE.Vector3(0, HANG + deck + H / 2, rearZ);
    K.hero.pos.set(face.x - sx * dist * tanH * aspect, face.y - sy * dist * tanH, face.z + dist);
    K.hero.look.copy(K.hero.pos).add(new THREE.Vector3(0, 0, -1));

    // Вид сбоку: колёса стоят на верхней кромке тёмной панели
    const frac = THREE.MathUtils.clamp(0.3 / Math.max(0.6, aspect / 1.6), 0.28, 0.78);
    const D = 10.6 / (frac * 2 * tanH * aspect);
    const ndcGround = 2 * panelFrac - 1;
    const h = -ndcGround * D * tanH;
    K.side.pos.set(0, h, D);
    K.side.look.set(0, h, 0);

    // Сзади крупно и внутри контейнера
    const d2 = H / (0.46 * 2 * tanH);
    K.rear.pos.set(0, deck + H / 2 + 0.25, rearZ + d2);
    K.rear.look.set(0, deck + H / 2, rearZ - 2);
    K.inside.pos.set(0, deck + H / 2, rearZ - L + 3.4);
    K.inside.look.set(0, deck + H / 2, rearZ - L - 8);
    const tanIn = Math.tan(THREE.MathUtils.degToRad(K.inside.fov / 2));
    const dFill = Math.max((H - 0.4) / (2 * tanIn * 0.8), (W - 0.3) / (2 * tanIn * aspect * 0.86));
    portalPush = Math.max(0, K.inside.pos.z - (rearZ - L + 0.12) - dFill);

    // Кран стоит в глубине слева, стрела идёт по диагонали к подвесу над контейнером
    const craneZ = rearZ - L / 2 - 30;
    const depth = K.hero.pos.z - craneZ;
    const cx = K.hero.pos.x + (aspect < 0.8 ? -0.82 : -0.7) * depth * tanH * aspect;
    const cy = K.hero.pos.y + 0.8 * depth * tanH;
    craneBase.set(cx, cy, craneZ);
    crane.group.scale.setScalar(1);
    camera.updateProjectionMatrix();
  }

  function setSling(m, a, b) {
    _v.copy(b).sub(a);
    const len = _v.length();
    m.scale.set(1, len, 1);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    _q.setFromUnitVectors(_up, _v.normalize());
    m.quaternion.copy(_q);
  }

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();

  // pointer: сглаженное положение курсора в [-1, 1]; в hero контейнер поворачивается вслед за ним
  function update(p, time = 0, pointer = null) {
    const descend = easeInOut(range(p, P.descend));
    const assemble = range(p, P.assemble);
    const release = easeInOut(range(p, P.release));
    const craneOut = range(p, P.craneOut);
    const toSide = easeInOut(range(p, P.toSide));
    const toRear = easeInOut(range(p, P.toRear));
    const doors = range(p, P.doors);
    const dive = range(p, P.dive);
    const far = range(p, P.farDoors);
    const track = range(p, P.track);

    // Положение грузовика
    const y = lerp(HANG, 0, descend);
    // Покачивание на стропах: после появления сайта сильнее, через ~5 с успокаивается до лёгкого
    // дыхания ветра (около трети амплитуды) и затухает к посадке. При reduced motion time = 0, движения нет.
    const calm = time > 0 ? 0.35 + 0.65 * Math.max(0, 1 - Math.max(0, time - 3) / 5) : 0;
    const hang = (1 - descend) * calm;
    const gust = 1 + 0.35 * Math.sin(time * 0.23);
    const sway = hang * gust * (Math.sin(time * 1.1) * 0.018 + Math.sin(time * 2.3 + 0.4) * 0.004) + (descend > 0 && descend < 1 ? Math.sin(descend * Math.PI) * 0.03 : 0);
    const twist = hang * gust * Math.sin(time * 0.7 + 1) * 0.035;
    // Отклик на курсор: небольшой поворот и наклон, гаснет к посадке, чтобы не мешать прорези в hero
    const look = 1 - descend;
    const px = pointer ? pointer.x * look : 0;
    const py = pointer ? pointer.y * look : 0;
    const bump = track > 0 && track < 1 ? Math.sin(track * 260) * 0.012 + Math.sin(track * 97) * 0.008 : 0;
    truck.root.position.set(0, y + bump, 0);
    truck.root.rotation.set(py * 0.025, -Math.PI / 2 * toSide + (Math.PI / 2) * toRear + twist + px * 0.055, sway - px * 0.008);
    truck.setAssemble(assemble);
    truck.setSpin(-(track * 46 + toSide * 3 - toRear * 2));
    truck.setDoors(doors);
    truck.setFarDoors(far);
    inner.intensity = smooth(range(p, [10.8, 11.6])) * 5;
    glow.visible = far > 0.01;
    portalLight.intensity = smooth(far) * 7;

    // Кран и подвес
    const craneFade = 1 - smooth(craneOut);
    crane.setOpacity(craneFade);
    crane.group.position.set(craneBase.x - smooth(craneOut) * 30, craneBase.y, craneBase.z);
    const hookWorldY = y + deck + H + 3.4 + release * 26;
    const dx = 0 - crane.group.position.x;
    const dz = rearZ - L / 2 - craneBase.z;
    crane.group.rotation.y = Math.atan2(-dz, dx);
    crane.setHoist(Math.hypot(dx, dz), hookWorldY - craneBase.y);
    const slingVis = 1 - smooth(range(p, [P.release[0], P.release[0] + 0.35]));
    slingMat.opacity = slingVis;
    const hookPt = _w.set(0, hookWorldY - 1.18, rearZ - L / 2);
    slings.forEach((m, i) => {
      m.visible = slingVis > 0.01;
      if (!m.visible) return;
      const c = truck.root.localToWorld(_v.copy(corners[i]));
      setSling(m, hookPt, c.clone());
    });

    // Камера: hero → вид сбоку → сзади → внутрь
    const a = descend;
    camPos.lerpVectors(K.hero.pos, K.side.pos, a);
    camLook.lerpVectors(K.hero.look, K.side.look, a);
    let fov = FOV;
    if (toRear > 0) {
      camPos.lerp(K.rear.pos, toRear);
      camLook.lerp(K.rear.look, toRear);
    }
    if (dive > 0) {
      const d = easeInOut(dive);
      camPos.lerp(K.inside.pos, d);
      camLook.lerp(K.inside.look, d);
      fov = lerp(FOV, K.inside.fov, easeOut(dive));
      // После раскрытия дверей камера проходит в проём под белую вспышку
      // После раскрытия дверей камера подъезжает к проёму и останавливается, когда он занимает ~80 % кадра:
      // в этот момент сцена меняется на фото площадки без скачка масштаба
      camPos.z -= easeInOut(range(p, [P.dive[1], P.sceneCity])) * portalPush;
    }
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    if (camera.fov !== fov) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }

    // Трасса поворачивается вместе с грузовиком (без покачивания и отклика на курсор)
    const envFade = smooth(range(p, [P.panelOut[0] - 0.1, P.toRear[0] + 0.8]));
    roadside.group.position.set(truck.root.position.x, 0, truck.root.position.z);
    roadside.group.rotation.y = -Math.PI / 2 * toSide + (Math.PI / 2) * toRear;
    // Дома за грузовиком встают на смену 2D-горизонту, дома со стороны камеры — во второй половине облёта,
    // когда камера уже за машиной и не упирается в них
    roadside.update(
      envFade,
      smooth(range(p, [P.panelOut[0], P.toRear[0] + 0.9])),
      smooth(range(p, [P.toRear[0] + 0.5, P.doors[0] + 0.2]))
    );
    roadside.fog.color.lerpColors(PAPER, DARK, smooth(range(p, [P.dive[0] + 0.5, P.dive[0] + 1.1])));

    // Тень следует за грузовиком; в hero солнце медленно смещается, блик ходит по гофре дверей
    const drift = (1 - descend) * Math.sin(time * 0.17) * 6;
    // На трассе солнце ближе к зениту: тень лежит под машиной, а не длинной шторой сбоку
    const noon = envFade;
    key.target.position.copy(truck.root.position);
    key.position.set(truck.root.position.x - 14 + drift + noon * 9, truck.root.position.y + 26 + noon * 8, 20 - noon * 12);
    ground.material.opacity = 0.16 * smooth(range(p, [1.6, 2.4]));
  }

  // Прямоугольник проёма на экране (css px) при текущем положении камеры
  const _corners = [
    [-0.5, -0.5],
    [0.5, -0.5],
    [0.5, 0.5],
    [-0.5, 0.5],
  ];
  function portalRect(width, height) {
    glow.updateWorldMatrix(true, false);
    camera.updateMatrixWorld();
    const pw = glow.geometry.parameters.width;
    const ph = glow.geometry.parameters.height;
    let x0 = Infinity;
    let y0 = Infinity;
    let x1 = -Infinity;
    let y1 = -Infinity;
    _corners.forEach(([u, v]) => {
      _v.set(u * pw, v * ph, 0).applyMatrix4(glow.matrixWorld).project(camera);
      const sx = ((_v.x + 1) / 2) * width;
      const sy = ((1 - _v.y) / 2) * height;
      x0 = Math.min(x0, sx);
      x1 = Math.max(x1, sx);
      y0 = Math.min(y0, sy);
      y1 = Math.max(y1, sy);
    });
    return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
  }

  // Текстура с видом на площадку в проёме дальних дверей
  function setPortal(tex) {
    if (glow.material.map !== tex) {
      glow.material.map = tex;
      glow.material.needsUpdate = true;
    }
  }

  return { scene, camera, update, layout, setPortal, portalRect, truck, crane };
}
