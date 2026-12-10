'use strict';
(() => {
  const root = document.documentElement;
  const storageKey = 'botforge-theme';
  const themes = ['system','dark','light','midnight','ocean','forest','sunset','lavender','graphite','paper','rose'];
  const labels = {system:'System',dark:'Dark',light:'Light',midnight:'Midnight',ocean:'Ocean',forest:'Forest',sunset:'Sunset',lavender:'Lavender',graphite:'Graphite',paper:'Paper',rose:'Rose'};
  const media = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)');
  const read = () => { try { return localStorage.getItem(storageKey) || 'system'; } catch (_) { return 'system'; } };
  let selected = read();
  if (!themes.includes(selected)) selected = 'system';
  function apply() {
    const resolved = selected === 'system' ? (media && media.matches ? 'light' : 'dark') : selected;
    root.dataset.theme = resolved;
    root.dataset.themePreference = selected;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = getComputedStyle(root).getPropertyValue('--bg').trim() || '#101827';
  }
  const wrapper = document.createElement('div');
  wrapper.className = 'theme-picker';
  wrapper.innerHTML = '<label for="botforge-theme-select">Theme</label><select id="botforge-theme-select" aria-label="Choose appearance theme"></select>';
  const select = wrapper.querySelector('select');
  themes.forEach(theme => {
    const option = document.createElement('option');
    option.value = theme;
    option.textContent = labels[theme];
    select.appendChild(option);
  });
  select.value = selected;
  select.addEventListener('change', () => {
    selected = themes.includes(select.value) ? select.value : 'system';
    try { localStorage.setItem(storageKey, selected); } catch (_) {}
    apply();
  });
  function mount() { if (!wrapper.isConnected) document.body.appendChild(wrapper); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once:true }); else mount();
  if (media) media.addEventListener ? media.addEventListener('change', () => { if (selected === 'system') apply(); }) : media.addListener(() => { if (selected === 'system') apply(); });
  apply();
})();
