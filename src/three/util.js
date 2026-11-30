import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export { seededRandom } from '../lib/random.js';

export const clamp01 = (v) => Math.min(1, Math.max(0, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
export const easeInOut = (t) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
export const easeOut = (t) => 1 - Math.pow(1 - clamp01(t), 3);

const _a = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _up = new THREE.Vector3(0, 1, 0);

// Брус между двумя точками: основа для решёток крана и каркасов.
export function strut(a, b, t = 0.08, round = false) {
  const len = _a.copy(b).sub(a).length();
  const g = round ? new THREE.CylinderGeometry(t / 2, t / 2, len, 6, 1) : new THREE.BoxGeometry(t, len, t);
  _a.normalize();
  _q.setFromUnitVectors(_up, _a);
  _m.compose(new THREE.Vector3().copy(a).add(b).multiplyScalar(0.5), _q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(_m);
  return g;
}

export function boxAt(w, h, d, x, y, z) {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(x, y, z);
  return g;
}

export function merge(list) {
  const clean = list.map((g) => (g.index ? g.toNonIndexed() : g));
  clean.forEach((g) => {
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((g.attributes.position.count) * 2), 2));
  });
  return mergeGeometries(clean, false);
}

// Гофролист: плоскость с трапециевидным профилем вдоль ширины.
export function corrugated(w, h, pitch = 0.3, depth = 0.055) {
  const seg = Math.ceil(w / pitch) * 8;
  const g = new THREE.PlaneGeometry(w, h, seg, 1);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + w / 2;
    const ph = (x / pitch) % 1;
    let f;
    if (ph < 0.14) f = ph / 0.14;
    else if (ph < 0.5) f = 1;
    else if (ph < 0.64) f = 1 - (ph - 0.5) / 0.14;
    else f = 0;
    p.setZ(i, f * depth - depth / 2);
  }
  g.computeVertexNormals();
  return g;
}

export function canvasTexture(w, h, draw, { srgb = true, aniso = 8 } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  return tex;
}

// Знак двутавра на 2D-канвасе (тот же контур, что в SVG-логотипе).
export function drawBeam(ctx, x, y, w, h, color) {
  const fl = h * 0.16;
  const web = w * 0.24;
  const rr = w * 0.09;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + fl);
  ctx.lineTo(x + w / 2 + web / 2 + rr, y + fl);
  ctx.quadraticCurveTo(x + w / 2 + web / 2, y + fl, x + w / 2 + web / 2, y + fl + rr);
  ctx.lineTo(x + w / 2 + web / 2, y + h - fl - rr);
  ctx.quadraticCurveTo(x + w / 2 + web / 2, y + h - fl, x + w / 2 + web / 2 + rr, y + h - fl);
  ctx.lineTo(x + w, y + h - fl);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + h - fl);
  ctx.lineTo(x + w / 2 - web / 2 - rr, y + h - fl);
  ctx.quadraticCurveTo(x + w / 2 - web / 2, y + h - fl, x + w / 2 - web / 2, y + h - fl - rr);
  ctx.lineTo(x + w / 2 - web / 2, y + fl + rr);
  ctx.quadraticCurveTo(x + w / 2 - web / 2, y + fl, x + w / 2 - web / 2 - rr, y + fl);
  ctx.lineTo(x, y + fl);
  ctx.closePath();
  ctx.fill();
}

// Словесный знак ТІРЕК на канвасе: буквы шрифтом Unbounded, «І» как двутавр.
export function drawWordmark(ctx, x, y, size, color, accent) {
  ctx.save();
  ctx.font = `800 ${size}px Unbounded, Arial Black, sans-serif`;
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = color;
  const cap = size * 0.74;
  ctx.fillText('Т', x, y);
  let cx = x + ctx.measureText('Т').width + size * 0.05;
  drawBeam(ctx, cx, y - cap, size * 0.52, cap, accent);
  cx += size * 0.52 + size * 0.06;
  ctx.fillStyle = color;
  ctx.fillText('РЕК', cx, y);
  const end = cx + ctx.measureText('РЕК').width;
  ctx.restore();
  return end - x;
}

export function disposeTree(obj) {
  obj.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        Object.values(m).forEach((v) => v && v.isTexture && v.dispose());
        m.dispose();
      });
    }
  });
}

// Шина: профиль вращения + опциональный протектор «ёлочкой». axis — ось вращения колеса.
export function tireGeometry({ r = 0.52, w = 0.34, inner = 0.6, round = 0.06, segs = 36, lugs = 0, axis = 'x' } = {}) {
  const pts = [new THREE.Vector2(r * inner, -w / 2)];
  for (let i = 0; i <= 12; i++) {
    const a = -Math.PI / 2 + (i / 12) * Math.PI;
    pts.push(new THREE.Vector2(r - round + Math.cos(a) * round, Math.sin(a) * (w / 2)));
  }
  pts.push(new THREE.Vector2(r * inner, w / 2));
  const parts = [new THREE.LatheGeometry(pts, segs)];
  // протектор строится вокруг оси Y (как и LatheGeometry), потом всё поворачивается целиком
  for (let i = 0; i < lugs; i++) {
    const a = (i / lugs) * Math.PI * 2;
    [-1, 1].forEach((s) => {
      // x — по касательной, y — вдоль оси колеса, z — радиально
      const b = new THREE.BoxGeometry(0.1, w * 0.42, 0.07);
      b.rotateZ(s * 0.5);
      b.translate(0, s * w * 0.2, r - 0.01);
      b.rotateY(a + (s > 0 ? 0.07 : 0));
      parts.push(b);
    });
  }
  const g = parts.length > 1 ? merge(parts) : parts[0];
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  else g.rotateX(Math.PI / 2);
  return g;
}
