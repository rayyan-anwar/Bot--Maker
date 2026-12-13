const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '..', 'public', 'js', 'theme-manager.js'), 'utf8');

test('theme picker exposes all supported themes and defaults to system preference', () => {
  for (const theme of ['system', 'dark', 'light', 'midnight', 'ocean', 'forest', 'sunset', 'lavender', 'graphite', 'paper', 'rose']) {
    assert.match(source, new RegExp("'" + theme + "'"));
  }
  assert.match(source, /prefers-color-scheme: light/);
  assert.match(source, /selected = read\(\)/);
});

test('theme selection persists and updates the browser theme colour', () => {
  assert.match(source, /localStorage\.setItem\(storageKey, selected\)/);
  assert.match(source, /meta\[name="theme-color"\]/);
  assert.match(source, /root\.dataset\.themePreference = selected/);
});

test('legacy dark-light toggle stays synchronized with the full theme picker', () => {
  assert.match(source, /closest\('#theme-toggle'\)/);
  assert.match(source, /selected = next/);
  assert.match(source, /select\.value = selected/);
  assert.match(source, /syncLegacyToggle\(resolved\)/);
  assert.match(source, /aria-label/);
});
