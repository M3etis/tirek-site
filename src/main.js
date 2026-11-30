import './devtick.js';
import '@fontsource/unbounded/cyrillic-500.css';
import '@fontsource/unbounded/cyrillic-800.css';
import '@fontsource/unbounded/latin-500.css';
import '@fontsource/unbounded/latin-800.css';
import '@fontsource/fira-sans-extra-condensed/cyrillic-800.css';
import '@fontsource/fira-sans-extra-condensed/cyrillic-900.css';
import '@fontsource/fira-sans-extra-condensed/latin-800.css';
import '@fontsource/fira-sans-extra-condensed/latin-900.css';
import '@fontsource-variable/onest';
import '@fontsource/ibm-plex-mono/cyrillic-400.css';
import '@fontsource/ibm-plex-mono/cyrillic-500.css';
import '@fontsource/ibm-plex-mono/latin-400.css';
import '@fontsource/ibm-plex-mono/latin-500.css';
import './styles/base.css';
import './styles/chrome.css';
import './styles/story.css';
import './styles/sections.css';

import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import {
  preloaderTpl,
  headerTpl,
  storyTpl,
  liftingTpl,
  fleetTpl,
  numbersTpl,
  servicesTpl,
  ctaTpl,
  formTpl,
} from './templates.js';
import { initStory } from './story.js';
import { initSections } from './sections.js';
import { initChrome } from './chrome.js';

gsap.registerPlugin(ScrollTrigger);
// Скрытие адресной строки на телефоне меняет высоту: не пересчитываем пины посреди скролла
ScrollTrigger.config({ ignoreMobileResize: true });
let lenis = null;

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const app = document.getElementById('app');
app.innerHTML = `
  ${preloaderTpl()}
  ${headerTpl()}
  <main id="main">
    ${storyTpl()}
    ${liftingTpl()}
    ${fleetTpl()}
    ${numbersTpl()}
    ${servicesTpl()}
  </main>
  ${ctaTpl()}
  ${formTpl()}
`;

const $ = (s) => document.querySelector(s);
const countEl = $('[data-preloader-count]');
const barEl = $('[data-preloader-bar]');
const rig = $('[data-preloader-rig]');
const loader = { v: 0, target: 0 };

function setLoad(v) {
  loader.target = Math.max(loader.target, v);
}

// Крюк опускает логотип к центру по мере загрузки; на 100% колбэк снимается,
// чтобы не перетирать трансформ, который дальше анимирует раскрытие.
function tickLoader() {
  loader.v += (loader.target - loader.v) * 0.15;
  if (loader.target - loader.v < 0.002) loader.v = loader.target;
  countEl.textContent = Math.round(loader.v * 100);
  barEl.style.transform = `scaleX(${loader.v})`;
  setRigYPercent(-100 + loader.v * 100);
  setRigY(loader.v * 0.42 * window.innerHeight);
  if (loader.v >= 1) gsap.ticker.remove(tickLoader);
}
gsap.set(rig, { xPercent: -50, yPercent: -100 });
// quickSetter пишет в кэш трансформа gsap: без нового твина и getComputedStyle в каждом кадре прелоадера
const setRigYPercent = gsap.quickSetter(rig, 'yPercent');
const setRigY = gsap.quickSetter(rig, 'y', 'px');
gsap.ticker.add(tickLoader);

// Кадр или таймаут: в фоновой вкладке rAF стоит, а загрузка не должна зависать
const nextFrame = () =>
  new Promise((r) => {
    const t = setTimeout(r, 50);
    requestAnimationFrame(() => {
      clearTimeout(t);
      r();
    });
  });

async function boot() {
  setLoad(0.08);
  const families = [
    '800 64px Unbounded',
    '500 20px Unbounded',
    '800 40px "Fira Sans Extra Condensed"',
    '900 40px "Fira Sans Extra Condensed"',
    '400 16px "Onest Variable"',
    '400 12px "IBM Plex Mono"',
  ];
  let done = 0;
  await Promise.all(
    families.map((f) =>
      document.fonts.load(f, 'ТІРЕК абв').then(() => {
        done++;
        setLoad(0.08 + (done / families.length) * 0.37);
      })
    )
  ).catch(() => {});
  await nextFrame();

  // Lenis + ScrollTrigger на одном тикере
  lenis = new Lenis({ lerp: reduced ? 1 : 0.1, wheelMultiplier: 0.9, smoothWheel: !reduced });
  lenis.stop();
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  window.scrollTo(0, 0);

  setLoad(0.55);
  await nextFrame();
  let chrome = null;
  if (import.meta.env.DEV && location.search.includes('fail3d')) throw new Error('Проверка состояния ошибки 3D');
  const story = await initStory({ reduced, onProgress: (p) => chrome && chrome.onStory(p) });
  setLoad(0.7);
  // Первый фотокадр башни нужен до раскрытия: он же виден в проёме контейнера
  await Promise.race([story.ready, new Promise((r) => setTimeout(r, 8000))]);
  setLoad(0.85);
  await nextFrame();
  const sections = initSections({ reduced, story });
  chrome = initChrome({ lenis, story, reduced });
  setLoad(1);

  ScrollTrigger.refresh();
  await new Promise((r) => {
    const check = () => (loader.v >= 0.999 ? r() : setTimeout(check, 30));
    check();
  });
  revealSite(lenis, story, chrome);
  if (import.meta.env.DEV) window.__tirek = { lenis, story, ScrollTrigger };

  // На телефонах скрытие адресной строки шлёт resize посреди скролла: пересчитываем только при смене ширины
  let rt;
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (window.innerWidth === lastW) return;
    lastW = window.innerWidth;
    clearTimeout(rt);
    rt = setTimeout(() => {
      ScrollTrigger.refresh();
      story.layout();
      sections.refresh();
    }, 150);
  });
  return { lenis, story, sections };
}

function revealSite(lenis, story, chrome) {
  // метка для замеров: момент, когда прелоадер начинает уходить
  performance.mark('tirek:reveal');
  const pre = $('[data-preloader]');
  $('[data-preloader-status]').textContent = 'Загружено';
  // сцена истории видна с началом раскрытия (до этого она скрыта под прелоадером, см. story__stage--boot)
  $('[data-stage]').classList.remove('story__stage--boot');
  const unlock = () => {
    document.body.classList.remove('page--loading');
    lenis.start();
  };
  const tl = gsap.timeline({ onComplete: () => pre.remove() });
  // Скролл открывается, как только шторка прелоадера ушла наполовину, не дожидаясь появления заголовка
  tl.call(unlock, null, 1.3);
  tl.to(rig, { y: () => -window.innerHeight * 0.75, duration: 1.0, ease: 'power3.in' }, 0.25);
  tl.to('[data-preloader-fade]', { opacity: 0, duration: 0.4 }, 0.2);
  tl.to(pre, { clipPath: 'inset(0 0 100% 0)', duration: 1.0, ease: 'power4.inOut' }, 0.9);
  tl.from('[data-letter]', { yPercent: 40, opacity: 0, duration: 1.1, stagger: 0.05, ease: 'power3.out' }, 1.3);
  tl.from('[data-hero-sub]', { opacity: 0, letterSpacing: '1em', duration: 1.2, ease: 'power3.out' }, 1.45);
  // Скролл открывается раньше, чем доиграет появление заголовка: если страницу уже прокрутили,
  // заголовок возвращается в состояние из таймлайна истории (иначе буквы остаются поверх сцен)
  tl.call(() => {
    const t = story.timeline.time();
    if (t > 0) story.timeline.time(0, true).time(t, true);
  });
  tl.from('[data-header]', { yPercent: -100, duration: 0.8, ease: 'power3.out' }, 1.5);
  // Без анимации (reduced motion) и при заходе по ссылке с якорем заставку не показываем:
  // таймлайн доигрывается сразу, вместе с колбэками, и страница встаёт на нужную секцию
  if (reduced || location.hash) {
    tl.progress(1);
    chrome.scrollToHash();
  }
}

// Состояние ошибки: если WebGL недоступен или загрузка упала, говорим об этом прямо и открываем страницу без 3D.
boot().catch((err) => {
  console.error(err);
  const status = $('[data-preloader-status]');
  status.textContent = 'Не удалось запустить 3D-сцену. Страница открыта без анимации.';
  status.classList.remove('visually-hidden');
  status.classList.add('preloader__error');
  gsap.ticker.remove(tickLoader);
  setTimeout(() => {
    $('[data-preloader]')?.remove();
    document.body.classList.remove('page--loading');
    // Lenis мог остаться остановленным: возвращаем обычный скролл
    if (lenis) lenis.destroy();
    document.documentElement.classList.remove('lenis', 'lenis-stopped');
  }, 2600);
});

