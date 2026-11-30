import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { P, TOTAL, range } from './phases.js';
import { createRenderer, sizeRenderer } from './three/core.js';
import { createStoryScene } from './three/storyScene.js';
import { createStoryPhoto } from './photo/storyPhoto.js';
import { scrambleIn, countUp } from './fx.js';
import { easeInOut } from './three/util.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// Отдать поток браузеру между тяжёлыми шагами запуска (WebGL, окружение, сцена)
const pause = () => new Promise((r) => setTimeout(r, 0));

export async function initStory({ reduced, onProgress } = {}) {
  const section = $('[data-story]');
  const stage = $('[data-stage]');
  const canvas = $('[data-canvas]');
  const { renderer, env } = createRenderer(canvas);
  await pause();
  const story = createStoryScene(env);
  await pause();
  const photo = createStoryPhoto($('[data-photo]'), { reduced });

  // Вид на площадку в проёме торцевых дверей: кадр стройки до начала работ
  const portalCanvas = document.createElement('canvas');
  portalCanvas.width = 640;
  portalCanvas.height = 680;
  const portalTex = new THREE.CanvasTexture(portalCanvas);
  portalTex.colorSpace = THREE.SRGBColorSpace;
  let portalRect = null;
  function drawPortal() {
    if (!portalRect) return;
    photo.portal(portalCanvas, portalRect);
    portalTex.needsUpdate = true;
    story.setPortal(portalTex);
  }
  photo.built.then(() => {
    drawPortal();
    dirty = true;
  });

  const letters = $$('[data-letter]');
  const slot = $('[data-slot]');
  const heroSub = $('[data-hero-sub]');
  const heroMeta = [$('[data-hero-aside]'), $('[data-hero-scroll]')];
  const panel = $('[data-panel-inner]');
  const panelLayer = $('[data-panel]');
  const track = $('[data-track]');
  const marquee = $('[data-marquee]');
  const horizon = $('[data-horizon]');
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
    const size = sizeRenderer(renderer, stage);
    const stageRect = stage.getBoundingClientRect();
    const r = slot.getBoundingClientRect();
    const slotRect = { x: r.left - stageRect.left, y: r.top - stageRect.top, width: r.width, height: r.height };
    const panelFrac = panelLayer.offsetHeight / stage.offsetHeight;
    // линия горизонта стоит на верхней кромке тёмной панели, где едут колёса
    horizon.style.bottom = `${panelLayer.offsetHeight}px`;
    story.layout({ ...size, slot: slotRect, panelFrac });
    photo.layout();
    // Где проём окажется на экране в момент смены сцены: под этот прямоугольник режется кадр площадки
    story.update(P.sceneCity - 1e-4, 0);
    portalRect = story.portalRect(size.width, size.height);
    drawPortal();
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
  if (!reduced) tl.fromTo(marquee, { xPercent: 0 }, { xPercent: -33.33, duration: P.panelOut[1] - P.panelIn[0] }, P.panelIn[0]);
  // Силуэт города за грузовиком: появляется с панелью, едет медленнее ленты, гаснет перед облётом
  tl.fromTo(horizon, { opacity: 0 }, { opacity: 1, duration: 0.6 }, P.panelIn[1] - 0.3);
  tl.fromTo(horizon, { xPercent: 0 }, { xPercent: reduced ? 0 : -18, duration: P.track[1] - P.track[0] }, P.track[0]);
  tl.fromTo(horizon, { opacity: 1 }, { opacity: 0, duration: 0.5, immediateRender: false }, P.panelOut[0]);
  tl.fromTo(panel, { yPercent: 0 }, { yPercent: 101, duration: P.panelOut[1] - P.panelOut[0], ease: 'power2.in', immediateRender: false }, P.panelOut[0]);

  // Влёт в контейнер: фон темнеет внутри (без движения влёта нет — сцены сменяются растворением, см. render)
  if (!reduced) {
    tl.fromTo(vignette, { opacity: 0 }, { opacity: 1, duration: 0.5 }, P.dive[0] + 0.2);
    tl.fromTo(stage, { backgroundColor: '#e8e7e3' }, { backgroundColor: '#1d2129', duration: 0.6 }, P.dive[0] + 0.5);
    tl.fromTo(vignette, { opacity: 1 }, { opacity: 0, duration: 0.3, immediateRender: false }, P.sceneCity - 0.3);
  }
  // Смена сцены на 13.0 без вспышки: проём показывает тот же кадр, контейнер растворяется вокруг него (см. render)
  tl.fromTo(stage, { backgroundColor: '#1d2129' }, { backgroundColor: '#8ea3bd', duration: 0.01, immediateRender: false }, P.sceneCity);

  // Башня: тексты
  tl.fromTo(build, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, P.buildText[0]);
  tl.fromTo(build, { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.4, immediateRender: false }, P.zoom[0] - 0.1);
  // Вспышки B больше нет: камера влетает в раскрывающийся проём окна (storyPhoto.drawWindowEntry)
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
  // Страховка: если браузер всё же прокрутил сцену (старые движки без overflow: clip), возвращаем её
  stage.addEventListener('scroll', () => {
    if (stage.scrollTop) stage.scrollTop = 0;
  });
  const trackFocusables = [...track.querySelectorAll('a, button')];
  function syncDom(p) {
    // Тёмная панель вне кадра не должна ловить фокус
    panelLayer.inert = p < P.panelIn[0] - 0.05 || p > P.panelOut[1];
    // и кнопки ленты, пока их слайд за краем экрана
    if (!panelLayer.inert) {
      const vw = window.innerWidth;
      trackFocusables.forEach((el) => {
        const r = el.getBoundingClientRect();
        el.tabIndex = r.right > 0 && r.left < vw ? 0 : -1;
      });
    }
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
      onProgress && onProgress(self.progress * TOTAL, self);
    },
  });

  // Позиция прокрутки для заданного момента истории (для навигации)
  function scrollFor(t) {
    return trigger.start + (t / TOTAL) * (trigger.end - trigger.start);
  }

  // До вспышки A кадр рисует WebGL, после неё фото-канвас. Слой, который не участвует, очищается один раз.
  let glClear = false;
  const BLEND = 0.3;
  let interiorReq = null;
  let photoClear = true;
  function render(time) {
    const p = tl.time();
    syncDom(p);
    // Интерьер догружается, пока зритель едет по ленте
    if (p > P.track[0] && !interiorReq) interiorReq = photo.preloadInterior().then(() => (dirty = true));
    if (reduced && p >= P.dive[0] && p < P.sceneCity) {
      // Без движения камера не влетает в контейнер: тягач стоит, кадр площадки проявляется под ним растворением
      const fade = easeInOut(range(p, [P.dive[0] + 0.3, P.sceneCity - 0.4]));
      photo.drawCity(P.sceneCity, 0);
      photoClear = false;
      canvas.style.opacity = String(1 - fade);
      story.update(P.dive[0], 0, pointer);
      renderer.render(story.scene, story.camera);
      glClear = false;
      return;
    }
    if (p < P.sceneCity) {
      // Последние доли секунды перед сменой: под WebGL уже лежит кадр площадки, контейнер вокруг проёма гаснет
      const blend = range(p, [P.sceneCity - BLEND, P.sceneCity]);
      if (blend > 0) {
        // подложка в той же трансформации, что и проём сейчас: внутри проёма картинки совпадают, двоения нет
        story.update(p, reduced ? 0 : time, pointer);
        const now = story.portalRect(stage.clientWidth, stage.clientHeight);
        photo.drawCity(P.sceneCity, reduced ? 0 : time, { from: now, to: portalRect });
        photoClear = false;
      } else if (!photoClear) {
        photo.clear();
        photoClear = true;
      }
      canvas.style.opacity = blend > 0 ? String(1 - easeInOut(blend)) : '';
      story.update(p, reduced ? 0 : time, pointer);
      renderer.render(story.scene, story.camera);
      glClear = false;
      // при возврате из интерьера в 3D-фазу точки должны погаснуть, иначе остаются в порядке фокуса
      placeHotspots(p);
      return;
    }
    canvas.style.opacity = '';
    if (!glClear) {
      renderer.clear();
      glClear = true;
    }
    photoClear = false;
    if (p < P.sceneInterior) photo.drawCity(p, reduced ? 0 : time);
    else photo.drawInterior(p, lensPointer(p, time));
    placeHotspots(p);
  }

  let visible = true;
  new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(section);

  // Курсор для hero: цель обновляется событием, сглаживание идёт в тикере
  // cx/cy — точные координаты для линзы в интерьере, x/y — сглаженные для поворота камеры
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, cx: 0, cy: 0, inside: false, moved: false };
  if (window.matchMedia('(pointer: fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      if (!reduced) {
        pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
        pointer.ty = (e.clientY / window.innerHeight) * 2 - 1;
      }
      const r = stage.getBoundingClientRect();
      pointer.cx = e.clientX - r.left;
      pointer.cy = e.clientY - r.top;
      // над карточкой этапов, шапкой и точками линзу не показываем
      pointer.inside = !(e.target instanceof Element && e.target.closest('.fitout, .header, .hotspots__dot'));
      pointer.moved = true;
    });
    document.addEventListener('pointerleave', () => {
      pointer.inside = false;
      pointer.moved = true;
    });
  }

  /* ---------- Точки на снимке квартиры ---------- */
  // Подпись открывается наведением, фокусом и тапом (класс-модификатор, а не только :hover)
  const hotspots = [...document.querySelectorAll('[data-hotspot]')].map((el) => ({
    el,
    btn: el.querySelector('[data-hotspot-btn]'),
    label: el.querySelector('[data-hotspot-label]'),
    st: +el.dataset.hotspot,
    x: +el.dataset.hx,
    y: +el.dataset.hy,
  }));
  function setOpen(h, open) {
    h.btn.classList.toggle('hotspots__dot--open', open);
    h.label.classList.toggle('hotspots__label--open', open);
    h.btn.setAttribute('aria-expanded', String(open));
  }
  hotspots.forEach((h) => {
    h.btn.addEventListener('pointerenter', (e) => e.pointerType === 'mouse' && setOpen(h, true));
    h.btn.addEventListener('pointerleave', (e) => e.pointerType === 'mouse' && !h.pinned && setOpen(h, false));
    h.btn.addEventListener('focus', () => h.btn.matches(':focus-visible') && setOpen(h, true));
    h.btn.addEventListener('blur', () => {
      h.pinned = false;
      setOpen(h, false);
    });
    // клик или тап закрепляет подпись, повторный снимает; подпись от наведения клик не закрывает
    h.btn.addEventListener('click', () => {
      const open = !h.pinned;
      hotspots.forEach((o) => {
        if (o === h) return;
        o.pinned = false;
        setOpen(o, false);
      });
      h.pinned = open;
      setOpen(h, open);
    });
  });
  // тап мимо точки закрывает подписи
  document.addEventListener('pointerdown', (e) => {
    if (e.target instanceof Element && e.target.closest('[data-hotspot-btn]')) return;
    hotspots.forEach((h) => {
      h.pinned = false;
      setOpen(h, false);
    });
  });
  const fitoutCard = $('.fitout');
  // ширина подписи и отступ от точки до края экрана: половина точки 22 + зазор 4 + поле 8
  const HOTSPOT_LABEL = 240;
  const HOTSPOT_GAP = 34;
  function placeHotspots(p) {
    const st = p >= P.fitout[0] - 0.1 ? photo.interiorStage(p) : -1;
    const W = stage.clientWidth;
    const H = stage.clientHeight;
    const card = fitoutCard.getBoundingClientRect();
    const sr = stage.getBoundingClientRect();
    hotspots.forEach((h) => {
      let pt = h.st === st ? photo.interiorPoint(h.x, h.y) : null;
      if (pt) {
        // безопасная зона: под шапкой и у краёв; точку под карточкой этапов не показываем
        pt = { x: Math.min(W - 22, Math.max(22, pt.x)), y: Math.min(H - 22, Math.max(84, pt.y)) };
        const cx = pt.x + sr.left;
        const cy = pt.y + sr.top;
        if (cx > card.left - 24 && cx < card.right + 24 && cy > card.top - 24 && cy < card.bottom + 24) pt = null;
      }
      const vis = !!pt;
      h.el.classList.toggle('hotspots__item--visible', vis);
      h.btn.tabIndex = vis ? 0 : -1;
      if (!vis) {
        if (h.btn.classList.contains('hotspots__dot--open')) setOpen(h, false);
        return;
      }
      // подпись открывается туда, где больше места, и сужается до него (на узком экране точка бывает посередине)
      const room = { right: W - pt.x - HOTSPOT_GAP, left: pt.x - HOTSPOT_GAP };
      const flip = room.right < HOTSPOT_LABEL && room.left > room.right;
      h.el.style.setProperty('--hotspot-max', `${Math.floor(Math.min(HOTSPOT_LABEL, flip ? room.left : room.right))}px`);
      h.el.classList.toggle('hotspots__item--flip', flip);
      h.btn.classList.toggle('hotspots__dot--flip', flip);
      h.el.style.transform = flip
        ? `translate(${(pt.x - h.el.offsetWidth).toFixed(1)}px, ${pt.y.toFixed(1)}px)`
        : `translate(${pt.x.toFixed(1)}px, ${pt.y.toFixed(1)}px)`;
    });
  }

  // Линза при первом входе в квартиру сама показывает себя в центре кадра пару секунд
  const LENS_DEMO = 2.6;
  let lensDemoAt = -1;
  const canHover = window.matchMedia('(pointer: fine)').matches;
  function lensPointer(p, time) {
    if (canHover && !reduced && lensDemoAt < 0 && p >= P.fitout[0] + 0.05) lensDemoAt = time;
    const demo = lensDemoAt >= 0 && time - lensDemoAt < LENS_DEMO && !pointer.inside;
    if (!demo) return pointer;
    const wide = stage.clientWidth > stage.clientHeight;
    return {
      ...pointer,
      inside: true,
      hint: true,
      cx: stage.clientWidth * (wide ? 0.9 : 0.5),
      cy: stage.clientHeight * (wide ? 0.46 : 0.84),
    };
  }

  // Момент истории, в котором стадия интерьера стоит целиком (для кликов по этапам в карточке)
  const STAGE_AT = [0.05, 0.36, 0.64, 0.96];
  const stageTime = (i) => P.fitout[0] + STAGE_AT[i] * (P.fitout[1] - P.fitout[0]);

  let lastP = -1;
  // до конца параллельной сборки шейдеров тикер не рисует: иначе первый кадр соберёт их синхронно
  let glReady = false;
  gsap.ticker.add((time) => {
    if (!visible || !glReady) return;
    const p = tl.time();
    // В hero контейнер покачивается на стропах и следит за курсором, поэтому кадр рисуется постоянно;
    // дальше рендерим только при изменении прокрутки.
    pointer.x += (pointer.tx - pointer.x) * 0.06;
    pointer.y += (pointer.ty - pointer.y) * 0.06;
    // На площадке тоже живое: облака, птицы и рябь на воде
    const idle = !reduced && (p < P.descend[1] || (p >= P.sceneCity - 0.3 && p < P.sceneInterior));
    // В интерьере кадр перерисовывается, когда двигается курсор (линза и взгляд по сторонам)
    const look =
      p >= P.sceneInterior &&
      (pointer.moved || Math.abs(pointer.tx - pointer.x) > 0.002 || (lensDemoAt >= 0 && time - lensDemoAt < LENS_DEMO + 0.1));
    pointer.moved = false;
    if (p !== lastP || dirty || idle || look) {
      render(time);
      lastP = p;
      dirty = false;
    }
  });

  layout();
  // Шейдеры собираются параллельно (KHR_parallel_shader_compile), а не одной длинной задачей в первом кадре;
  // первый кадр рисует тикер, когда сборка закончена
  const compiled = renderer
    .compileAsync(story.scene, story.camera)
    .catch(() => {})
    .then(() => {
      glReady = true;
      dirty = true;
    });
  // страховка: если сборка шейдеров не отчиталась, через 8 с рисуем как есть (как и таймаут прелоадера)
  setTimeout(() => {
    glReady = true;
    dirty = true;
  }, 8000);
  // Раскрытие ждёт только шейдеры первого кадра: фото нужны позже (проём контейнера, стройка)
  const ready = compiled;

  return {
    layout,
    scrollFor,
    timeline: tl,
    trigger,
    renderer,
    ready,
    portalInfo: () => portalRect,
    stageTime,
  };
}
