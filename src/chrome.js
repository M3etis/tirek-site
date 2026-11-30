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
  const headerCta = $('.header__cta', header);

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
      headerCta.classList.remove('header__cta--hidden');
      return;
    }
    if (storyDark) {
      storyDark = false;
      apply();
    }
    const mid = window.innerHeight / 2;
    if (window.scrollY < story.trigger.start + 10) {
      headerCta.classList.remove('header__cta--hidden');
      return setActive('top');
    }
    const hit = groups.find(([, el]) => {
      const r = el.getBoundingClientRect();
      return r.top <= mid && r.bottom >= mid;
    });
    setActive(hit ? hit[0] : null);
    headerCta.classList.toggle('header__cta--hidden', hit?.[0] === 'contact');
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

  // Фокус переезжает к цели перехода, чтобы следующий Tab шёл оттуда, а не из шапки
  function focusTarget(id) {
    const el = id !== 'top' && document.getElementById(id);
    if (!el) return;
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }

  $$('[data-nav-link]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.dataset.navLink;
      const y = targetFor(id);
      if (y == null) return;
      e.preventDefault();
      const fromMenu = !menu.hidden;
      hideMenu();
      lenis.scrollTo(y, { duration: 1.6 });
      history.replaceState(null, '', id === 'top' ? location.pathname : `#${id}`);
      // с клавиатуры (detail 0) и из меню фокус идёт к секции; клик мышью фокус не трогает
      if (e.detail === 0 || fromMenu) focusTarget(id);
    });
  });

  // Заход по ссылке с якорем: сразу ставим страницу на секцию (вызывается после раскрытия)
  function scrollToHash() {
    const id = decodeURIComponent(location.hash.slice(1));
    if (!id) return;
    const y = targetFor(id);
    if (y == null) return;
    lenis.scrollTo(y, { immediate: true, force: true });
  }

  /* ---------- Этапы отделки в карточке интерьера: клик прокручивает к стадии ---------- */
  document.querySelectorAll('[data-fitout-goto]').forEach((b) =>
    b.addEventListener('click', () => lenis.scrollTo(story.scrollFor(story.stageTime(+b.dataset.fitoutGoto)), { duration: 1.4 }))
  );

  /* ---------- Мобильное меню ---------- */
  // Пока меню открыто, контент под ним недоступен с клавиатуры: Tab ходит по шапке и меню
  const behindMenu = [$('main'), $('[data-cta]')];
  // у меню своя крупная кнопка заявки: кнопку шапки (headerCta) на это время прячем, чтобы не было двух одинаковых
  function openMenu() {
    menu.hidden = false;
    headerCta.hidden = true;
    burger.setAttribute('aria-expanded', 'true');
    burger.classList.add('burger--open');
    behindMenu.forEach((el) => (el.inert = true));
    lenis.stop();
    $('[data-nav-link]', menu)?.focus();
  }
  // Скрыть без возврата фокуса: для переходов по меню и открытия формы
  function hideMenu() {
    if (menu.hidden) return false;
    menu.hidden = true;
    headerCta.hidden = false;
    burger.setAttribute('aria-expanded', 'false');
    burger.classList.remove('burger--open');
    behindMenu.forEach((el) => (el.inert = false));
    lenis.start();
    return true;
  }
  function closeMenu() {
    if (hideMenu()) burger.focus();
  }
  burger.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') closeMenu();
  });
  // Шире 900px бургера нет: открытое меню закрываем, иначе страница останется заблокированной
  window.matchMedia('(min-width: 901px)').addEventListener('change', (e) => e.matches && hideMenu());

  /* ---------- Форма заявки ---------- */
  const formEl = $('[data-form]');
  const status = $('[data-form-status]');
  const submit = $('[data-form-submit]');
  const phone = $('[data-phone]');
  let opener = null;
  // заявка ушла: кнопка отправки работает как «Закрыть»
  let sent = false;

  $$('[data-open-form]').forEach((b) =>
    b.addEventListener('click', () => {
      // кнопка из меню после закрытия формы будет скрыта: фокус вернётся на бургер
      opener = hideMenu() ? burger : b;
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

  // Телефон: 11 цифр с кодом страны. Маска +7 XXX XXX XX XX, «8» в начале считаем кодом +7.
  // При удалении не переформатируем, иначе Backspace по пробелу ничего не стирает.
  function formatPhone(value) {
    let d = value.replace(/\D/g, '');
    if (!d) return '';
    // после кода +7 не бывает 0–2: «701…» и «7172…» набраны без кода страны (мобильный и городской КЗ)
    if (d[0] === '8') d = `7${d.slice(1)}`;
    else if (d[0] !== '7' || /[0-2]/.test(d[1] ?? '')) d = `7${d}`;
    d = d.slice(0, 11);
    const parts = [d.slice(1, 4), d.slice(4, 7), d.slice(7, 9), d.slice(9, 11)].filter(Boolean);
    return `+7 ${parts.join(' ')}`.trim();
  }
  phone.addEventListener('input', (e) => {
    if (!e.inputType?.startsWith('delete')) phone.value = formatPhone(phone.value);
    const digits = phone.value.replace(/\D/g, '').length;
    phone.setCustomValidity(digits === 11 ? '' : FORM.phoneError);
  });

  function markField(input, valid) {
    const field = input.closest('[data-field]');
    const error = $('[data-field-error]', field);
    input.classList.toggle('field__input--invalid', !valid);
    error?.classList.toggle('field__error--visible', !valid);
    input.setAttribute('aria-invalid', String(!valid));
    // текст ошибки зачитывается вместе с полем, только пока ошибка есть
    if (error && !valid) input.setAttribute('aria-describedby', error.id);
    else input.removeAttribute('aria-describedby');
  }

  function clearStatus() {
    status.textContent = '';
    status.className = 'modal__status';
  }

  function resetForm() {
    clearStatus();
    sent = false;
    submit.disabled = false;
    submit.textContent = FORM.submit;
    $$('input[required]', formEl).forEach((i) => markField(i, true));
  }

  // Исправленное поле сразу снимает ошибку, а не ждёт следующей отправки; общая ошибка уходит вместе с последней.
  // После отправки новый ввод возвращает форму к новой заявке.
  formEl.addEventListener('input', (e) => {
    const input = e.target;
    if (input.getAttribute('aria-invalid') === 'true' && input.checkValidity()) {
      markField(input, true);
      if (!$('[aria-invalid="true"]', formEl)) clearStatus();
    }
    if (sent) {
      sent = false;
      clearStatus();
      submit.textContent = FORM.submit;
    }
  });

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
    if (sent) return modal.close();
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
      formEl.reset();
      $$('[data-choice]', formEl).forEach((l, i) => l.classList.toggle('choices__item--checked', i === 0));
      // Вместо выключенной «Готово» понятный следующий шаг. Фокус, потерянный на выключенной кнопке, возвращаем на неё
      sent = true;
      submit.disabled = false;
      submit.textContent = 'Закрыть';
      submit.focus();
    }, 900);
  });

  return { onStory: onScroll, scrollToHash };
}
