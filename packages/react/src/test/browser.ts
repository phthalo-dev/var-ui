import { act } from '@testing-library/react';
import { expect, vi } from 'vite-plus/test';
import { cdp, userEvent } from 'vite-plus/test/browser';

/** Shared helpers for `*.browser.test.ts(x)` files (real Chromium). */

/** Resolves after two animation frames (layout + style + top-layer promotion settled). */
export const raf = (): Promise<void> =>
  new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

/**
 * Resolves once every running time-based CSS animation/transition on `el` (and descendants) has
 * finished. Scroll-driven animations (edge fades on a scroller) and infinite loops never finish,
 * so they are skipped, as `useMountedWhileAnimating` does.
 */
export async function settled(el: Element): Promise<void> {
  await raf();
  const timeBased = el
    .getAnimations({ subtree: true })
    .filter(
      (a) =>
        a.timeline === document.timeline && a.effect?.getComputedTiming().iterations !== Infinity,
    );
  await Promise.all(timeBased.map((a) => a.finished.catch(() => {})));
}

/** True when `el` is in the top layer (modal dialog, open popover, fullscreen). */
export const inTopLayer = (el: Element): boolean =>
  el.matches(':modal') || el.matches(':popover-open');

/**
 * Usable viewport edges for `position: fixed` elements, measured, not computed: an invisible
 * `position: fixed; inset: 0` probe shares the containing block of a docked dialog, so "flush
 * with the edge" means "flush with the probe" whatever the scrollbar setup is (classic
 * scrollbars reserve a gutter on Linux/Windows, macOS overlay scrollbars reserve none, and
 * `scrollbar-gutter: stable` keeps it while a modal locks scroll).
 */
export function viewport(): { left: number; right: number; top: number; bottom: number } {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;inset:0;visibility:hidden;pointer-events:none;margin:0;padding:0;border:0;';
  document.body.append(probe);
  const { left, right, top, bottom } = probe.getBoundingClientRect();
  probe.remove();
  return { left, right, top, bottom };
}

/** Diagnostic payload for docking assertions (shown in the failure message, handy on CI). */
export function edgeInfo(el: Element): string {
  const doc = document.documentElement;
  const cs = getComputedStyle(doc);
  return JSON.stringify({
    innerWidth: window.innerWidth,
    clientWidth: doc.clientWidth,
    direction: cs.direction,
    overflow: cs.overflow,
    scrollbarGutter: cs.scrollbarGutter,
    probe: viewport(),
    rect: el.getBoundingClientRect().toJSON(),
  });
}

/**
 * Click the backdrop of a modal `<dialog>`: waits for its enter animation to settle, then clicks
 * the middle of the largest free side of the box (always on-screen and outside the dialog).
 */
export async function clickBackdrop(dialog: HTMLElement): Promise<void> {
  await settled(dialog);
  const rect = dialog.getBoundingClientRect();
  const view = viewport();
  const free = {
    left: rect.left - view.left,
    right: view.right - rect.right,
    top: rect.top,
    bottom: window.innerHeight - rect.bottom,
  };
  const side = (Object.keys(free) as Array<keyof typeof free>).sort(
    (a, b) => free[b] - free[a],
  )[0]!;
  const position = {
    left: { x: -free.left / 2, y: Math.min(40, rect.height / 2) },
    right: { x: rect.width + free.right / 2, y: Math.min(40, rect.height / 2) },
    top: { x: Math.min(40, rect.width / 2), y: -free.top / 2 },
    bottom: { x: Math.min(40, rect.width / 2), y: rect.height + free.bottom / 2 },
  }[side];
  await userEvent.click(dialog, { position, force: true });
}

/**
 * Freeze every running animation on `el` (including its ::backdrop) at `fraction` of its
 * duration. Seeking is deterministic, unlike sleeping a wall-clock time, so these assertions do
 * not depend on how fast the runner paints.
 */
export function freezeAt(el: Element, fraction: number): number {
  const running = el.getAnimations({ subtree: true });
  for (const animation of running) {
    animation.pause();
    const end = Number(animation.effect?.getComputedTiming().endTime ?? 0);
    animation.currentTime = end * fraction;
  }
  return running.length;
}

/** Jump every animation on `el` to its end and let the resulting style change land. */
export async function finishAll(el: Element): Promise<void> {
  for (const animation of el.getAnimations({ subtree: true })) animation.finish();
  await raf();
}

/**
 * Resolves once the closing popups in `els` have finished their exit transition (skipped to the
 * end) and the resulting unmount has landed.
 */
export async function closed(...els: Array<Element | null | undefined>): Promise<void> {
  await raf();
  for (const el of els) if (el) await finishAll(el);
  await raf();
}

/** A CSS colour as sRGBA bytes, resolved by the browser (canvas handles `oklch()` / `color-mix()`). */
export function srgba(color: string): number[] {
  const ctx = document.createElement('canvas').getContext('2d')!;
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, 1, 1);
  return Array.from(ctx.getImageData(0, 0, 1, 1).data);
}

function luminance(color: string): number {
  const [r, g, b] = srgba(color)
    .slice(0, 3)
    .map((v) => {
      const c = v / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
}

/** WCAG contrast ratio of two CSS colours (1 to 21). */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

// The Playwright provider's CDP session; typed loosely because the augmentation is not in this tsconfig.
const cdpSend = (method: string, params: Record<string, unknown>) =>
  (cdp() as unknown as { send: (m: string, p: Record<string, unknown>) => Promise<unknown> }).send(
    method,
    params,
  );

let mediaEmulated = false;

/**
 * Emulate user preference media features for the rest of the test (CSS media queries and
 * `matchMedia` both see them). `setup.browser.ts` resets them after every test.
 */
export async function emulateMedia(media: {
  reducedMotion?: 'reduce' | 'no-preference';
  forcedColors?: 'active' | 'none';
  colorScheme?: 'light' | 'dark';
}): Promise<void> {
  const features = [
    { name: 'prefers-reduced-motion', value: media.reducedMotion },
    { name: 'forced-colors', value: media.forcedColors },
    { name: 'prefers-color-scheme', value: media.colorScheme },
  ].filter((feature) => feature.value !== undefined);
  mediaEmulated = true;
  await cdpSend('Emulation.setEmulatedMedia', { features });
}

/** Undo {@link emulateMedia}. */
export async function resetMedia(): Promise<void> {
  if (!mediaEmulated) return;
  mediaEmulated = false;
  await cdpSend('Emulation.setEmulatedMedia', { features: [] });
}

/**
 * Put `setTimeout`, `clearTimeout` and `performance.now` on a fake clock for the rest of the test, so
 * a delay passes when the test says so, not when a loaded runner gets round to it. Returns
 * `advance(ms)`, which moves the clock, runs the timers that fall due and flushes the React updates
 * they cause. `setup.browser.ts` restores the real clock after every test. Do not wait with
 * `vi.waitFor` on a fake clock: it advances the clock on every retry.
 */
export function fakeClock(): (ms: number) => void {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
  return (ms) => act(() => void vi.advanceTimersByTime(ms));
}

let held: HTMLStyleElement | null = null;

/**
 * Stretch the `slow` motion duration (every native enter/exit transition; also `--test-fx-duration`,
 * which the hook tests' stand-in `.fx` rules use) to ten minutes for the
 * rest of the test, so an assertion made while an animation is "in progress" can never race the
 * wall clock: a loaded runner can spend more than the real 150ms between two awaits, and then the
 * animation is already over. Skip it forward with {@link finishAll} (or {@link freezeAt}) instead
 * of waiting it out, and never call {@link settled} while held (it would wait ten minutes).
 * Released by `releaseMotion()`, which `setup.browser.ts` runs after every test.
 */
export function holdMotion(): void {
  if (held?.isConnected) return;
  held = document.createElement('style');
  held.dataset.testHoldMotion = '';
  held.textContent =
    ':root, :root[class] { --var-ui-duration-slow: 600000ms !important; --test-fx-duration: 600000ms !important; }';
  document.head.append(held);
}

/** Undo {@link holdMotion}. */
export function releaseMotion(): void {
  held?.remove();
  held = null;
}

/**
 * Resolves once `el` has a running finite animation (an enter or exit transition has started),
 * polling per frame up to `timeout`. The platform does not promise that a transition exists after
 * a fixed number of frames, so wait for the condition instead of for a frame count.
 */
export async function animating(el: Element, timeout = 3000): Promise<void> {
  await vi.waitFor(
    () => {
      expect(
        el
          .getAnimations({ subtree: true })
          .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).length,
        'a running enter/exit animation',
      ).toBeGreaterThan(0);
    },
    { timeout, interval: 16 },
  );
}

/**
 * Hover and focus leak between tests in one file (the document is shared and the real pointer stays
 * where the last test left it): park the pointer in the top-left corner.
 */
export async function parkPointer(): Promise<void> {
  const probe = document.createElement('div');
  probe.style.cssText =
    'position:fixed;left:0;top:0;width:2px;height:2px;pointer-events:none;visibility:hidden;';
  document.body.append(probe);
  try {
    await userEvent.hover(probe, { force: true });
  } finally {
    probe.remove();
  }
}
