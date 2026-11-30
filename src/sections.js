import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { createLoaderScene, createXrayScene } from './three/miniScenes.js';
import { countUp } from './fx.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// Мини-сцена создаётся, когда до секции остаётся пару экранов (на загрузке страницы её нет),
// и рендерится только когда секция на экране и прогресс изменился.
function driveScene(create, el) {
  let scene = null;
  let visible = false;
  let p = 0;
  let last = -1;
  const near = new IntersectionObserver(
    ([e]) => {
      if (!e.isIntersecting || scene) return;
      scene = create();
      scene.layout();
      near.disconnect();
    },
    { rootMargin: '200% 0px' }
  );
  // наблюдение с первого пересчёта ScrollTrigger: до него у пина истории нет высоты,
  // и секции кажутся рядом с первым экраном
  // слушатель не снимается внутри рассылки: gsap тогда пропустит следующий (вторую мини-сцену)
  let started = false;
  const start = () => {
    if (started) return;
    started = true;
    near.observe(el);
  };
  ScrollTrigger.addEventListener('refresh', start);
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(el);
  gsap.ticker.add(() => {
    if (!scene || !visible || p === last) return;
    scene.render(p);
    last = p;
  });
  return {
    set: (v) => (p = v),
    refresh: () => {
      scene?.layout();
      last = -1;
    },
  };
}

export function initSections({ reduced, story }) {
  const themeEvt = (dark) => window.dispatchEvent(new CustomEvent('header-theme', { detail: { dark } }));

  /* ---------- Снимок башни для «Бетона» и текстуры цифр ---------- */
  // «Бетон» — заливка перекрытия крупным планом, «309+» — аэрофото площадок; ЖК из истории здесь не повторяется
  // Снимки нужны в конце страницы: грузим их, когда до «Цифр» остаётся пара экранов, а не на старте
  const PHOTO = `${import.meta.env.BASE_URL}photo/`;
  const photoIo = new IntersectionObserver(
    (entries) => {
      if (!entries.some((e) => e.isIntersecting)) return;
      photoIo.disconnect();
      $('[data-tower-shot]').src = `${PHOTO}concrete-pour.webp`;
      document.documentElement.style.setProperty('--tower-shot', `url(${PHOTO}aerial-sites.webp)`);
    },
    { rootMargin: '200% 0px' }
  );
  photoIo.observe($('[data-numbers]'));
  photoIo.observe($('[data-services]'));

  /* ---------- Погрузчик ---------- */
  const lifting = $('[data-lifting]');
  const loaderDrive = driveScene(() => createLoaderScene($('[data-loader-canvas]')), lifting);
  const liftTl = gsap.timeline({ defaults: { ease: 'none' } });
  liftTl
    .to('[data-lifting-band]', { scaleY: 1, duration: 0.35, ease: 'power3.out' }, 0)
    .from('[data-lifting-frame]', { yPercent: 18, opacity: 0, duration: 0.5 }, 0)
    .from('[data-lift-stat]', { y: 30, opacity: 0, stagger: 0.05, duration: 0.25 }, 0.55)
    .to('[data-lifting-frame]', { yPercent: -6, duration: 0.5 }, 0.5);
  // Заголовок появляется ещё на подходе к секции, а не после пина
  gsap.from('[data-lift-line]', {
    yPercent: 110,
    opacity: 0,
    stagger: 0.08,
    duration: 0.9,
    ease: 'power3.out',
    scrollTrigger: { trigger: lifting, start: 'top 80%' },
  });
  ScrollTrigger.create({
    trigger: lifting,
    start: 'top top',
    end: () => `+=${window.innerHeight * 1.6}`,
    pin: '[data-lifting-stage]',
    scrub: reduced ? true : 0.5,
    animation: liftTl,
    onUpdate: (self) => loaderDrive.set(self.progress),
  });
  loaderDrive.set(0);

  /* ---------- Рентген грузовика ---------- */
  const fleet = $('[data-fleet]');
  const xrayDrive = driveScene(() => createXrayScene($('[data-xray-canvas]')), fleet);
  ScrollTrigger.create({
    trigger: fleet,
    start: 'top 80%',
    end: 'bottom top',
    scrub: reduced ? true : 0.5,
    onUpdate: (self) => xrayDrive.set(self.progress),
  });
  gsap.from('[data-fleet-line]', {
    yPercent: 100,
    opacity: 0,
    stagger: 0.1,
    duration: 0.9,
    ease: 'power3.out',
    scrollTrigger: { trigger: fleet, start: 'top 65%' },
  });
  $$('[data-fleet] [data-count]').forEach((el) =>
    ScrollTrigger.create({ trigger: el, start: 'top 92%', once: true, onEnter: () => countUp(el, { reduced }) })
  );

  /* ---------- Тёмный блок с цифрами ---------- */
  const numbers = $('[data-numbers]');
  const big = $('[data-big]');
  ScrollTrigger.create({ trigger: numbers, start: 'top 70%', once: true, onEnter: () => countUp(big, { duration: 2.2, reduced }) });
  gsap.from('[data-number-row]', {
    x: 60,
    opacity: 0,
    stagger: 0.08,
    duration: 0.8,
    ease: 'power3.out',
    scrollTrigger: { trigger: '[data-number-list]', start: 'top 80%' },
  });
  gsap.fromTo(
    '[data-timeline]',
    { '--line': 0 },
    { '--line': 1, ease: 'none', scrollTrigger: { trigger: '[data-timeline]', start: 'top 90%', end: 'top 50%', scrub: true } }
  );
  gsap.from('[data-timeline-item]', {
    y: 24,
    opacity: 0,
    stagger: 0.1,
    duration: 0.7,
    ease: 'power3.out',
    scrollTrigger: { trigger: '[data-timeline]', start: 'top 85%' },
  });
  ScrollTrigger.create({
    trigger: numbers,
    start: 'top 34px',
    end: 'bottom 34px',
    onToggle: (self) => themeEvt(self.isActive),
  });

  /* ---------- Услуги: бетон → металл, горизонтально ---------- */
  const services = $('[data-services]');
  const craneLines = $$('[data-steel-drawing] [pathLength]');
  gsap.set(craneLines, { strokeDasharray: 1, strokeDashoffset: 1 });
  const svTl = gsap.timeline({ defaults: { ease: 'none' } });
  svTl
    .fromTo('[data-concrete]', { backgroundColor: '#efe9db' }, { backgroundColor: '#e9b53c', duration: 0.3 }, 0)
    .fromTo('[data-tower-shot]', { scale: 1.12, yPercent: 6 }, { scale: 1, yPercent: 0, duration: 0.4 }, 0)
    .to('[data-services-track]', { x: () => -window.innerWidth, duration: 0.45, ease: 'power2.inOut' }, 0.35)
    .to(craneLines, { strokeDashoffset: 0, stagger: { each: 0.0025, from: 'start' }, duration: 0.12 }, 0.62)
    .from('[data-steel-line]', { xPercent: 30, opacity: 0, stagger: 0.04, duration: 0.15, ease: 'power3.out' }, 0.7);
  // Заголовок «Бетон» проявляется до пина, чтобы при переходе из меню он уже был на месте
  gsap.from('[data-concrete-line]', {
    yPercent: 100,
    opacity: 0,
    stagger: 0.08,
    duration: 0.9,
    ease: 'power3.out',
    scrollTrigger: { trigger: services, start: 'top 75%' },
  });
  ScrollTrigger.create({
    trigger: services,
    start: 'top top',
    end: () => `+=${window.innerHeight * 2.4}`,
    pin: true,
    scrub: reduced ? true : 0.6,
    // сдвиг трека зависит от ширины окна: без этого после ресайза «Металл» обрезан
    invalidateOnRefresh: true,
    animation: svTl,
    onUpdate: (self) => themeEvt(self.isActive && self.progress > 0.58),
    onLeave: () => themeEvt(true),
    onLeaveBack: () => themeEvt(false),
  });
  // после пина тёмный «Металл» ещё уезжает вверх под шапкой: тёмная тема до его нижнего края
  ScrollTrigger.create({
    trigger: services,
    start: 'bottom 34px',
    onEnter: () => themeEvt(false),
    onLeaveBack: () => themeEvt(true),
  });

  /* ---------- Финал: крюк качается за курсором ---------- */
  const rig = $('[data-hook]');
  gsap.from(rig, {
    yPercent: -70,
    duration: 1.6,
    ease: 'elastic.out(1, 0.45)',
    scrollTrigger: { trigger: '[data-cta]', start: 'top 60%' },
  });
  gsap.from('[data-cta-line]', {
    yPercent: 100,
    opacity: 0,
    stagger: 0.1,
    duration: 0.9,
    ease: 'power3.out',
    scrollTrigger: { trigger: '[data-cta]', start: 'top 55%' },
  });
  if (!reduced && window.matchMedia('(pointer: fine)').matches) {
    const rot = gsap.quickTo(rig, 'rotation', { duration: 1.4, ease: 'elastic.out(1, 0.35)' });
    $('[data-cta]').addEventListener('pointermove', (e) => {
      const r = rig.getBoundingClientRect();
      const dx = (e.clientX - (r.left + r.width / 2)) / window.innerWidth;
      rot(gsap.utils.clamp(-9, 9, -dx * 22));
    });
  }

  return {
    refresh() {
      loaderDrive.refresh();
      xrayDrive.refresh();
    },
  };
}
