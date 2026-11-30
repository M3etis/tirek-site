import { P, TOTAL } from './phases.js';
import { form as FORM } from './content.js';

const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

// Шапка, навигация, мобильное меню и форма заявки.
export function initChrome({ lenis, story }) {
  const header = $('[data-header]');
  const navLinks = $$('[data-nav] [data-nav-link]');
  const burger = $('[data-burger]');
  const menu = $('[data-menu]');
  const modal = $('[data-modal]');

  /* ---------- Тема шапки и активный пункт ---------- */
  let storyDark = false;
  let sectionDark = false;
  const apply = () => header.classList.toggle('header--on-dark', storyDark || sectionDark);

  function setActive(id) {
    navLinks.forEach((a) => {
      const on = a.dataset.navLink === id;
      a.classList.toggle('nav__link--active', on);
      if (on) a.setAttribute('aria-current', 'true');
      else a.removeAttribute('aria-current');
    });
  }

  window.addEventListener('header-theme', (e) => {
    sectionDark = e.detail.dark;
    apply();
  });

  // Секции после истории: какая пересекает середину экрана. У пиннутой секции
  // прямоугольник во время пина стоит на месте, поэтому «Услуги» подсвечиваются весь пин.
  const groups = [
    ['fleet', $('[data-lifting]')],
    ['fleet', $('[data-fleet]')],
    [null, $('[data-numbers]')],
    ['services', $('[data-services]')],
    ['contact', $('[data-cta]')],
  ];
  function onScroll() {
    if (story.trigger.isActive) {
      const p = story.trigger.progress * TOTAL;
      storyDark = (p >= P.doors[0] + 0.3 && p < P.sceneCity) || (p >= P.sceneCity && p < P.sceneInterior);
      apply();
      setActive(p < P.track[0] - 0.4 ? 'top' : p < P.sceneCity ? 'about' : 'project');
      return;
    }
    if (storyDark) {
      storyDark = false;
      apply();
    }
    const mid = window.innerHeight / 2;
    if (window.scrollY < story.trigger.start + 10) return setActive('top');
    const hit = groups.find(([, el]) => {
      const r = el.getBoundingClientRect();
      return r.top <= mid && r.bottom >= mid;
    });
    setActive(hit ? hit[0] : null);
  }
  lenis.on('scroll', onScroll);

  /* ---------- Навигация по якорям ---------- */
  function targetFor(id) {
    if (id === 'top') return 0;
    if (id === 'about') return story.scrollFor(P.track[0] + 0.15);
    if (id === 'project') return story.scrollFor(P.build[0] + 1.2);
    const el = document.getElementById(id);
    if (!el) return null;
    // У пиннутого элемента берём начало его пин-спейсера
    const box = el.parentElement.classList.contains('pin-spacer') ? el.parentElement : el;
    return box.getBoundingClientRect().top + window.scrollY;
  }

  $$('[data-nav-link]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.dataset.navLink;
      const y = targetFor(id);
      if (y == null) return;
      e.preventDefault();
      closeMenu();
      lenis.scrollTo(y, { duration: 1.6 });
      history.replaceState(null, '', id === 'top' ? location.pathname : `#${id}`);
    });
  });

  /* ---------- Этапы отделки в карточке интерьера: клик прокручивает к стадии ---------- */
  document.querySelectorAll('[data-fitout-goto]').forEach((b) =>
    b.addEventListener('click', () => lenis.scrollTo(story.scrollFor(story.stageTime(+b.dataset.fitoutGoto)), { duration: 1.4 }))
  );

  /* ---------- Мобильное меню ---------- */
  function openMenu() {
    menu.hidden = false;
    burger.setAttribute('aria-expanded', 'true');
    burger.classList.add('burger--open');
    lenis.stop();
    $('[data-nav-link]', menu)?.focus();
  }
  function closeMenu() {
    if (menu.hidden) return;
    menu.hidden = true;
    burger.setAttribute('aria-expanded', 'false');
    burger.classList.remove('burger--open');
    lenis.start();
    burger.focus();
  }
  burger.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });

  /* ---------- Форма заявки ---------- */
  const formEl = $('[data-form]');
  const status = $('[data-form-status]');
  const submit = $('[data-form-submit]');
  const phone = $('[data-phone]');
  let opener = null;

  $$('[data-open-form]').forEach((b) =>
    b.addEventListener('click', () => {
      opener = b;
      if (!menu.hidden) {
        menu.hidden = true;
        burger.setAttribute('aria-expanded', 'false');
        burger.classList.remove('burger--open');
      }
      resetForm();
      modal.showModal();
      lenis.stop();
      $('input[name="name"]', modal).focus();
    })
  );
  $('[data-close-form]').addEventListener('click', () => modal.close());
  modal.addEventListener('close', () => {
    lenis.start();
    opener && opener.focus();
  });
  modal.addEventListener('click', (e) => {
    if (e.target === modal) modal.close();
  });

  // Выбор типа работ: состояние выбранной плашки — модификатор
  formEl.addEventListener('change', (e) => {
    if (e.target.name !== 'type') return;
    $$('[data-choice]', formEl).forEach((l) => l.classList.toggle('choices__item--checked', l.contains(e.target)));
  });

  // Телефон: минимум 11 цифр (казахстанский номер с кодом страны)
  phone.addEventListener('input', () => {
    const digits = phone.value.replace(/\D/g, '').length;
    phone.setCustomValidity(digits >= 11 ? '' : 'Нужен номер из 11 цифр');
  });

  function markField(input, valid) {
    const field = input.closest('[data-field]');
    input.classList.toggle('field__input--invalid', !valid);
    $('[data-field-error]', field)?.classList.toggle('field__error--visible', !valid);
    input.setAttribute('aria-invalid', String(!valid));
  }

  function resetForm() {
    status.textContent = '';
    status.className = 'modal__status';
    submit.disabled = false;
    submit.textContent = FORM.submit;
    $$('input[required]', formEl).forEach((i) => markField(i, true));
  }

  function validate() {
    phone.dispatchEvent(new Event('input'));
    let first = null;
    $$('input[required]', formEl).forEach((input) => {
      const valid = input.checkValidity();
      markField(input, valid);
      if (!valid && !first) first = input;
    });
    first && first.focus();
    return !first;
  }

  formEl.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!validate()) {
      status.textContent = FORM.error;
      status.className = 'modal__status modal__status--error';
      return;
    }
    submit.disabled = true;
    submit.textContent = FORM.sending;
    status.textContent = '';
    // Бэкенда у концепта нет: имитируем отправку и показываем подтверждение.
    setTimeout(() => {
      status.textContent = FORM.success;
      status.className = 'modal__status modal__status--ok';
      submit.textContent = 'Готово';
      formEl.reset();
      $$('[data-choice]', formEl).forEach((l, i) => l.classList.toggle('choices__item--checked', i === 0));
    }, 900);
  });

  return { onStory: onScroll };
}
