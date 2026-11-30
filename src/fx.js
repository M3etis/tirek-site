import { gsap } from 'gsap';

// Набор символов для скрамбла из того же алфавита, что и текст (кириллица + цифры).
const CHARS = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЭЮЯ0123456789';

// Строки заголовка проявляются через «перебор» символов с горизонтальным сдвигом,
// как текст в референсе, который «сканируется» при въезде.
export function scrambleIn(container, reduced = false) {
  const lines = container.children.length ? [...container.children] : [container];
  lines.forEach((line, li) => {
    const final = line.textContent;
    if (reduced) return;
    const state = { t: 0 };
    gsap.fromTo(
      line,
      { opacity: 0, x: 40, filter: 'blur(6px)' },
      { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.7, delay: li * 0.08, ease: 'power3.out' }
    );
    gsap.to(state, {
      t: 1,
      duration: 0.9,
      delay: li * 0.08,
      ease: 'power2.out',
      onUpdate() {
        const n = Math.floor(final.length * state.t);
        let out = final.slice(0, n);
        for (let i = n; i < final.length; i++) {
          out += final[i] === ' ' ? ' ' : CHARS[(Math.random() * CHARS.length) | 0];
        }
        line.textContent = out;
      },
      onComplete() {
        line.textContent = final;
      },
    });
  });
}

const fmt = new Intl.NumberFormat('ru-RU');

// Счётчик с прокруткой цифр; финальное значение уже лежит в data-count.
export function countUp(el, { duration = 1.6, reduced = false } = {}) {
  const to = Number(el.dataset.count);
  if (reduced) {
    el.textContent = fmt.format(to);
    return;
  }
  const o = { v: 0 };
  gsap.to(o, {
    v: to,
    duration,
    ease: 'power3.out',
    onUpdate: () => (el.textContent = fmt.format(Math.round(o.v))),
  });
}
