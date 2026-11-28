/* Shared appearance for the device preview. This module reads only standalone
 * appearance preferences. It never reads or writes learning or private data. */
(() => {
  'use strict';
  const KEY = 'glp001.home.theme';
  const LEGACY_KEY = 'glp001.nitnem.appearance.v1';
  const valid = value => value === 'day' || value === 'amrit' || value === 'system';
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  let choice = 'amrit';
  try {
    const saved = localStorage.getItem(KEY);
    if (valid(saved)) choice = saved;
    else {
      const legacy = localStorage.getItem(LEGACY_KEY);
      // The old Nitnem "system" value was also written automatically as a
      // migration sentinel; it is not evidence of an explicit user choice.
      if (legacy === 'day' || legacy === 'amrit') choice = legacy;
    }
  } catch (_) {}
  const get = () => choice === 'system' ? (media.matches ? 'amrit' : 'day') : choice;
  const preference = () => choice;
  const byId = id => document.getElementById(id);

  function render() {
    const theme = get(), dark = theme === 'amrit';
    const root = document.documentElement;
    root.dataset.previewTheme = theme;
    root.dataset.theme = root.dataset.previewPage === 'source' ? (dark ? 'dark' : 'light') : theme;
    if (root.dataset.previewPage === 'lesson') root.dataset.environment = theme;
    root.style.colorScheme = dark ? 'dark' : 'light';
    if (document.body) document.body.dataset.theme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = dark ? '#111a2a' : '#f7f2e7';
    const scheme = document.querySelector('meta[name="color-scheme"]');
    if (scheme) scheme.content = dark ? 'dark' : 'light';
    document.querySelectorAll('[data-appearance]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.appearance === theme));
    });
    document.querySelectorAll('[data-appearance-theme]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.appearanceTheme === choice));
    });
    for (const id of ['theme', 'set-theme', 'sk-theme']) {
      const select = byId(id);
      if (select) select.value = theme;
    }
    document.querySelectorAll('[data-preview-appearance-toggle]').forEach(button => {
      button.textContent = dark ? '☀ Day' : '☾ Amrit Vela';
      button.setAttribute('aria-label', dark ? 'Switch to Day appearance' : 'Switch to Amrit Vela appearance');
      button.setAttribute('aria-pressed', String(dark));
    });
    return theme;
  }

  function notify(saved) {
    window.dispatchEvent(new CustomEvent('glp:appearance', {
      detail: {theme: get(), preference: choice, saved}
    }));
  }

  function set(value, {silent = false} = {}) {
    if (!valid(value)) return false;
    choice = value;
    let saved = true;
    try { localStorage.setItem(KEY, value); } catch (_) { saved = false; }
    render();
    notify(saved);
    const status = byId('appearance-status');
    if (status && !silent) {
      status.textContent = (get() === 'amrit' ? 'Dark' : 'Light') + ' mode is on.' +
        (saved ? '' : ' This browser cannot save your choice for next time.');
    }
    return saved;
  }

  // A learning record may retain its old theme for a faithful backup. It cannot
  // replace the shared preference or the preview's deliberate dark default.
  function adoptLegacy() { return get(); }

  window.GLP_APPEARANCE = Object.freeze({
    previewShared: true, get, preference, set, adoptLegacy, refresh: render
  });
  render();
  function connect() {
    render();
    document.querySelectorAll('[data-preview-appearance-toggle]').forEach(button => {
      button.addEventListener('click', () => set(get() === 'amrit' ? 'day' : 'amrit'));
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', connect, {once: true});
  else connect();
  const followSystem = () => {
    if (choice === 'system') { render(); notify(undefined); }
  };
  if (media.addEventListener) media.addEventListener('change', followSystem);
  else if (media.addListener) media.addListener(followSystem);
  window.addEventListener('storage', event => {
    if (event.key !== KEY && event.key !== null) return;
    if (event.key === KEY && event.newValue !== null && !valid(event.newValue)) return;
    choice = event.key === KEY && valid(event.newValue) ? event.newValue : 'amrit';
    render();
    notify(undefined);
  });
})();
