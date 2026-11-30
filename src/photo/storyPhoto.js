import { P, range } from '../phases.js';
import { PHOTOS, loadPhoto, drawCover } from './assets.js';
import * as C from '../content.js';
import { clamp01, easeInOut, easeOut, lerp } from '../three/util.js';

// Отдать поток браузеру между порциями тяжёлой работы (длинная задача блокирует ввод и отрисовку)
const pause = () => new Promise((r) => setTimeout(r, 0));

const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// Пустая площадка: в габарите башни небо восстанавливается построчной интерполяцией между
// пикселями слева и справа, а ниже линии застройки ставятся зеркальные полосы соседних кварталов.
// Считается порциями строк в фоне: кадр нужен только к смене сцены на 12.7 экрана.
async function makePlate(img, box) {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const pad = Math.round(w * 0.012);
  const x0 = Math.max(1, Math.floor(box.x0 * w) - pad);
  const x1 = Math.min(w - 2, Math.ceil(box.x1 * w) + pad);
  const y1 = Math.round(box.base * h);
  // читается только полоса с башней и источниками заполнения, а не весь кадр
  const gx0 = Math.max(0, Math.min(x0, Math.floor(box.fill.left[0] * w)) - 8);
  const gx1 = Math.min(w - 1, Math.max(x1, Math.ceil(box.fill.right[1] * w)) + 8);
  const gw = gx1 - gx0 + 1;
  const ry = Math.round(box.reflect.top * h);
  // Результат — заплатка на эту полосу, а не копия всего кадра: она ложится поверх башни без шва
  // (края полосы — исходные пиксели), снизу запас в несколько исходных строк
  const ph = ry < h ? h : Math.min(h, y1 + 4);
  const c = document.createElement('canvas');
  c.width = gw;
  c.height = ph;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(img, gx0, 0, gw, ph, 0, 0, gw, ph);
  const data = ctx.getImageData(0, 0, gw, y1);
  const d = data.data;
  const orig = new Uint8ClampedArray(d);
  const px = (x, y, ch) => orig[(y * gw + Math.max(0, Math.min(gw - 1, Math.round(x) - gx0))) * 4 + ch];
  const avg = (x, y, ch) => {
    let s = 0;
    for (let k = -2; k <= 2; k++) s += px(x + k, y, ch);
    return s / 5;
  };
  // зеркальные источники: левая половина берёт полосу слева от башни, правая — справа
  const [l0, l1] = box.fill.left.map((v) => v * w);
  const [r0, r1] = box.fill.right.map((v) => v * w);
  const xm = x0 + ((x1 - x0) * (l1 - l0)) / (l1 - l0 + (r1 - r0));
  const band = box.fill.band * h;
  const floor = box.fill.floor * h;
  const feather = h * 0.01;
  const seam = w * 0.008;
  const srcL = (x) => l1 - ((x - x0) / (xm - x0)) * (l1 - l0);
  const srcR = (x) => r0 + ((x1 - x) / (x1 - xm)) * (r1 - r0);
  // Тон источников у стыка, сглаженный по вертикали: по нему половинки сводятся к общему цвету
  const tone = (x, y, ch) => {
    let sum = 0;
    let n = 0;
    for (let k = Math.max(0, y - 8); k <= Math.min(y1 - 1, y + 8); k++) {
      sum += avg(x, k, ch);
      n++;
    }
    return sum / n;
  };
  // Ряд деревьев: источник проходится туда и обратно, разворот в случайной точке — стык на развороте
  // зеркальный (без шва), а период разный, поэтому повтор не читается штампом
  const path = new Float32Array(x1 - x0 + 1);
  if (box.fill.tile) {
    const span = l1 - l0;
    let seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    let u = l1;
    let dir = -1;
    let turn = l1 - span * (0.4 + 0.6 * rnd());
    for (let i = 0; i < path.length; i++) {
      path[i] = u;
      u += dir;
      if ((dir < 0 && u <= turn) || (dir > 0 && u >= turn)) {
        dir = -dir;
        turn = Math.max(l0, Math.min(l1, u + dir * span * (0.35 + 0.65 * rnd())));
      }
    }
  }
  let t0 = performance.now();
  for (let y = 0; y < y1; y++) {
    if (performance.now() - t0 > 12) {
      await pause();
      t0 = performance.now();
    }
    const L = [0, 1, 2].map((ch) => avg(x0 - 3, y, ch));
    const R = [0, 1, 2].map((ch) => avg(x1 + 3, y, ch));
    const tL = [0, 1, 2].map((ch) => tone(l0 + 3, y, ch));
    const tR = [0, 1, 2].map((ch) => tone(r1 - 3, y, ch));
    const tb = clamp01((y - (band - feather)) / feather) * (1 - clamp01((y - floor) / (h * 0.006)));
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / (x1 - x0);
      // по краям заплатка плавно переходит в исходный кадр
      const edge = clamp01(Math.min(x - x0, x1 - x) / pad);
      const ts = clamp01((x - (xm - seam)) / (2 * seam));
      const i = (y * gw + (x - gx0)) * 4;
      for (let ch = 0; ch < 3; ch++) {
        const sky = L[ch] + (R[ch] - L[ch]) * t;
        let mir;
        if (box.fill.tile) {
          mir = px(path[x - x0], y, ch);
        } else {
          const mid = (tL[ch] + tR[ch]) / 2;
          const ml = px(srcL(Math.min(x, xm)), y, ch) + (mid - tL[ch]) * clamp01((x - x0) / (xm - x0));
          const mr = px(srcR(Math.max(x, xm)), y, ch) + (mid - tR[ch]) * clamp01((x1 - x) / (x1 - xm));
          mir = ml * (1 - ts) + mr * ts;
        }
        const fill = sky + (mir - sky) * tb;
        d[i + ch] = orig[i + ch] + (fill - orig[i + ch]) * edge;
      }
    }
  }
  ctx.putImageData(data, 0, 0);
  // Отражение башни в воде: рябь горизонтальная, поэтому достаточно построчной интерполяции воды слева и справа
  if (ry < h) {
    const wd = ctx.getImageData(0, ry, gw, h - ry);
    const q = wd.data;
    for (let y = 0; y < h - ry; y++) {
      const row = (x, ch) => {
        let s = 0;
        for (let k = -3; k <= 3; k++) s += q[(y * gw + Math.max(0, Math.min(gw - 1, x - gx0 + k))) * 4 + ch];
        return s / 7;
      };
      const L = [0, 1, 2].map((ch) => row(x0 - 4, ch));
      const R = [0, 1, 2].map((ch) => row(x1 + 4, ch));
      for (let x = x0; x <= x1; x++) {
        const t = (x - x0) / (x1 - x0);
        const edge = clamp01(Math.min(x - x0, x1 - x) / pad);
        const i = (y * gw + x - gx0) * 4;
        for (let ch = 0; ch < 3; ch++) q[i + ch] += (L[ch] + (R[ch] - L[ch]) * t - q[i + ch]) * edge;
      }
    }
    ctx.putImageData(wd, 0, ry);
  }
  return { canvas: c, x: gx0 };
}

// Монолитный каркас выше остекления: тёмные проёмы, колонны по осям ламелей, кромки плит.
// Солнце в кадре слева, поэтому левые грани светлее. Размеры заданы от шага этажа.
function drawFrame(c, { fx, fw, frameY, cladY, slab, pitch, cols }) {
  if (cladY - frameY < 0.5) return;
  const u = pitch / 32;
  const h = cladY - frameY;
  const g = c.createLinearGradient(0, frameY, 0, cladY);
  g.addColorStop(0, '#1d2026');
  g.addColorStop(1, '#2b2e33');
  c.fillStyle = g;
  c.fillRect(fx + 6 * u, frameY, fw - 12 * u, h);
  // ядро жёсткости просвечивает в глубине
  c.fillStyle = 'rgba(120, 116, 108, 0.35)';
  c.fillRect(fx + fw * 0.42, frameY, fw * 0.16, h);
  cols.forEach((cx) => {
    c.fillStyle = '#8f8a81';
    c.fillRect(cx - 3.2 * u, frameY, 6.4 * u, h);
    c.fillStyle = '#c4bdb1';
    c.fillRect(cx - 3.2 * u, frameY, 1.6 * u, h);
  });
  for (let yy = slab; yy >= frameY - 0.5; yy -= pitch) {
    if (yy > cladY + 0.5) continue;
    c.fillStyle = '#cfc8bb';
    c.fillRect(fx, yy - 3 * u, fw, 3.4 * u);
    c.fillStyle = 'rgba(40, 38, 35, 0.55)';
    c.fillRect(fx + 4 * u, yy + 0.4 * u, fw - 8 * u, 1.6 * u);
  }
}

// Самоподъёмная защитная опалубка: графитовые перфорированные щиты на верхних этажах,
// сквозь перфорацию просвечивает каркас, по верху идёт оранжевое ограждение.
function drawScreen(c, { fx, fw, frameY, pitch, alpha }) {
  if (alpha <= 0) return;
  const u = pitch / 32;
  const top = frameY - pitch * 0.8;
  const hgt = pitch * 1.45;
  const x = fx + 9 * u;
  const wd = fw - 18 * u;
  c.save();
  c.globalAlpha = alpha;
  const g = c.createLinearGradient(x, 0, x + wd, 0);
  g.addColorStop(0, 'rgba(92, 98, 104, 0.92)');
  g.addColorStop(0.55, 'rgba(62, 67, 73, 0.9)');
  g.addColorStop(1, 'rgba(40, 44, 49, 0.92)');
  c.fillStyle = g;
  c.fillRect(x, top, wd, hgt);
  // стыки щитов и горизонтальный ригель
  c.fillStyle = 'rgba(20, 22, 25, 0.55)';
  const panel = 18 * u;
  for (let px = x + panel; px < x + wd - 1; px += panel) c.fillRect(px, top, 0.9 * u, hgt);
  c.fillRect(x, top + hgt * 0.52, wd, 0.9 * u);
  // блик по верхней кромке и ограждение
  c.fillStyle = 'rgba(232, 226, 214, 0.55)';
  c.fillRect(x, top, wd, 0.9 * u);
  c.fillStyle = 'rgba(214, 120, 42, 0.9)';
  c.fillRect(x, top - 2.4 * u, wd, 1.1 * u);
  for (let px = x; px <= x + wd; px += 9 * u) c.fillRect(px, top - 2.4 * u, 0.7 * u, 2.4 * u);
  c.restore();
}

// Фото-сцены пин-истории: рост башни с наездом в окно и интерьер по стадиям.
export function createStoryPhoto(canvas, { reduced = false } = {}) {
  const ctx = canvas.getContext('2d');
  const T = PHOTOS.tower;
  const box = T.tower;
  let w = 1;
  let h = 1;
  let dpr = 1;
  let tower = null;
  let plate = null;
  const rooms = [];

  // Башня нужна сразу (проём контейнера и прелоадер), интерьер догружается позже
  let unlit = null;
  const ready = loadPhoto(T.src).then((img) => {
    tower = img;
  });
  // пустая площадка и вариант без света в окнах считаются в фоне, раскрытие страницы их не ждёт
  const built = ready.then(async () => {
    const p = await makePlate(tower, box);
    unlit = makeUnlit(tower);
    plate = p;
  });
  let clouds = null;
  ready.then(() => loadPhoto(PHOTOS.clouds).then((img) => (clouds = img))).catch(() => {});
  const reveals = [];
  let roomsReq = null;
  function preloadInterior() {
    if (!roomsReq)
      roomsReq = Promise.all([
        ...PHOTOS.interior.map((r, i) => loadPhoto(r.src).then((img) => (rooms[i] = img))),
        ...PHOTOS.reveals.map((u, i) => loadPhoto(u).then((img) => (reveals[i] = readMap(img)))),
      ]);
    return roomsReq;
  }

  // Маска перехода и блик на фронте сборки считаются в разрешении карты и растягиваются при отрисовке
  const mask = document.createElement('canvas');
  const glow = document.createElement('canvas');
  const comp = document.createElement('canvas');
  let maskKey = '';
  function readMap(img) {
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height).data;
    const v = new Uint8Array(c.width * c.height);
    for (let i = 0; i < v.length; i++) v[i] = d[i * 4];
    return { w: c.width, h: c.height, v };
  }
  function buildMask(map, t) {
    const key = `${map.w}:${t.toFixed(4)}:${reveals.indexOf(map)}`;
    if (key === maskKey) return;
    maskKey = key;
    for (const c of [mask, glow]) if (c.width !== map.w || c.height !== map.h) Object.assign(c, { width: map.w, height: map.h });
    const e = 0.06;
    const front = t * (1 + 2 * e) - e;
    const mctx = mask.getContext('2d');
    const gctx = glow.getContext('2d');
    const md = mctx.createImageData(map.w, map.h);
    const gd = gctx.createImageData(map.w, map.h);
    for (let i = 0; i < map.v.length; i++) {
      const a = smoothstep(-e, e, front - map.v[i] / 255);
      const j = i * 4;
      md.data[j] = md.data[j + 1] = md.data[j + 2] = 255;
      md.data[j + 3] = a * 255;
      gd.data[j] = 255;
      gd.data[j + 1] = 216;
      gd.data[j + 2] = 168;
      gd.data[j + 3] = 4 * a * (1 - a) * 255;
    }
    mctx.putImageData(md, 0, 0);
    gctx.putImageData(gd, 0, 0);
  }

  function layout() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    comp.width = canvas.width;
    comp.height = canvas.height;
  }

  function clear() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }

  // Рисует кадр стройки: каркас опережает остекление на пару этажей.
  // Готовая башня без света в квартирах: свет включается отдельным битом в конце стройки
  function makeUnlit(img) {
    const iw = img.naturalWidth;
    const ih = img.naturalHeight;
    const sx = Math.floor(box.x0 * iw);
    const sy = Math.floor(box.top * ih) - 4;
    const sw = Math.ceil((box.x1 - box.x0) * iw);
    const sh = Math.ceil(box.base * ih) - sy;
    const c = document.createElement('canvas');
    c.width = sw;
    c.height = sh;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const data = g.getImageData(0, 0, sw, sh);
    const d = data.data;
    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const gr = d[i + 1];
      const b = d[i + 2];
      const mx = Math.max(r, gr, b);
      const mn = Math.min(r, gr, b);
      const l = (mx + mn) / 510;
      const sat = mx ? (mx - mn) / mx : 0;
      // тёплый яркий свет из окон: оранжево-жёлтые светлые пиксели
      const warm = r > gr && gr > b && sat > 0.28 && l > 0.5;
      if (!warm) continue;
      const k = Math.min(1, (l - 0.5) / 0.2) * Math.min(1, (sat - 0.28) / 0.2);
      // вместо света — холодное стекло с отражением неба
      d[i] = r + (58 - r) * k;
      d[i + 1] = gr + (72 - gr) * k;
      d[i + 2] = b + (88 - b) * k;
    }
    g.putImageData(data, 0, 0);
    return { canvas: c, sx, sy };
  }

  // Башенный кран справа от башни: растёт с каркасом, стрела над фронтом работ, уходит в конце стройки
  function drawCrane(c, iw, ih, frameY, pitch, alpha) {
    if (alpha <= 0) return;
    const u = iw / 1376;
    const mx = box.x1 * iw + 22 * u;
    const mw = 7 * u;
    const top = frameY - pitch * 3.2;
    const base = box.base * ih + 30 * u;
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = '#c4732c';
    c.fillStyle = '#c4732c';
    c.lineWidth = 1.1 * u;
    // мачта: две стойки и раскосы
    c.beginPath();
    c.moveTo(mx, base);
    c.lineTo(mx, top);
    c.moveTo(mx + mw, base);
    c.lineTo(mx + mw, top);
    for (let y = base, k = 0; y > top + mw; y -= mw, k++) {
      c.moveTo(k % 2 ? mx : mx + mw, y);
      c.lineTo(k % 2 ? mx + mw : mx, y - mw);
    }
    // стрела влево над башней и противовесная консоль вправо
    const jL = mx - 170 * u;
    const jR = mx + mw + 52 * u;
    const jh = 5 * u;
    c.moveTo(jL, top);
    c.lineTo(jR, top);
    c.moveTo(jL, top + jh);
    c.lineTo(jR, top + jh);
    for (let x = jL, k = 0; x < jR - jh; x += jh, k++) {
      c.moveTo(x, k % 2 ? top : top + jh);
      c.lineTo(x + jh, k % 2 ? top + jh : top);
    }
    // оголовок и ванты
    c.moveTo(mx + mw / 2, top - 18 * u);
    c.lineTo(jL + 40 * u, top);
    c.moveTo(mx + mw / 2, top - 18 * u);
    c.lineTo(jR - 6 * u, top);
    c.stroke();
    c.fillRect(mx - 2 * u, top - 18 * u, mw + 4 * u, 18 * u);
    // противовес и кабина
    c.fillStyle = '#3a3d42';
    c.fillRect(jR - 16 * u, top + jh, 14 * u, 9 * u);
    c.fillRect(mx - 9 * u, top + jh, 9 * u, 8 * u);
    // каретка и трос с крюком над фронтом работ
    const tx = box.x0 * iw + (box.x1 - box.x0) * iw * 0.45;
    c.fillRect(tx - 4 * u, top + jh, 8 * u, 3 * u);
    c.strokeStyle = 'rgba(40, 42, 46, 0.85)';
    c.lineWidth = 0.7 * u;
    c.beginPath();
    c.moveTo(tx, top + jh + 3 * u);
    c.lineTo(tx, frameY - pitch * 1.1);
    c.stroke();
    c.fillRect(tx - 2.5 * u, frameY - pitch * 1.1, 5 * u, 5 * u);
    c.restore();
  }

  // sky(c, iw, ih) рисует живое небо в координатах кадра поверх фона и под башней;
  // lights 0..1 — свет в квартирах готовой башни
  function drawTower(c, cw, ch, b, opts, sky = null, lights = 1) {
    const iw = tower.naturalWidth;
    const ih = tower.naturalHeight;
    const tr = drawCover(c, tower, cw, ch, opts);
    const { x, y, s } = tr;
    // пустой участок: заплатка на полосу башни поверх кадра
    if (b < 1) c.drawImage(plate.canvas, x + plate.x * s, y, plate.canvas.width * s, plate.canvas.height * s);
    const fx = box.x0 * iw;
    const fw = (box.x1 - box.x0) * iw;
    c.save();
    c.transform(s, 0, 0, s, x, y);
    if (sky) {
      sky(c, iw, ih);
      // башня снова поверх неба
      if (b >= 1) c.drawImage(tower, unlit.sx, unlit.sy, unlit.canvas.width, unlit.canvas.height, unlit.sx, unlit.sy, unlit.canvas.width, unlit.canvas.height);
    }
    if (b >= 1) {
      // готовая башня: пока свет не включён, поверх лежит вариант без света в окнах
      if (lights < 1) {
        c.globalAlpha = 1 - lights;
        c.drawImage(unlit.canvas, unlit.sx, unlit.sy);
        c.globalAlpha = 1;
      }
      c.restore();
      return tr;
    }
    // Этажи считаются по рядам окон в кадре. Каркас идёт впереди, остекление отстаёт на 5 этажей:
    // верхние два — монолит с опалубкой, ниже три — тёмные проёмы без фасада
    const floors = Math.round((box.slab - box.top) / box.pitch);
    const lag = 5 / floors;
    const top = box.top * ih;
    const base = box.base * ih;
    const slab = box.slab * ih;
    const pitch = box.pitch * ih;
    const level = (L) => (L >= 1 ? top : Math.min(base, slab - pitch * L * floors));
    let frameY = slab;
    let cladY = base;
    if (b > 0) {
      const fl = clamp01(b * (1 + lag)) * floors;
      const fi = Math.floor(fl);
      frameY = level((fi + smoothstep(0.35, 1, fl - fi)) / floors);
      cladY = level(clamp01(b * (1 + lag) - lag));
      drawFrame(c, { fx, fw, frameY, cladY, slab, pitch, cols: box.cols.map((v) => v * iw) });
      // остекление без света в окнах
      if (base - cladY > 0.5) c.drawImage(unlit.canvas, 0, cladY - unlit.sy, fw, base - cladY, fx, cladY, fw, base - cladY);
      const rTop = box.reflect.top * ih;
      const rh = Math.min(ih - rTop, (base - cladY) * box.reflect.scale);
      if (rh > 0.5) c.drawImage(tower, fx, rTop, fw, rh, fx, rTop, fw, rh);
      drawScreen(c, { fx, fw, frameY, pitch, alpha: 1 - smoothstep(0.9, 1, b) });
    }
    drawCrane(c, iw, ih, frameY, pitch, 1 - smoothstep(0.93, 1, b));
    c.restore();
    return tr;
  }

  // Живое небо: облака медленно плывут за башней, над набережной летают птицы
  const BIRDS = Array.from({ length: 7 }, (_, i) => ({
    x0: (i * 0.173 + 0.05) % 1,
    y: 0.14 + ((i * 0.37) % 1) * 0.2,
    v: 0.006 + ((i * 0.53) % 1) * 0.006,
    ph: i * 1.7,
    size: 0.006 + ((i * 0.29) % 1) * 0.004,
  }));
  function drawSky(t) {
    return (c, iw, ih) => {
      if (clouds) {
        // слой повторяется по горизонтали (края чёрные) и держится выше линии застройки
        const cw = iw * 0.68;
        const chh = (cw * clouds.naturalHeight) / clouds.naturalWidth;
        const off = ((t * iw * 0.0035) % cw + cw) % cw;
        c.globalCompositeOperation = 'screen';
        c.globalAlpha = 0.45;
        for (let dx = -off; dx < iw; dx += cw) c.drawImage(clouds, dx, -chh * 0.12, cw, chh);
        c.globalAlpha = 1;
        c.globalCompositeOperation = 'source-over';
      }
      // птицы: силуэты с машущими крыльями, пролетают слева направо
      c.strokeStyle = 'rgba(28, 30, 34, 0.75)';
      c.lineCap = 'round';
      BIRDS.forEach((bd) => {
        const px = (((bd.x0 + t * bd.v) % 1.2) - 0.1) * iw;
        const py = (bd.y + Math.sin(t * 0.4 + bd.ph) * 0.012) * ih;
        const sz = bd.size * iw;
        const flap = Math.sin(t * 7 + bd.ph * 3);
        c.lineWidth = Math.max(1, sz * 0.16);
        c.beginPath();
        c.moveTo(px - sz, py - flap * sz * 0.45);
        c.quadraticCurveTo(px - sz * 0.45, py - sz * 0.25 - flap * sz * 0.2, px, py);
        c.quadraticCurveTo(px + sz * 0.45, py - sz * 0.25 - flap * sz * 0.2, px + sz, py - flap * sz * 0.45);
        c.stroke();
      });
    };
  }

  // Рябь на Ишиме: полосы воды смещаются по синусоидам, ниже по кадру (ближе к зрителю) сильнее
  const water = document.createElement('canvas');
  function rippleWater(tr, ih, t) {
    const top = Math.max(0, Math.floor((tr.y + box.water * ih * tr.s) * dpr));
    const H = canvas.height - top;
    if (H <= 2) return;
    if (water.width !== canvas.width || water.height !== H) Object.assign(water, { width: canvas.width, height: H });
    const wc = water.getContext('2d');
    wc.clearRect(0, 0, water.width, H);
    wc.drawImage(canvas, 0, top, canvas.width, H, 0, 0, canvas.width, H);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const step = Math.max(2, Math.round(dpr * 1.5));
    const amp = 3 * dpr;
    for (let yy = 0; yy < H; yy += step) {
      const d = 0.35 + 0.65 * (yy / H);
      const dx = (Math.sin(yy * 0.09 / dpr + t * 1.7) * 0.7 + Math.sin(yy * 0.23 / dpr - t * 2.6) * 0.3) * amp * d;
      ctx.drawImage(water, 0, yy, canvas.width, step, dx, top + yy, canvas.width, step);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Кадр площадки в момент p. Сначала камера смотрит на участок у воды и поднимается вслед за башней,
  // в конце наезжает на окно 9 этажа (не больше ×3,5, пока фото резкое)
  function cityView(p) {
    const z = reduced ? 0 : easeInOut(range(p, P.zoom));
    const rise = easeInOut(range(p, [P.sceneCity, P.build[0] + (P.build[1] - P.build[0]) * 0.75]));
    const midY = (box.top + box.base) / 2;
    // на портретном экране сверху надставлено небо: кадр прижат к нижнему краю (вода внизу без зазора)
    // и сильнее наезжает, чтобы участок стоял около середины экрана, а в проёме контейнера было меньше неба
    const portrait = h > w;
    const z0 = portrait ? 1.85 : 1.14;
    const y0 = portrait ? 1 : 0.7;
    return {
      z,
      view: {
        focus: T.focus,
        zoom: lerp(z0, 1.0, rise) * (1 + z * z * 2.5),
        ox: lerp(0.5, T.win.x, z),
        oy: lerp(lerp(y0, midY, rise), T.win.y, z),
      },
    };
  }

  // Прямоугольник стекла, в которое влетает камера (доли кадра башни)
  const GLASS = { x0: T.win.x0, x1: T.win.x1, y0: T.win.y0, y1: T.win.y1 };

  // Влёт в окно: камера продолжает приближаться к стеклу 9 этажа, пока оно не закроет экран.
  // Стекло растёт вместе с фасадом (это окно этого дома), за ним квартира стоит на месте, как за настоящим стеклом.
  function windowZoom(view, open) {
    if (open <= 0 || reduced) return view;
    const iw = tower.naturalWidth;
    const ih = tower.naturalHeight;
    const base = Math.max(w / iw, h / ih);
    const bx = Math.min(0, Math.max(w - iw * base, w / 2 - iw * base * view.focus));
    const by = (h - ih * base) / 2;
    const gx = (GLASS.x0 + GLASS.x1) / 2;
    const gy = (GLASS.y0 + GLASS.y1) / 2;
    // где центр стекла сейчас и при каком масштабе стекло, стоящее по центру, закрывает экран
    const s0 = base * view.zoom;
    const X0 = bx + iw * (base * view.ox + s0 * (gx - view.ox));
    const Y0 = by + ih * (base * view.oy + s0 * (gy - view.oy));
    const sF = 1.04 * Math.max(w / (iw * (GLASS.x1 - GLASS.x0)), h / (ih * (GLASS.y1 - GLASS.y0)));
    // масштаб по экспоненте (на глаз равномерное приближение), центр стекла плавно в центр экрана
    const sc = s0 * Math.pow(Math.max(1, sF / s0), open);
    const X = lerp(X0, w / 2, open);
    const Y = lerp(Y0, h / 2, open);
    // опорная точка drawCover, при которой центр стекла с масштабом sc стоит в (X, Y)
    const k = Math.min(-1e-6, base - sc);
    return {
      ...view,
      ox: ((X - bx) / iw - sc * gx) / k,
      oy: ((Y - by) / ih - sc * gy) / k,
      zoom: sc / base,
    };
  }

  function drawWindowEntry(tr, ih, iw, open) {
    if (open <= 0 || !rooms[0]) return;
    const rx = tr.x + GLASS.x0 * iw * tr.s;
    const ry = tr.y + GLASS.y0 * ih * tr.s;
    const rw = (GLASS.x1 - GLASS.x0) * iw * tr.s;
    const rh = (GLASS.y1 - GLASS.y0) * ih * tr.s;
    ctx.save();
    if (reduced) {
      // без движения: квартира просто проявляется поверх фасада
      ctx.globalAlpha = open;
      drawCover(ctx, rooms[0], w, h, { focus: 0.5, zoom: 1.16, ox: 0.5, oy: 0.5 });
      ctx.restore();
      return;
    }
    ctx.beginPath();
    ctx.rect(rx, ry, rw, rh);
    ctx.clip();
    // стекло: в начале видно отражение неба, по мере приближения сквозь него всё яснее квартира
    ctx.globalAlpha = Math.min(1, open * 1.6);
    drawCover(ctx, rooms[0], w, h, { focus: 0.5, zoom: 1.16, ox: 0.5, oy: 0.5 });
    ctx.restore();
    // когда стекло заняло большую часть экрана, квартира проявляется и поверх размытой рамы вокруг
    const full = smoothstep(0.6, 0.93, open);
    if (full > 0) {
      ctx.save();
      ctx.globalAlpha = full;
      drawCover(ctx, rooms[0], w, h, { focus: 0.5, zoom: 1.16, ox: 0.5, oy: 0.5 });
      ctx.restore();
    }
  }

  // match: { from, to } — при растворении контейнера фото рисуется так, чтобы участок to (проём в момент смены)
  // совпал с from (проём сейчас); вокруг — тёмный фон
  function drawCity(p, t = 0, match = null) {
    if (!plate) return;
    const { view } = cityView(p);
    clear();
    const lights = smoothstep(P.build[1] - 0.12, P.build[1] + 0.3, p);
    if (match) {
      const k = match.from.width / match.to.width;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = '#1d2129';
      ctx.fillRect(0, 0, w, h);
      ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * (match.from.x - k * match.to.x), dpr * (match.from.y - k * match.to.y));
      drawTower(ctx, w, h, range(p, P.build), view, drawSky(t), lights);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      canvas.style.filter = '';
      return;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    // влёт растянут на вторую половину наезда (~17.05–17.65), без резкого колена в середине
    const open = smoothstep(0.4, 0.95, range(p, P.zoom));
    const tr = drawTower(ctx, w, h, range(p, P.build), windowZoom(view, open), drawSky(t), lights);
    if (open < 0.6) rippleWater(tr, tower.naturalHeight, t);
    drawWindowEntry(tr, tower.naturalHeight, tower.naturalWidth, open);
    canvas.style.filter = '';
  }

  // Отрезки fitout, на которых одна стадия собирается в следующую; между ними стадия стоит
  const SPANS = [
    [0.1, 0.34],
    [0.38, 0.62],
    [0.66, 0.92],
  ];

  // Последний вид интерьера: по нему точки на снимке переводятся в координаты экрана
  let roomTr = null;
  function interiorPoint(fx, fy) {
    if (!roomTr || !rooms[0]) return null;
    const [c0, c1] = PHOTOS.interiorCrop;
    const x = (fx - c0) / (c1 - c0);
    if (x < 0.02 || x > 0.98) return null;
    return { x: roomTr.x + x * rooms[0].naturalWidth * roomTr.s, y: roomTr.y + fy * rooms[0].naturalHeight * roomTr.s };
  }

  // Стадия, которую сейчас видно (для точек на снимке и линзы)
  function interiorStage(p) {
    const f = range(p, P.fitout);
    const k = SPANS.findIndex(([a, b]) => f >= a && f <= b);
    if (k >= 0) return easeInOut(range(f, SPANS[k])) > 0.5 ? k + 1 : k;
    return SPANS.filter(([a]) => f > a).length;
  }

  // pointer: { x, y } в [-1, 1] (сглаженный, для взгляда по сторонам) и { cx, cy, inside } в css px (для линзы)
  function drawInterior(p, pointer = null) {
    canvas.style.filter = '';
    // холст ещё без размера (страница открыта в скрытом окне): drawImage(comp) упал бы на canvas 0×0,
    // кадр нарисуется после ресайза, когда layout() выставит размеры
    if (!rooms[0] || !comp.width || !comp.height) return;
    const f = range(p, P.fitout);
    const enter = 1 - easeOut(range(p, [P.sceneInterior, P.fitout[0] + 0.4]));
    // Камера стоит в глубине комнаты: почти без увеличения, взгляд чуть следует за курсором
    const look = pointer ? pointer.x : 0;
    const view = { focus: 0.5 + look * 0.04, zoom: 1.0 + 0.025 * easeInOut(f) + enter * 0.16, ox: 0.5 + look * 0.02, oy: 0.5 };
    const k = SPANS.findIndex(([a, b]) => f >= a && f <= b);
    const base = k >= 0 ? k : SPANS.filter(([a]) => f > a).length;
    clear();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    roomTr = drawCover(ctx, rooms[base] || rooms[0], w, h, view);
    if (k >= 0 && rooms[k + 1] && reveals[k]) {
      // Следующая стадия проявляется по маске: стены, пол и мебель меняются по месту, без двойной экспозиции
      const t = easeInOut(range(f, SPANS[k]));
      buildMask(reveals[k], t);
      const c = comp.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, comp.width, comp.height);
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawCover(c, mask, w, h, view);
      c.globalCompositeOperation = 'source-in';
      drawCover(c, rooms[k + 1], w, h, view);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(comp, 0, 0);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.28;
      drawCover(ctx, glow, w, h, view);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
    if (pointer && pointer.inside && enter < 0.05) drawLens(interiorStage(p), view, pointer);
  }

  // Линза под курсором: показывает следующую стадию, а на сдаче — как квартира выглядела на черновой
  function drawLens(st, view, pointer) {
    const last = st >= rooms.length - 1;
    const target = rooms[last ? 0 : st + 1];
    if (!target) return;
    const r = Math.max(70, Math.min(w, h) * 0.15);
    const { cx, cy } = pointer;
    const c = comp.getContext('2d');
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalCompositeOperation = 'source-over';
    c.clearRect(0, 0, comp.width, comp.height);
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    const g = c.createRadialGradient(cx, cy, r * 0.82, cx, cy, r);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, r, 0, Math.PI * 2);
    c.fill();
    c.globalCompositeOperation = 'source-in';
    drawCover(c, target, w, h, view);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(comp, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.9, 0, Math.PI * 2);
    ctx.stroke();
    // подпись под линзой (над ней, если внизу не помещается); при демонстрации — подсказка
    const what = `${last ? C.fitout.lensPrev : C.fitout.lensNext}: ${C.fitout.stages[last ? 0 : st + 1].toLowerCase()}`;
    const text = pointer.hint ? C.fitout.lensHint : what;
    ctx.font = '500 12px "IBM Plex Mono", monospace';
    const tw = ctx.measureText(text).width;
    const px = Math.min(w - tw - 28, Math.max(8, cx - tw / 2 - 10));
    let py = cy + r * 0.9 + 10;
    if (py + 24 > h - 8) py = cy - r * 0.9 - 34;
    ctx.fillStyle = 'rgba(22, 24, 27, 0.82)';
    ctx.beginPath();
    ctx.roundRect(px, py, tw + 20, 24, 12);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, px + 10, py + 12);
  }

  // Вид в проёме торцевых дверей контейнера: та же площадка до начала стройки.
  // Вид в проёме торцевых дверей — ровно тот участок экрана, который проём займёт в момент смены сцены.
  // rect — проекция проёма на экран (css px) в этот момент; при смене картинка внутри проёма совпадает с фото.
  function portal(target, rect) {
    if (!plate) return;
    const full = document.createElement('canvas');
    const k = Math.min(2, 2400 / Math.max(w, h));
    full.width = Math.round(w * k);
    full.height = Math.round(h * k);
    const fc = full.getContext('2d');
    fc.setTransform(k, 0, 0, k, 0, 0);
    drawTower(fc, w, h, 0, cityView(P.sceneCity).view);
    target.width = 1024;
    target.height = Math.max(1, Math.round((1024 * rect.height) / rect.width));
    target.getContext('2d').drawImage(full, rect.x * k, rect.y * k, rect.width * k, rect.height * k, 0, 0, target.width, target.height);
  }

  return { ready, built, preloadInterior, layout, clear, drawCity, drawInterior, interiorPoint, interiorStage, portal };
}
