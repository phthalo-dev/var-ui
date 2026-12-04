import { page } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { Surface } from './Surface';
import { Switch } from './Switch';
import { contrast, srgba } from '../test/browser';
import { renderUI } from '../test/render';

/** The nearest opaque ancestor background. */
function backdrop(el: Element): string {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const bg = getComputedStyle(node).backgroundColor;
    if (srgba(bg)[3] === 255) return bg;
  }
  return getComputedStyle(document.documentElement).backgroundColor;
}

/**
 * The painted shapes of a switch, outermost first: the track, then the thumb on it. They have no
 * accessible identity, so find them as what a user sees, the boxes inside the switch's label that
 * paint a background.
 */
function shapes(name: string): HTMLElement[] {
  const input = page.getByRole('switch', { name }).element() as HTMLInputElement;
  return [...input.labels![0]!.querySelectorAll<HTMLElement>('*')].filter(
    (el) => srgba(getComputedStyle(el).backgroundColor)[3]! > 0,
  );
}

// #292: WCAG 1.4.11 needs 3:1 between the off track and what it sits on, in both modes.
describe.each(['light', 'dark'] as const)('Switch off state (%s)', (mode) => {
  test.each([
    ['on the page', false],
    ['on a Surface card', true],
  ])('the off track has 3:1 against its background %s', (_, onSurface) => {
    const sw = <Switch>Notifications</Switch>;
    renderUI(onSurface ? <Surface>{sw}</Surface> : sw, { colorMode: mode });
    const [track, thumb] = shapes('Notifications');
    expect(thumb, 'a track and a thumb').toBeDefined();
    const trackColor = getComputedStyle(track!).backgroundColor;
    expect(contrast(trackColor, backdrop(track!))).toBeGreaterThanOrEqual(3);
    // The thumb still reads against the track, so the state is visible.
    expect(contrast(getComputedStyle(thumb!).backgroundColor, trackColor)).toBeGreaterThanOrEqual(
      3,
    );
  });
});
