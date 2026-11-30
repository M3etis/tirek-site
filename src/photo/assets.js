// Фотокадры сцен. Вариант выбирается один раз по ширине экрана: на телефоне портретный кроп,
// на остальных экранах полный кадр в исходном разрешении (до 5504 px).
const BASE = `${import.meta.env.BASE_URL}photo/`;
const MOBILE = window.innerWidth < 700;

const src = (name, ext = 'webp') => `${BASE}${name}-${MOBILE ? 'mobile' : 'desktop'}.${ext}`;

// Геометрия кадра задаётся в долях полного кадра. Мобильный файл может быть вырезан из него
// по горизонтали (crop: [левый край, правый край]) и надставлен небом сверху (padTop, в долях высоты),
// тогда координаты пересчитываются.
function frame(name, { crop = [0, 1], padTop = 0, ...geo } = {}) {
  const [c0, c1] = MOBILE ? crop : [0, 1];
  const pad = MOBILE ? padTop : 0;
  const fx = (x) => (x - c0) / (c1 - c0);
  const fy = (y) => (y + pad) / (1 + pad);
  const out = { src: src(name), focus: fx(geo.focus ?? 0.5) };
  if (geo.tower) {
    const t = geo.tower;
    out.tower = {
      x0: fx(t.x0),
      x1: fx(t.x1),
      top: fy(t.top),
      base: fy(t.base),
      slab: fy(t.slab),
      pitch: t.pitch / (1 + pad),
      cols: t.cols.map(fx),
      fill: { left: t.fill.left.map(fx), right: t.fill.right.map(fx), band: fy(t.fill.band), floor: fy(t.fill.floor ?? 1), tile: !!t.fill.tile },
      reflect: { top: fy(t.reflect.top), scale: t.reflect.scale },
      water: fy(t.water),
    };
  }
  if (geo.win) {
    const g = geo.win;
    out.win = { x: fx(g.x), y: fy(g.y), x0: fx(g.x0), x1: fx(g.x1), y0: fy(g.y0), y1: fy(g.y1) };
  }
  return out;
}

export const PHOTOS = {
  // Готовая башня. tower: габарит над передним планом (base — верх стилобата, он стоит с самого начала),
  // slab и pitch — нижняя видимая плита и шаг этажей по рядам окон, cols — оси колонн каркаса
  // (по бронзовым ламелям и углам); win: окно, в которое камера влетает перед интерьером.
  tower: frame('tower', {
    crop: [300 / 1376, 1076 / 1376],
    padTop: 240 / 768,
    tower: {
      x0: 576 / 1376,
      x1: 800 / 1376,
      top: 88 / 768,
      base: 558 / 768,
      slab: 556 / 768,
      pitch: 27.93 / 768,
      cols: [585, 597, 650, 688, 726, 780, 792].map((x) => x / 1376),
      // Чем заполнить место башни на пустом участке: между band и floor — ряд деревьев слева от башни
      // (без края соседнего дома и скульптуры), отражённый повтором; выше band небо и дальняя застройка,
      // ниже floor кровля стилобата — построчной интерполяцией краёв.
      fill: { left: [526 / 1376, 574 / 1376], right: [818 / 1376, 868 / 1376], band: 503 / 768, floor: 545 / 768, tile: true },
      // Отражение в Ишиме: в этом кадре отражённый ствол ниже края кадра
      reflect: { top: 1, scale: 0.86 },
      // Вода для ряби: от уреза до низа кадра
      water: 688 / 768,
    },
    // окно 9 этажа: центр и стекло от плиты до плиты (с ограждением балкона)
    win: { x: 760.5 / 1376, y: 327 / 768, x0: 742 / 1376, x1: 779 / 1376, y0: 316 / 768, y1: 338 / 768 },
    focus: 688 / 1376,
  }),
  interior: [1, 2, 3, 4].map((i) => frame(`interior-${i}`)),
  // Мобильные кадры интерьера вырезаны из полного по горизонтали: точки на снимке пересчитываются
  interiorCrop: MOBILE ? [1472 / 5504, 4032 / 5504] : [0, 1],
  // Карты порядка сборки между соседними стадиями интерьера (0 — меняется первым, 1 — последним).
  // Стадии сняты одной камерой, поэтому переход идёт по месту: стены, пол, мебель.
  reveals: ['12', '23', '34'].map((k) => src(`reveal-${k}`, 'png')),
  // Облака на чёрном для наложения экраном: плывут за башней
  clouds: `${BASE}clouds.webp`,
};

const cache = new Map();

// Загружает и декодирует кадр; повторный вызов возвращает тот же промис.
export function loadPhoto(url) {
  if (!cache.has(url)) {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    // Кадр отдаётся после decode(): он декодируется вне основного потока, иначе первый drawImage
    // декодирует 4К-кадр синхронно (сотни миллисекунд). В фоновой вкладке decode() может не вернуться:
    // тогда через 3 с после load страхуемся самой картинкой.
    cache.set(
      url,
      new Promise((resolve, reject) => {
        let done = false;
        const ok = () => !done && ((done = true), resolve(img));
        img.addEventListener('load', () => setTimeout(ok, 3000), { once: true });
        img.addEventListener('error', () => !done && ((done = true), reject(new Error(`Не загрузился кадр ${url}`))), { once: true });
        img.decode().then(ok, () => {});
      })
    );
  }
  return cache.get(url);
}

// Рисует изображение по принципу object-fit: cover с точкой фокуса по горизонтали и масштабом
// вокруг точки (ox, oy) в долях кадра: эта точка остаётся на месте при любом zoom.
export function drawCover(ctx, img, w, h, { focus = 0.5, zoom = 1, ox = 0.5, oy = 0.5 } = {}) {
  const iw = img.naturalWidth || img.width;
  const ih = img.naturalHeight || img.height;
  const base = Math.max(w / iw, h / ih);
  const bx = Math.min(0, Math.max(w - iw * base, w / 2 - iw * base * focus));
  const by = (h - ih * base) / 2;
  const s = base * zoom;
  const x = bx + iw * (base - s) * ox;
  const y = by + ih * (base - s) * oy;
  ctx.drawImage(img, x, y, iw * s, ih * s);
  return { x, y, s };
}
