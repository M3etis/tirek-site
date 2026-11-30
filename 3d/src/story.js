import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { P, TOTAL, range } from '@/phases.js';
import { createRenderer, sizeRenderer } from '@/three/core.js';
import { createStoryScene } from './three/storyScene.js';
import { createCityScene } from '@/three/cityScene.js';
import { createInteriorScene } from '@/three/interiorScene.js';
import { scrambleIn, countUp } from '@/fx.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// Отдать поток браузеру между тяжёлыми шагами запуска (WebGL, окружение, сцены)
const pause = () => new Promise((r) => setTimeout(r, 0));

export async function initStory({ reduced, onProgress } = {}) {
  const section = $('[data-story]');
  const stage = $('[data-stage]');
  const canvas = $('[data-canvas]');
  const { renderer, env } = createRenderer(canvas);
  await pause();
  const story = createStoryScene(env);
  await pause();

  // Город и интерьер нужны только с середины истории: они строятся после раскрытия (см. buildWorld),
  // а если навигация увела туда раньше, синхронно при первом обращении.
  let city = null;
  let interior = null;
  let size = null;
  function ensureWorld() {
    if (city) return;
    city = createCityScene(env, renderer);
    interior = createInteriorScene(env, renderer);
    if (size) {
      city.layout(size);
      interior.layout(size);
    }
  }

  const portalRT = new THREE.WebGLRenderTarget(640, 680, { samples: 4 });
  story.setPortal(portalRT.texture);

  const letters = $$('[data-letter]');
  const slot = $('[data-slot]');
  const heroSub = $('[data-hero-sub]');
  const heroMeta = [$('[data-hero-aside]'), $('[data-hero-scroll]')];
  const panel = $('[data-panel-inner]');
  const panelLayer = $('[data-panel]');
  const track = $('[data-track]');
  const marquee = $('[data-marquee]');
  const flash = $('[data-flash]');
  const sky = $('[data-sky]');
  const skyline = $('[data-skyline]');
  const vignette = $('[data-vignette]');
  const build = $('[data-build]');
  const fitoutLayer = $('[data-fitout]');
  const dayEl = $('[data-build-day]');
  const floorEl = $('[data-build-floor]');
  const buildBar = $('[data-build-progress]');
  const weekEl = $('[data-fitout-week]');
  const fitBar = $('[data-fitout-progress]');
  const stagesEl = $$('[data-fitout-stage]');

  let dirty = true;

  function layout() {
    size = sizeRenderer(renderer, stage);
    const stageRect = stage.getBoundingClientRect();
    const r = slot.getBoundingClientRect();
    const slotRect = { x: r.left - stageRect.left, y: r.top - stageRect.top, width: r.width, height: r.height };
    const panelFrac = panelLayer.offsetHeight / stage.offsetHeight;
    story.layout({ ...size, slot: slotRect, panelFrac });
    if (city) {
      city.layout(size);
      interior.layout(size);
    }
    dirty = true;
  }

  /* ---------- DOM-таймлайн, синхронный с 3D ----------
     Везде fromTo с явными стартовыми значениями: при пересчёте после ресайза
     твины не «запоминают» промежуточное состояние. */
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  tl.set({}, {}, TOTAL);

  // Hero: буквы разлетаются в стороны с размытием
  const spread = [-1.4, 0.9, 1.5, 2.1];
  letters.forEach((el, i) => {
    tl.fromTo(
      el,
      { xPercent: 0, yPercent: 0, scale: 1, opacity: 1, filter: 'blur(0px)' },
      {
        xPercent: spread[i] * 120,
        yPercent: -30 - i * 8,
        scale: 1.25,
        opacity: 0,
        filter: 'blur(14px)',
        duration: P.disperse[1] - P.disperse[0],
        ease: 'power2.in',
      },
      P.disperse[0] + i * 0.05
    );
  });
  tl.fromTo(
    heroSub,
    { opacity: 1, letterSpacing: '0.46em', filter: 'blur(0px)' },
    { opacity: 0, letterSpacing: '0.9em', filter: 'blur(8px)', duration: 0.5, ease: 'power2.in' },
    P.disperse[0]
  );
  tl.fromTo(heroMeta, { opacity: 1, y: 0 }, { opacity: 0, y: 20, duration: 0.3 }, P.disperse[0] - 0.1);

  // Тёмная панель выезжает снизу, лента едет влево, затем панель уходит
  tl.fromTo(panel, { yPercent: 101 }, { yPercent: 0, duration: P.panelIn[1] - P.panelIn[0], ease: 'power3.out' }, P.panelIn[0]);
  const drawPaths = $$('[data-beam] [data-draw] [pathLength]');
  tl.fromTo(drawPaths, { strokeDasharray: 1, strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 0.9, stagger: 0.06, ease: 'power2.out' }, P.panelIn[0] + 0.5);
  tl.fromTo('[data-chart-bar]', { scaleY: 0 }, { scaleY: 1, duration: 0.6, stagger: 0.05, ease: 'power3.out' }, P.track[0] + 2.0);
  tl.fromTo(track, { x: 0 }, { x: () => -(track.scrollWidth - window.innerWidth), duration: P.track[1] - P.track[0] }, P.track[0]);
  tl.fromTo(marquee, { xPercent: 0 }, { xPercent: -33.33, duration: P.panelOut[1] - P.panelIn[0] }, P.panelIn[0]);
  tl.fromTo(panel, { yPercent: 0 }, { yPercent: 101, duration: P.panelOut[1] - P.panelOut[0], ease: 'power2.in', immediateRender: false }, P.panelOut[0]);

  // Влёт в контейнер: фон темнеет внутри, белая вспышка на смене сцены
  tl.fromTo(stage, { backgroundColor: '#e8e7e3' }, { backgroundColor: '#1d2129', duration: 0.6 }, P.dive[0] + 0.5);
  tl.fromTo(flash, { opacity: 0 }, { opacity: 1, duration: P.sceneCity - P.flashA[0], ease: 'power2.in' }, P.flashA[0]);
  tl.fromTo(flash, { opacity: 1 }, { opacity: 0, duration: P.flashA[1] - P.sceneCity, ease: 'power2.out', immediateRender: false }, P.sceneCity);
  tl.fromTo([sky, skyline], { opacity: 0 }, { opacity: 1, duration: 0.01, immediateRender: false }, P.sceneCity);
  tl.fromTo(stage, { backgroundColor: '#1d2129' }, { backgroundColor: '#8ea3bd', duration: 0.01, immediateRender: false }, P.sceneCity);

  // Башня: тексты, скайлайн при наезде камеры
  tl.fromTo(build, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, P.buildText[0]);
  tl.fromTo(build, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.4, immediateRender: false }, P.zoom[0] - 0.1);
  tl.fromTo(
    skyline,
    { scale: 1, yPercent: 0, filter: 'blur(0px)' },
    { scale: 1.35, yPercent: 8, filter: 'blur(6px)', duration: P.zoom[1] - P.zoom[0], ease: 'power2.in' },
    P.zoom[0]
  );
  tl.fromTo(flash, { opacity: 0 }, { opacity: 0.95, duration: P.sceneInterior - P.flashB[0], ease: 'power2.in', immediateRender: false }, P.flashB[0]);
  tl.fromTo(flash, { opacity: 0.95 }, { opacity: 0, duration: P.flashB[1] - P.sceneInterior + 0.2, ease: 'power2.out', immediateRender: false }, P.sceneInterior);
  tl.fromTo([sky, skyline], { opacity: 1 }, { opacity: 0, duration: 0.01, immediateRender: false }, P.sceneInterior);
  tl.fromTo(stage, { backgroundColor: '#8ea3bd' }, { backgroundColor: '#1d2129', duration: 0.01, immediateRender: false }, P.sceneInterior);
  tl.fromTo(fitoutLayer, { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, duration: 0.5, ease: 'power2.out' }, P.fitout[0] - 0.1);
  tl.fromTo(vignette, { opacity: 0 }, { opacity: 1, duration: 0.6 }, P.sceneInterior);

  // Скрамбл заголовков и счётчики, когда соответствующий слайд в кадре (один раз)
  const once = [
    [P.panelIn[1] - 0.2, $('[data-scramble="lead"]'), scrambleIn],
    [P.track[0] + 0.9, $('[data-scramble="trades"]'), scrambleIn],
    [P.track[0] + 2.0, $('[data-scramble="chart"]'), scrambleIn],
    [P.track[0] + 4.0, $('[data-scramble="cta"]'), scrambleIn],
    [P.buildText[0] + 0.1, $('[data-scramble="build"]'), scrambleIn],
    ...$$('[data-panel] [data-count]').map((el) => [P.track[0] + 3.0, el, (e, r) => countUp(e, { reduced: r })]),
  ];
  const fired = new Set();

  let lastStage = -1;
  function syncDom(p) {
    const b = range(p, P.build);
    dayEl.textContent = String(Math.max(1, Math.round(b * 640))).padStart(3, '0');
    floorEl.textContent = String(Math.min(15, Math.floor(b * 15.99))).padStart(2, '0');
    buildBar.style.transform = `scaleX(${b})`;
    const f = range(p, P.fitout);
    weekEl.textContent = String(2 + Math.round(f * 12)).padStart(2, '0');
    fitBar.style.transform = `scaleX(${f})`;
    const st = Math.min(3, Math.floor(f * 4));
    if (st !== lastStage) {
      stagesEl.forEach((el, i) => {
        el.classList.toggle('fitout__stage--active', i === st);
        el.classList.toggle('fitout__stage--done', i < st);
      });
      lastStage = st;
    }
    once.forEach(([at, el, fn]) => {
      if (el && p >= at && !fired.has(el)) {
        fired.add(el);
        fn(el, reduced);
      }
    });
  }

  const trigger = ScrollTrigger.create({
    trigger: section,
    pin: stage,
    start: 'top top',
    end: () => `+=${TOTAL * window.innerHeight * 0.92}`,
    scrub: reduced ? true : 0.6,
    animation: tl,
    invalidateOnRefresh: true,
    onUpdate: (self) => {
      dirty = true;
      onProgress && onProgress(tl.time(), self);
    },
  });

  // Позиция прокрутки для заданного момента истории (для навигации)
  function scrollFor(t) {
    return trigger.start + (t / TOTAL) * (trigger.end - trigger.start);
  }

  function render(time) {
    const p = tl.time();
    syncDom(p);
    if (p > P.farDoors[0] - 0.2) ensureWorld();
    if (p < P.sceneCity) {
      // Пока торцевые двери открываются, в проёме уже видна площадка с краном
      if (p > P.farDoors[0] - 0.2) city.portal(renderer, portalRT, P.sceneCity);
      story.update(p, reduced ? 0 : time);
      renderer.render(story.scene, story.camera);
    } else if (p < P.sceneInterior) {
      city.update(p);
      renderer.render(city.scene, city.camera);
    } else {
      interior.update(p);
      renderer.render(interior.scene, interior.camera);
    }
  }

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(section);

  let lastP = -1;
  let lastTime = 0;
  // До конца параллельной сборки шейдеров тикер не рисует: иначе первый кадр соберёт их синхронно
  let glReady = false;
  gsap.ticker.add((time) => {
    if (!visible || !glReady) return;
    const p = tl.time();
    lastTime = time;
    // В hero контейнер слегка покачивается на стропах, поэтому кадр живой;
    // дальше рендерим только при изменении прокрутки.
    const idle = !reduced && p < P.descend[1] && time < 9;
    if (p !== lastP || dirty || idle) {
      render(time);
      lastP = p;
      dirty = false;
    }
  });

  layout();
  // Шейдеры первого кадра собираются параллельно (KHR_parallel_shader_compile), а не одной длинной задачей;
  // раскрытие ждёт только их. Страховка 8 с, как и у прелоадера.
  const markReady = () => {
    glReady = true;
    dirty = true;
  };
  const ready = renderer.compileAsync(story.scene, story.camera).catch(() => {}).then(markReady);
  setTimeout(markReady, 8000);

  // Город и интерьер строятся после раскрытия, порциями, с параллельной сборкой их шейдеров
  let world = null;
  function buildWorld() {
    world ||= (async () => {
      await pause();
      if (!city) city = createCityScene(env, renderer);
      await pause();
      if (!interior) interior = createInteriorScene(env, renderer);
      if (size) {
        city.layout(size);
        interior.layout(size);
      }
      await Promise.all([
        renderer.compileAsync(city.scene, city.camera),
        renderer.compileAsync(interior.scene, interior.camera),
      ]).catch(() => {});
    })();
    return world;
  }

  // Снимок готовой башни для «Бетона» и цифр. Рендер идёт в тот же канвас, поэтому кадр истории
  // перерисовывается в той же задаче: браузер не успевает показать промежуточное состояние.
  async function towerShot() {
    await buildWorld();
    await pause();
    return city.snapshot(renderer, () => {
      layout();
      if (glReady) render(lastTime);
    });
  }

  return {
    layout,
    scrollFor,
    timeline: tl,
    trigger,
    renderer,
    ready,
    buildWorld,
    towerShot,
  };
}
