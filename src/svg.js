// SVG-графика, которая генерируется кодом: чертежи, силуэт Астаны, крюк, логотип.
// Повторяющиеся элементы (решётки крана, этажи) строятся циклами, а не рисуются руками.


import { seededRandom } from './lib/random.js';

const r = (n) => Math.round(n * 10) / 10;


/* ---------- Знак: казахская «І» в виде двутавра ---------- */
export function beamGlyph({ fill = 'currentColor', className = '' } = {}) {
  return `<svg class="${className}" viewBox="0 0 40 56" aria-hidden="true" focusable="false">
    <path fill="${fill}" d="M2 0h36v9H25.5c-2 0-3.5 1.5-3.5 3.5v31c0 2 1.5 3.5 3.5 3.5H38v9H2v-9h12.5c2 0 3.5-1.5 3.5-3.5v-31C18 10.5 16.5 9 14.5 9H2z"/>
  </svg>`;
}

export function logo({ className = 'logo', modifier = '', accent = 'var(--c-accent)' } = {}) {
  return `<span class="${className} ${modifier}" role="img" aria-label="ТІРЕК">
    <span aria-hidden="true">Т</span>${beamGlyph({ fill: accent, className: `${className}__beam` })}<span aria-hidden="true">РЕК</span>
  </span>`;
}

/* ---------- Крюк на тросе для прелоадера ---------- */
export function preloaderHook() {
  return `<svg class="preloader__hook-svg" viewBox="0 0 120 210" aria-hidden="true">
    <line x1="60" y1="0" x2="60" y2="118" stroke="currentColor" stroke-width="2.4"/>
    <rect x="50" y="110" width="20" height="16" rx="3" fill="currentColor"/>
    <path fill="currentColor" d="M55 126h10v18c14 4 22 14 22 28 0 17-12 29-27 29s-27-12-27-29h11c0 11 7 18 16 18s16-7 16-18c0-9-6-15-14-16v6l-7-4z"/>
    <path d="M60 196 L18 208 M60 196 L102 208" stroke="currentColor" stroke-width="2" fill="none"/>
  </svg>`;
}

/* ---------- Чертёж двутавра с размерными линиями ---------- */
export function beamBlueprint({ className = '', labels = true } = {}) {
  // Сечение 30Ш1: h=300, b=200, s=11, t=18 мм. Масштаб 1 мм = 1 px.
  const ox = 60;
  const oy = 40;
  const b = 200;
  const h = 300;
  const t = 18;
  const s = 11;
  const rr = 18;
  const wx1 = ox + b / 2 - s / 2;
  const wx2 = ox + b / 2 + s / 2;
  const d = [
    `M${ox} ${oy}h${b}v${t}H${wx2 + rr}`,
    `a${rr} ${rr} 0 0 0 -${rr} ${rr}`,
    `V${oy + h - t - rr}`,
    `a${rr} ${rr} 0 0 0 ${rr} ${rr}`,
    `H${ox + b}v${t}H${ox}v-${t}H${wx1 - rr}`,
    `a${rr} ${rr} 0 0 0 ${rr} -${rr}`,
    `V${oy + t + rr}`,
    `a${rr} ${rr} 0 0 0 -${rr} -${rr}`,
    `H${ox}z`,
  ].join('');
  const dim = 'stroke="currentColor" stroke-width="1" fill="none" opacity=".6"';
  const txt = (x, y, v, a = 'middle', rot = 0) =>
    labels
      ? `<text x="${x}" y="${y}" text-anchor="${a}" ${rot ? `transform="rotate(${rot} ${x} ${y})"` : ''}>${v}</text>`
      : '';
  return `<svg class="${className}" viewBox="0 0 340 400" aria-hidden="true">
    <defs>
      <marker id="arw" viewBox="0 0 8 8" refX="4" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M0 1 L8 4 L0 7" fill="none" stroke="currentColor" stroke-width="1"/>
      </marker>
    </defs>
    <g data-draw>
      <path d="${d}" pathLength="1" fill="none" stroke="var(--beam-stroke, currentColor)" stroke-width="2"/>
      <line x1="${ox + b / 2}" y1="${oy - 20}" x2="${ox + b / 2}" y2="${oy + h + 20}" pathLength="1" stroke="currentColor" stroke-dasharray=".02 .012" stroke-width=".8" opacity=".45"/>
      <line x1="${ox - 20}" y1="${oy + h / 2}" x2="${ox + b + 20}" y2="${oy + h / 2}" pathLength="1" stroke="currentColor" stroke-dasharray=".02 .012" stroke-width=".8" opacity=".45"/>
      <path d="M${ox} ${oy - 4}V${oy - 26}M${ox + b} ${oy - 4}V${oy - 26}" pathLength="1" ${dim}/>
      <line x1="${ox}" y1="${oy - 18}" x2="${ox + b}" y2="${oy - 18}" pathLength="1" ${dim} marker-start="url(#arw)" marker-end="url(#arw)"/>
      <path d="M${ox + b + 4} ${oy}H${ox + b + 34}M${ox + b + 4} ${oy + h}H${ox + b + 34}" pathLength="1" ${dim}/>
      <line x1="${ox + b + 26}" y1="${oy}" x2="${ox + b + 26}" y2="${oy + h}" pathLength="1" ${dim} marker-start="url(#arw)" marker-end="url(#arw)"/>
      <path d="M${wx1} ${oy + h / 2 + 40}H${wx1 - 30}M${wx2} ${oy + h / 2 + 40}H${wx2 + 30}" pathLength="1" ${dim} marker-end="url(#arw)"/>
    </g>
    <g class="blueprint__labels">
      ${txt(ox + b / 2, oy - 24, 'b = 200')}
      ${txt(ox + b + 40, oy + h / 2, 'h = 300', 'middle', 90)}
      ${txt(wx2 + 34, oy + h / 2 + 44, 's = 11', 'start')}
      ${txt(ox + b / 2, oy + h + 36, 't = 18 · r = 18')}
    </g>
  </svg>`;
}

/* ---------- Чертёж башенного крана ---------- */
export function craneBlueprint({ className = '' } = {}) {
  const lines = [];
  const L = (x1, y1, x2, y2, cls = 'crane__line') =>
    lines.push(`<line class="${cls}" x1="${r(x1)}" y1="${r(y1)}" x2="${r(x2)}" y2="${r(y2)}" pathLength="1"/>`);

  // Башня
  const mx = 210;
  const mw = 40;
  const top = 150;
  const bottom = 900;
  L(mx, top, mx, bottom);
  L(mx + mw, top, mx + mw, bottom);
  for (let y = bottom, i = 0; y > top; y -= mw, i++) {
    L(mx, y, mx + mw, y, 'crane__line crane__line--thin');
    if (i % 2) L(mx, y, mx + mw, y - mw, 'crane__line crane__line--thin');
    else L(mx + mw, y, mx, y - mw, 'crane__line crane__line--thin');
  }
  // Кабина и оголовок
  lines.push(`<rect class="crane__line" x="${mx - 30}" y="${top - 6}" width="34" height="30" pathLength="1"/>`);
  L(mx, top, mx + mw / 2, 40);
  L(mx + mw, top, mx + mw / 2, 40);
  L(mx + mw / 2, 40, mx + mw / 2, top, 'crane__line crane__line--thin');
  // Стрела: двухпоясная ферма
  const jy1 = 120;
  const jy2 = 150;
  const jx2 = 1120;
  L(mx + mw, jy1, jx2, jy1 + 6);
  L(mx + mw, jy2, jx2, jy2 - 6);
  L(jx2, jy1 + 6, jx2, jy2 - 6);
  const step = 34;
  for (let x = mx + mw, i = 0; x < jx2 - step; x += step, i++) {
    const k1 = (x - mx - mw) / (jx2 - mx - mw);
    const k2 = (x + step - mx - mw) / (jx2 - mx - mw);
    const a1 = jy1 + 6 * k1;
    const b1 = jy2 - 6 * k1;
    const a2 = jy1 + 6 * k2;
    const b2 = jy2 - 6 * k2;
    L(x, b1, x + step / 2, a1 + ((a2 - a1) / 2));
    L(x + step / 2, a1 + ((a2 - a1) / 2), x + step, b2);
  }
  // Противовесная консоль
  L(mx, jy1, 40, jy1 + 4);
  L(mx, jy2, 40, jy2 - 4);
  for (let x = mx; x > 50; x -= step) L(x, jy2, x - step / 2, jy1 + 2, 'crane__line crane__line--thin');
  lines.push(`<rect class="crane__line crane__line--fill" x="44" y="${jy2}" width="54" height="46" pathLength="1"/>`);
  lines.push(`<rect class="crane__line crane__line--fill" x="102" y="${jy2}" width="40" height="46" pathLength="1"/>`);
  // Ванты от оголовка
  L(mx + mw / 2, 40, 760, jy1 + 3, 'crane__tie');
  L(mx + mw / 2, 40, 470, jy1 + 1.5, 'crane__tie');
  L(mx + mw / 2, 40, 60, jy1 + 3, 'crane__tie');
  // Тележка и подвес
  const tx = 760;
  lines.push(`<rect class="crane__line" x="${tx - 16}" y="${jy2 - 2}" width="32" height="12" pathLength="1"/>`);
  L(tx - 4, jy2 + 10, tx - 4, 420, 'crane__tie');
  L(tx + 4, jy2 + 10, tx + 4, 420, 'crane__tie');
  lines.push(`<rect class="crane__line" x="${tx - 14}" y="420" width="28" height="22" pathLength="1"/>`);

  return `<svg class="${className}" viewBox="0 0 1180 900" preserveAspectRatio="xMinYMin meet" aria-hidden="true">
    <g class="crane__lines">${lines.join('')}</g>
    <g transform="translate(${tx - 110} 452) scale(.73)" class="crane__beam">
      ${beamBlueprint({ labels: false }).replace(/^<svg[^>]*>|<\/svg>$/g, '')}
    </g>
  </svg>`;
}

/* ---------- Крюковая подвеска для финального экрана ---------- */
export function hookBlock({ className = '' } = {}) {
  return `<svg class="${className}" viewBox="0 0 300 560" aria-hidden="true">
    <defs>
      <linearGradient id="hb-steel" x1="0" x2="1">
        <stop offset="0" stop-color="#8d9196"/>
        <stop offset=".18" stop-color="#e9ebec"/>
        <stop offset=".5" stop-color="#c5c8cb"/>
        <stop offset=".82" stop-color="#f4f5f5"/>
        <stop offset="1" stop-color="#7b7f84"/>
      </linearGradient>
      <linearGradient id="hb-dark" x1="0" x2="1">
        <stop offset="0" stop-color="#050506"/>
        <stop offset=".35" stop-color="#3a3c40"/>
        <stop offset=".55" stop-color="#17181a"/>
        <stop offset="1" stop-color="#060607"/>
      </linearGradient>
      <radialGradient id="hb-hub" cx=".4" cy=".35" r=".7">
        <stop offset="0" stop-color="#fafafa"/>
        <stop offset="1" stop-color="#8c9095"/>
      </radialGradient>
    </defs>
    <g stroke="#1b1c1f" stroke-width="3">
      <line x1="112" y1="0" x2="112" y2="96"/><line x1="134" y1="0" x2="134" y2="90"/>
      <line x1="166" y1="0" x2="166" y2="90"/><line x1="188" y1="0" x2="188" y2="96"/>
    </g>
    <circle cx="123" cy="104" r="26" fill="#2a2b2f"/><circle cx="177" cy="104" r="26" fill="#2a2b2f"/>
    <rect x="62" y="96" width="176" height="208" rx="26" fill="url(#hb-steel)"/>
    <rect x="62" y="96" width="176" height="208" rx="26" fill="none" stroke="#6e7277" stroke-width="2"/>
    <path d="M78 130h144" stroke="#fff" stroke-opacity=".7" stroke-width="2"/>
    <circle cx="150" cy="176" r="44" fill="url(#hb-hub)" stroke="#6e7277" stroke-width="2"/>
    <circle cx="150" cy="176" r="18" fill="#3a3c40"/>
    <circle cx="150" cy="176" r="7" fill="#c9ccd0"/>
    ${[
      [86, 124],
      [214, 124],
      [86, 276],
      [214, 276],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#9a9ea3" stroke="#56595d" stroke-width="2"/>`)
      .join('')}
    <rect x="96" y="238" width="108" height="34" rx="4" fill="#17181b"/>
    <text x="150" y="261" text-anchor="middle" fill="#f2b42a" font-family="IBM Plex Mono, monospace" font-size="15" letter-spacing="1">ТІРЕК 25 т</text>
    <rect x="126" y="304" width="48" height="26" rx="5" fill="url(#hb-steel)" stroke="#6e7277" stroke-width="2"/>
    <rect x="134" y="330" width="32" height="40" fill="url(#hb-dark)"/>
    <path fill="url(#hb-dark)" d="M134 366 C104 382 76 414 76 452 A74 74 0 0 0 224 452 C224 428 216 408 204 392 L184 408 C188 420 190 434 190 452 A40 40 0 0 1 110 452 C110 422 132 398 166 382 L166 366 Z"/>
    <path d="M92 432 C96 410 112 390 134 378" stroke="#fff" stroke-opacity=".35" stroke-width="4" fill="none" stroke-linecap="round"/>
    <path d="M166 384 L201 396" stroke="#d9dcdf" stroke-width="5" stroke-linecap="round"/>
  </svg>`;
}

/* ---------- Силуэт Астаны ---------- */
export function astanaSkyline({ className = '', windows = true } = {}) {
  const rnd = seededRandom(7);
  const W = 1600;
  const G = 300;
  const far = [];
  const near = [];
  const lights = [];

  // Дальний план: кварталы
  for (let x = -20; x < W; ) {
    const w = 30 + rnd() * 70;
    const h = 30 + rnd() * 80;
    far.push(`<rect x="${r(x)}" y="${r(G - h)}" width="${r(w)}" height="${r(h)}"/>`);
    x += w + rnd() * 8;
  }
  // Ближний план: жилые дома с окнами
  const block = (x, w, h) => {
    near.push(`<rect x="${r(x)}" y="${r(G - h)}" width="${r(w)}" height="${r(h)}"/>`);
    if (!windows) return;
    for (let yy = G - h + 8; yy < G - 6; yy += 9) {
      for (let xx = x + 5; xx < x + w - 6; xx += 8) {
        if (rnd() > 0.82) lights.push(`<rect x="${r(xx)}" y="${r(yy)}" width="3" height="4"/>`);
      }
    }
  };
  [
    [20, 70, 70],
    [100, 46, 96],
    [330, 60, 64],
    [520, 70, 88],
    [880, 54, 72],
    [1060, 40, 90],
    [1300, 80, 66],
    [1500, 90, 84],
  ].forEach(([x, w, h]) => block(x, w, h));

  // Мечеть Хазрет Султан: купол и четыре минарета
  const mosque = `
    <rect x="232" y="232" width="96" height="68"/>
    <path d="M244 234 Q280 168 316 234 Z"/>
    <line x1="280" y1="184" x2="280" y2="166" stroke-width="2"/>
    ${[214, 230, 330, 346]
      .map((x) => `<rect x="${x}" y="150" width="5" height="150"/><path d="M${x - 1} 152 L${x + 2.5} 136 L${x + 6} 152 Z"/>`)
      .join('')}`;
  // Северное сияние: три изогнутые башни
  const nl = [
    [410, 150],
    [452, 186],
    [494, 128],
  ]
    .map(
      ([x, h]) =>
        `<path d="M${x} ${G} L${x + 4} ${G - h * 0.55} Q${x + 10} ${G - h} ${x + 26} ${G - h} L${x + 30} ${G - h + 6} Q${x + 34} ${G - h * 0.5} ${x + 34} ${G} Z"/>`
    )
    .join('');
  // Абу-Даби Плаза: самая высокая башня со ступенчатым верхом
  const adp = `
    <path d="M610 ${G} V70 L620 60 V48 L632 40 L644 48 V60 L654 70 V${G} Z"/>
    <line x1="632" y1="40" x2="632" y2="8" stroke-width="2"/>`;
  // Байтерек: ствол, корона-чаша и шар
  const bt = `
    <path d="M795 ${G} L797 132 L803 132 L805 ${G} Z"/>
    <path d="M800 134 C778 126 772 104 776 86 M800 134 C822 126 828 104 824 86 M800 134 C786 122 784 104 786 88 M800 134 C814 122 816 104 814 88"
      fill="none" stroke-width="2.4"/>
    <circle cx="800" cy="94" r="15" class="skyline__sphere"/>`;
  // Изумрудный квартал
  const emerald = `
    <path d="M960 ${G} V98 L984 84 V${G} Z"/><path d="M992 ${G} V120 L1014 104 V${G} Z"/>`;
  // Хан Шатыр: наклонный шатёр
  const ks = `
    <path d="M1110 ${G} Q1160 210 1196 112 Q1226 210 1262 ${G} Z"/>
    <line x1="1196" y1="112" x2="1202" y2="74" stroke-width="2"/>`;
  // Ак Орда: купол со шпилем
  const akorda = `
    <rect x="1380" y="236" width="110" height="64"/>
    <path d="M1412 238 Q1435 196 1458 238 Z" class="skyline__dome"/>
    <line x1="1435" y1="206" x2="1435" y2="172" stroke-width="2"/>`;

  return `<svg class="${className}" viewBox="0 0 ${W} ${G}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <g class="skyline__far">${far.join('')}</g>
    <g class="skyline__near" stroke="currentColor">${near.join('')}${mosque}${nl}${adp}${bt}${emerald}${ks}${akorda}</g>
    <g class="skyline__lights">${lights.join('')}</g>
  </svg>`;
}

/* ---------- Каркас здания (фон секции с погрузчиком) ---------- */
export function towerFrame({ className = '' } = {}) {
  const floors = 16;
  const bays = 9;
  const fh = 34;
  const bw = 40;
  const ox = 20;
  const oy = 20;
  const out = [];
  for (let f = 0; f <= floors; f++) {
    const y = oy + f * fh;
    out.push(`<rect x="${ox - 6}" y="${y}" width="${bays * bw + 12}" height="5"/>`);
  }
  for (let b = 0; b <= bays; b++) {
    out.push(`<rect x="${ox + b * bw - 2}" y="${oy}" width="5" height="${floors * fh}"/>`);
  }
  for (let f = 0; f < floors; f++) {
    for (let b = 0; b < bays; b++) {
      if ((f * 7 + b * 3) % 5 === 0)
        out.push(
          `<line x1="${ox + b * bw}" y1="${oy + f * fh + 5}" x2="${ox + (b + 1) * bw}" y2="${oy + (f + 1) * fh}" stroke-width="1"/>`
        );
    }
  }
  return `<svg class="${className}" viewBox="0 0 ${bays * bw + 40} ${floors * fh + 40}" aria-hidden="true">${out.join('')}</svg>`;
}
