import { describe, expect, test } from 'vite-plus/test';
import { page, server } from 'vite-plus/test/browser';
import { emulateMedia } from './browser';

// The second test of each pair relies on the first having run: it proves `setup.browser.ts`
// undid what the first one changed.
describe('emulateMedia', () => {
  test('emulated preferences reach matchMedia', async () => {
    expect(matchMedia('(forced-colors: active)').matches).toBe(false);
    await emulateMedia({ forcedColors: 'active', reducedMotion: 'reduce', colorScheme: 'dark' });
    expect(matchMedia('(forced-colors: active)').matches).toBe(true);
    expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true);
    expect(matchMedia('(prefers-color-scheme: dark)').matches).toBe(true);
  });

  test('setup resets them after the test', () => {
    expect(matchMedia('(forced-colors: active)').matches).toBe(false);
    expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(false);
  });
});

describe('setup resets', () => {
  const html = document.documentElement;
  const before = html.outerHTML.slice(0, html.outerHTML.indexOf('>') + 1);

  test('a test changes <html>, storage and the viewport', async () => {
    html.dir = 'rtl';
    html.classList.add('leaked-theme');
    html.setAttribute('data-color-mode', 'dark');
    html.style.overflow = 'hidden';
    localStorage.setItem('leak', '1');
    await page.viewport(360, 640);
    expect(window.innerWidth).toBe(360);
  });

  test('the next test starts from the original state', () => {
    expect(html.outerHTML.slice(0, html.outerHTML.indexOf('>') + 1)).toBe(before);
    expect(localStorage.length).toBe(0);
    expect(window.innerWidth).toBe(server.config.browser.viewport.width);
  });
});
