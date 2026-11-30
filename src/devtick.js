// Только для разработки: ?tick заменяет rAF таймером, чтобы проверять страницу,
// когда окно браузера не на экране (rAF там стоит на паузе). В продакшен-сборку не попадает.
if (import.meta.env.DEV && location.search.includes('tick')) {
  window.requestAnimationFrame = (f) => setTimeout(() => f(performance.now()), 16);
  window.cancelAnimationFrame = (id) => clearTimeout(id);
}
