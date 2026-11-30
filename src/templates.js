import * as C from './content.js';
import {
  logo,
  preloaderHook,
  beamBlueprint,
  craneBlueprint,
  hookBlock,
  towerFrame,
  astanaSkyline,
  beamGlyph,
} from './svg.js';

const lines = (arr, cls) => arr.map((l) => `<span class="${cls}">${l}</span>`).join('');
// Первая строка контрастная, остальные приглушённые (как в референсе)
const dimLines = (arr, cls) => arr.map((l, i) => `<span class="${cls}${i ? ` ${cls}--dim` : ''}">${l}</span>`).join('');
const specs = (rows, mod) =>
  `<dl class="specs ${mod}">${rows.map(([k, v]) => `<div class="specs__row"><dt class="specs__key">${k}</dt><dd class="specs__value">${v}</dd></div>`).join('')}</dl>`;

export function preloaderTpl() {
  return `
  <div class="preloader" data-preloader role="status" aria-live="polite">
    <div class="preloader__meta" data-preloader-fade>${C.preloader.meta.map((m) => `<span>${m}</span>`).join('')}</div>
    <div class="preloader__rig" data-preloader-rig>
      ${preloaderHook()}
      <div class="preloader__logo">
        ${logo({ className: 'wordmark', accent: 'currentColor' })}
        <span class="preloader__sub">${C.brand.sub}</span>
      </div>
    </div>
    <div class="preloader__count" data-preloader-fade><span data-preloader-count>0</span><sup class="preloader__pct">%</sup></div>
    <div class="preloader__bar" data-preloader-fade><span class="preloader__bar-fill" data-preloader-bar></span></div>
    <span class="visually-hidden" data-preloader-status>Загрузка</span>
  </div>`;
}

export function headerTpl() {
  return `
  <header class="header" data-header>
    <a class="header__logo" href="#top" data-nav-link="top">${logo({ className: 'mark' })}</a>
    <nav class="header__nav" aria-label="Основная навигация" data-nav>
      <ul class="nav">
        ${C.nav
          .map(
            (n) =>
              `<li class="nav__item"><a class="nav__link" href="#${n.id}" data-nav-link="${n.id}">${n.label}</a></li>`
          )
          .join('')}
      </ul>
    </nav>
    <div class="header__cta">
      <button class="button button--dark" type="button" data-open-form>
        Рассчитать смету<span class="button__dot" aria-hidden="true"></span>
      </button>
    </div>
    <div class="header__burger">
      <button class="burger" type="button" aria-expanded="false" aria-controls="mobile-menu" data-burger>
        <span class="burger__line burger__line--top" aria-hidden="true"></span><span class="burger__line burger__line--bottom" aria-hidden="true"></span>
        <span class="visually-hidden">Меню</span>
      </button>
    </div>
  </header>
  <div class="menu" id="mobile-menu" data-menu hidden>
    <ul class="menu__list">
      ${C.nav
        .map((n) => `<li><a class="menu__link" href="#${n.id}" data-nav-link="${n.id}">${n.label}</a></li>`)
        .join('')}
    </ul>
    <button class="button button--accent" type="button" data-open-form>Рассчитать смету</button>
  </div>`;
}

function panelTpl() {
  const p = C.panel;
  const max = Math.max(...p.chart);
  return `
  <div class="panel" data-panel-inner>
    <div class="panel__track" data-track>
      <article class="panel__slide panel__slide--intro" id="about">
        <div class="panel__brand">${logo({ className: 'mark', modifier: 'mark--large mark--light' })}<span>${C.brand.sub}</span></div>
        <h2 class="panel__lead" data-scramble="lead">${dimLines(p.lead, 'panel__lead-line')}</h2>
        <figure class="panel__beam" data-beam>
          <figcaption class="panel__beam-cap"><strong class="panel__beam-code">${p.beam.code}</strong><span>${p.beam.spec}</span></figcaption>
          ${beamBlueprint({ className: 'panel__beam-svg' })}
        </figure>
        <p class="panel__note">${p.beamNote}</p>
      </article>
      <article class="panel__slide panel__slide--trades">
        <h3 class="panel__title" data-scramble="trades">${dimLines(p.tradesTitle, 'panel__title-line')}</h3>
        <ul class="trades">
          ${p.trades
            .map(
              (t, i) => `
            <li class="trades__item trades__item--${i + 1}">
              <span class="trades__n">${t.n}</span>
              <strong class="trades__title">${t.title}</strong>
              <span class="trades__text">${t.text}</span>
            </li>`
            )
            .join('')}
        </ul>
      </article>
      <article class="panel__slide panel__slide--chart">
        <h3 class="panel__title" data-scramble="chart"><span class="panel__title-line">${p.chartTitle}</span></h3>
        <div class="panel__chart"><div class="chart" role="img" aria-label="${p.chartNote}: рост с ${p.chart[0]} до ${p.chart[p.chart.length - 1]}">
          ${p.chart
            .map(
              (v, i) =>
                `<span class="chart__bar${i === p.chart.length - 1 ? ' chart__bar--accent' : ''}" style="--h:${(v / max).toFixed(3)}" data-chart-bar></span>`
            )
            .join('')}
        </div></div>
        <p class="chart__note"><span>${p.chartYears[0]}</span><span>${p.chartNote}</span><span>${p.chartYears[1]}</span></p>
      </article>
      <article class="panel__slide panel__slide--stats">
        <dl class="stats">
          ${p.stats
            .map(
              (s) =>
                `<div class="stats__item"><dt class="stats__label">${s.label}</dt><dd class="stats__value" data-count="${s.value}">0</dd></div>`
            )
            .join('')}
        </dl>
      </article>
      <article class="panel__slide panel__slide--cta">
        <h3 class="panel__cta-title" data-scramble="cta">${dimLines(p.ctaTitle, 'panel__title-line')}</h3>
        <button class="button button--accent" type="button" data-open-form>${p.ctaButton}<span class="button__dot" aria-hidden="true"></span></button>
      </article>
    </div>
    <div class="panel__marquee" aria-hidden="true">
      <div class="marquee" data-marquee>
        ${Array.from({ length: 3 })
          .map(() =>
            p.marquee
              .map(
                (m, i) =>
                  `<span class="marquee__word${i === 1 ? ' marquee__word--outline' : ''}">${m}</span>${beamGlyph({ className: 'marquee__sep' })}`
              )
              .join('')
          )
          .join('')}
      </div>
    </div>
  </div>`;
}

export function storyTpl() {
  const b = C.building;
  const f = C.fitout;
  return `
  <section class="story" id="top" data-story aria-label="История проекта">
    <div class="story__stage story__stage--boot" data-stage>
      <div class="story__horizon" data-horizon aria-hidden="true">${astanaSkyline({ className: 'skyline', windows: false })}</div>
      <canvas class="story__photo" data-photo aria-hidden="true"></canvas>
      <canvas class="story__canvas" data-canvas aria-hidden="true"></canvas>

      <div class="story__layer story__layer--hero" data-hero>
        <div class="hero">
          <h1 class="hero__title">
            <span class="visually-hidden">${C.brand.name}, ${C.brand.sub.toLowerCase()}, ${C.brand.city}</span>
            <span class="hero__word" aria-hidden="true">
              <span class="hero__letter" data-letter>Т</span><span class="hero__slot" data-slot></span><span class="hero__letter" data-letter>Р</span><span class="hero__letter" data-letter>Е</span><span class="hero__letter" data-letter>К</span>
            </span>
          </h1>
          <p class="hero__sub" data-hero-sub aria-hidden="true">${C.brand.sub}</p>
          <p class="hero__aside" data-hero-aside>${C.hero.aside}</p>
          <p class="hero__scroll" data-hero-scroll><span class="hero__scroll-line" aria-hidden="true"></span>${C.hero.scroll}</p>
        </div>
      </div>

      <div class="story__layer story__layer--panel" data-panel>${panelTpl()}</div>

      <div class="story__layer story__layer--build" data-build>
        <div class="build" id="project">
          <div class="build__intro">
            <p class="build__eyebrow">${b.eyebrow}</p>
            <h2 class="build__title" data-scramble="build">${dimLines(b.title, 'build__title-line')}</h2>
            <p class="build__text">${b.text}</p>
          </div>
          <div class="build__meter">
            <p class="build__counter"><span class="build__counter-label">${b.counterLabel}</span><span class="build__digits" data-build-day>001</span></p>
            <p class="build__floor"><span>${b.floorLabel}</span><strong class="build__floor-num" data-build-floor>00</strong><span>/ 15</span></p>
            <div class="build__progress"><span class="build__progress-fill" data-build-progress></span></div>
            <div class="build__cta"><button class="button button--accent button--small" type="button" data-open-form>${b.button}<span class="button__dot" aria-hidden="true"></span></button></div>
          </div>
        </div>
      </div>

      <div class="story__layer story__layer--fitout" data-fitout>
        <div class="hotspots" data-hotspots>
          ${f.hotspots
            .map((list, st) =>
              list
                .map(
                  (h, i) => `<div class="hotspots__item" data-hotspot="${st}" data-hx="${h.x}" data-hy="${h.y}">
                <button class="hotspots__dot" type="button" aria-expanded="false" aria-controls="hotspot-${st}-${i}" data-hotspot-btn><span class="visually-hidden">${h.title}</span></button>
                <span class="hotspots__label" id="hotspot-${st}-${i}" role="tooltip" data-hotspot-label><strong class="hotspots__title">${h.title}</strong><span class="hotspots__text">${h.text}</span></span>
              </div>`
                )
                .join('')
            )
            .join('')}
        </div>
        <aside class="fitout">
          <p class="fitout__eyebrow">${f.eyebrow}</p>
          <h2 class="fitout__title">${lines(f.title, 'fitout__title-line')}</h2>
          <div class="fitout__row">
            <p class="fitout__week"><span class="fitout__week-label">${f.weekLabel}</span><span class="fitout__digits" data-fitout-week>02</span></p>
            <ol class="fitout__stages">
              ${f.stages
                .map(
                  (s, i) =>
                    `<li class="fitout__stage" data-fitout-stage="${i}"><button class="fitout__stage-btn" type="button" data-fitout-goto="${i}">${s}</button></li>`
                )
                .join('')}
            </ol>
          </div>
          <div class="fitout__progress"><span class="fitout__progress-fill" data-fitout-progress></span></div>
        </aside>
      </div>

      <div class="story__flash" data-flash aria-hidden="true"></div>
      <div class="story__vignette" data-vignette aria-hidden="true"></div>
    </div>
  </section>`;
}

export function liftingTpl() {
  const l = C.lifting;
  return `
  <section class="lifting" data-lifting aria-labelledby="lifting-title">
    <div class="lifting__stage" data-lifting-stage>
      <div class="lifting__frame" data-lifting-frame>${towerFrame({ className: 'lifting__frame-svg' })}</div>
      <div class="lifting__band" data-lifting-band aria-hidden="true"></div>
      <div class="lifting__head">
        <p class="lifting__pre">${l.pre}</p>
        <h2 class="lifting__title" id="lifting-title">
          <span class="lifting__title-line lifting__title-line--accent" data-lift-line>${l.title[0]}</span>
          <span class="lifting__title-line" data-lift-line>${l.title[1]}</span>
        </h2>
        <p class="lifting__text">${l.text}</p>
      </div>
      <canvas class="lifting__canvas" data-loader-canvas aria-hidden="true"></canvas>
      <dl class="lifting__stats">
        ${l.stats
          .map(
            (s) =>
              `<div class="lifting__stat" data-lift-stat><dt class="lifting__stat-label">${s.label}</dt><dd class="lifting__stat-value">${s.value}</dd></div>`
          )
          .join('')}
      </dl>
    </div>
  </section>`;
}

export function fleetTpl() {
  const f = C.fleet;
  return `
  <section class="fleet" id="fleet" data-fleet aria-labelledby="fleet-title">
    <div class="fleet__stage" data-fleet-stage>
      <div class="fleet__head">
        <h2 class="fleet__title" id="fleet-title">
          <span class="fleet__title-line" data-fleet-line>${f.title[0]}</span>
          <span class="fleet__title-line fleet__title-line--accent" data-fleet-line>${f.title[1]}</span>
        </h2>
        <p class="fleet__text">${f.text}</p>
      </div>
      <ul class="fleet__list">${f.list.map((x, i) => `<li class="fleet__list-item"><span class="fleet__list-num">0${i + 1}</span>${x}</li>`).join('')}</ul>
      <canvas class="fleet__canvas" data-xray-canvas aria-hidden="true"></canvas>
      <dl class="fleet__stats">
        ${f.stats
          .map(
            (s) => `<div class="fleet__stat${s.accent ? ' fleet__stat--accent' : ''}">
              <dt class="fleet__stat-label">${s.label}</dt>
              <dd class="fleet__stat-value" data-count="${s.value}">0</dd>
            </div>`
          )
          .join('')}
      </dl>
    </div>
  </section>`;
}

export function numbersTpl() {
  const n = C.numbers;
  return `
  <section class="numbers" data-numbers aria-labelledby="numbers-title">
    <div class="numbers__top">
      <h2 class="numbers__big" id="numbers-title">
        <span class="numbers__digits" data-count="${n.big}" data-big>0</span><span class="numbers__plus" aria-hidden="true">+</span>
        <span class="numbers__big-label">${n.bigLabel}</span>
      </h2>
      <dl class="numbers__list" data-number-list>
        ${n.list
          .map(
            (x) => `<div class="numbers__row" data-number-row>
              <dt class="numbers__label">${x.label}</dt>
              <dd class="numbers__value">${x.value}<small class="numbers__unit">${x.unit}</small></dd>
            </div>`
          )
          .join('')}
      </dl>
    </div>
    <div class="numbers__timeline"><ol class="timeline" data-timeline>
      ${n.timeline
        .map(
          (t) => `<li class="timeline__item" data-timeline-item><span class="timeline__year">${t.year}</span><span class="timeline__text">${t.text}</span></li>`
        )
        .join('')}
    </ol></div>
  </section>`;
}

export function servicesTpl() {
  const c = C.concrete;
  const s = C.steel;
  return `
  <section class="services" id="services" data-services aria-label="Услуги">
    <div class="services__track" data-services-track>
      <article class="concrete" data-concrete>
        <h2 class="concrete__title">${c.title.map((t) => `<span class="concrete__title-line" data-concrete-line>${t}</span>`).join('')}</h2>
        <p class="concrete__text">${c.text}</p>
        <figure class="concrete__shot">
          <div class="concrete__frame"><img class="concrete__img" data-tower-shot alt="Заливка перекрытия бетоном по арматурному каркасу" width="720" height="960" /></div>
          <figcaption class="concrete__caption">${c.caption}</figcaption>
        </figure>
        <div class="concrete__specs">${specs(c.specs, 'specs--light')}</div>
      </article>
      <article class="steel" data-steel>
        <div class="steel__drawing" data-steel-drawing>${craneBlueprint({ className: 'steel__crane' })}</div>
        <p class="steel__drawing-cap">${s.drawing}</p>
        <div class="steel__copy">
          <h2 class="steel__title">${s.title.map((t, i) => `<span class="steel__title-line${i === 1 ? ' steel__title-line--outline' : ''}" data-steel-line>${t}</span>`).join('')}</h2>
          <p class="steel__text">${s.text}</p>
          <div class="steel__specs">${specs(s.specs, 'specs--dark')}</div>
        </div>
      </article>
    </div>
  </section>`;
}

export function ctaTpl() {
  const c = C.cta;
  return `
  <footer class="cta" id="contact" data-cta>
    <div class="cta__edge" aria-hidden="true"></div>
    <div class="cta__inner">
      <h2 class="cta__title">
        ${c.title.map((t, i) => `<span class="cta__line${i === c.accentLine ? ' cta__line--light' : ''}" data-cta-line>${t}</span>`).join('')}
      </h2>
      <div class="cta__rig" data-hook>
        ${hookBlock({ className: 'cta__hook' })}
        <div class="cta__tag">
          <button class="tag" type="button" data-open-form>
            <span class="tag__text">${c.button}</span><span class="tag__dot" aria-hidden="true"></span>
          </button>
        </div>
      </div>
      <dl class="cta__meta">
        ${c.meta
          .map(
            (m) =>
              `<div class="cta__meta-item"><dt class="cta__meta-label">${m.label}</dt><dd class="cta__meta-value">${m.href ? `<a class="cta__link" href="${m.href}">${m.value}</a>` : m.value}</dd></div>`
          )
          .join('')}
      </dl>
      <p class="cta__legal">${c.legal}</p>
    </div>
  </footer>`;
}

export function formTpl() {
  const f = C.form;
  return `
  <dialog class="modal" data-modal aria-labelledby="form-title">
    <form class="modal__form" data-form novalidate>
      <div class="modal__head">
        <h2 class="modal__title" id="form-title">${f.title}</h2>
        <button class="modal__close" type="button" data-close-form aria-label="Закрыть форму">
          <svg class="modal__close-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="2"/></svg>
        </button>
      </div>
      <p class="modal__text">${f.text}</p>
      <label class="field" data-field for="f-name"><span class="field__label">${f.fields.name}</span>
        <input class="field__input" id="f-name" name="name" autocomplete="name" required minlength="2" />
        <span class="field__error" id="f-name-error" data-field-error>${f.nameError}</span></label>
      <label class="field" data-field for="f-phone"><span class="field__label">${f.fields.phone}</span>
        <input class="field__input" id="f-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" required data-phone placeholder="+7 7__ ___ __ __" />
        <span class="field__error" id="f-phone-error" data-field-error>${f.phoneError}</span></label>
      <fieldset class="field field--choices"><legend class="field__label">${f.fields.type}</legend>
        <div class="choices">
          ${f.types
            .map(
              (t, i) =>
                `<label class="choices__item${i === 0 ? ' choices__item--checked' : ''}" data-choice><input class="choices__input" type="radio" name="type" value="${t}" ${i === 0 ? 'checked' : ''}/><span class="choices__text">${t}</span></label>`
            )
            .join('')}
        </div>
      </fieldset>
      <label class="field" data-field for="f-message"><span class="field__label">${f.fields.message}</span>
        <textarea class="field__input field__input--area" id="f-message" name="message" rows="3"></textarea></label>
      <p class="modal__status" data-form-status role="status" aria-live="polite"></p>
      <button class="button button--accent button--wide" type="submit" data-form-submit>${f.submit}</button>
    </form>
  </dialog>`;
}
