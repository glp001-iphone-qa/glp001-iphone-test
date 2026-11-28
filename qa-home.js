/* Preview appearance only. Reader records, notes and private content are untouched. */
(() => {
  'use strict';
  const key = 'glp001.home.theme';
  const button = document.getElementById('home-theme');
  let theme = window.GLP_APPEARANCE.get();
  function apply() {
    theme = window.GLP_APPEARANCE.get();
    const dark = theme === 'amrit';
    document.documentElement.dataset.theme = theme;
    document.body.dataset.theme = theme;
    button.textContent = dark ? '☀ Day' : '☾ Amrit Vela';
    button.setAttribute('aria-label', dark ? 'Switch to Day appearance' : 'Switch to Amrit Vela appearance');
    button.setAttribute('aria-pressed', String(dark));
    document.querySelector('meta[name="theme-color"]').content = dark ? '#111a2a' : '#f7f2e7';
  }
  button.addEventListener('click', () => {
    window.GLP_APPEARANCE.set(window.GLP_APPEARANCE.get() === 'amrit' ? 'day' : 'amrit');
  });
  window.addEventListener('glp:appearance', apply);
  // A link from any reader opens the tucked-away preview help directly.
  function revealDetails() {
    if (location.hash === '#preview-details') document.getElementById('preview-details').open = true;
  }
  window.addEventListener('hashchange', revealDetails);
  revealDetails();
  apply();
})();
