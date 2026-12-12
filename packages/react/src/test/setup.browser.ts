import { afterEach, beforeEach, vi } from 'vite-plus/test';
import { page, server } from 'vite-plus/test/browser';
import { cleanup } from '@testing-library/react';
import { defaultTheme } from '@var-ui/core/register-default-theme';
import '@var-ui/core/styles';
import { parkPointer, releaseMotion, resetMedia } from './browser';

// Real browser: React's `act` environment must be off, RTL's wrappers handle flushing.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = false;

// Minimal reset so top-layer geometry is predictable: no body margin, border-box sizing.
const reset = document.createElement('style');
reset.dataset.testReset = '';
reset.textContent = `
  *, *::before, *::after { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; }
  dialog { margin: 0; }
  dialog:modal { margin: auto; }
`;
document.head.append(reset);

// Every test runs on a themed document, as an app does: the core styles read theme tokens from
// `<html>`, and without the theme class they resolve to their `@property` initial values (0px text).
document.documentElement.classList.add(defaultTheme.className);

const { width, height } = server.config.browser.viewport;
const roots = [document.documentElement, document.body];
let rootAttributes: Array<Array<[string, string]>> = [];

// `<html>` and `<body>` attributes (theme class, `style`, `dir`, `data-color-mode`) as the test
// found them, so a test or provider that sets one cannot leak it into the next test.
beforeEach(() => {
  rootAttributes = roots.map((el) => [...el.attributes].map((a) => [a.name, a.value]));
});

/**
 * Move focus, and the sequential focus navigation starting point, back to the top of `<body>`.
 * A click sets the starting point to the clicked node even when the click does not move focus (a
 * button that keeps focus in a field), so without this the next test's first Tab would start from
 * wherever the last test clicked.
 */
function resetFocusStart() {
  document.body.tabIndex = -1;
  document.body.focus();
  document.body.blur();
  document.body.removeAttribute('tabindex');
}

// The document is shared by every test in a file: remove what the last one left (open popovers and
// dialogs leave the top layer), then restore the roots, storage, viewport, emulated media, held
// motion, real timers and pointer position.
afterEach(async () => {
  vi.useRealTimers();
  for (const el of document.querySelectorAll<HTMLElement>('[popover]:popover-open'))
    el.hidePopover();
  for (const el of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) el.close();
  cleanup();
  document.body.innerHTML = '';
  resetFocusStart();
  roots.forEach((el, i) => {
    for (const name of el.getAttributeNames()) el.removeAttribute(name);
    for (const [name, value] of rootAttributes[i] ?? []) el.setAttribute(name, value);
  });
  localStorage.clear();
  releaseMotion();
  await resetMedia();
  if (window.innerWidth !== width || window.innerHeight !== height)
    await page.viewport(width, height);
  await parkPointer();
});
