import { render } from '@testing-library/react';
import { describe, expect, test } from 'vite-plus/test';
import { DesignSystemProvider } from '../DesignSystemProvider';
import { Surface } from './Surface';
import { Switch } from './Switch';
import { contrast, srgba } from '../test/browser';

/** The nearest opaque ancestor background. */
function backdrop(el: Element): string {
  for (let node = el.parentElement; node; node = node.parentElement) {
    const bg = getComputedStyle(node).backgroundColor;
    if (srgba(bg)[3] === 255) return bg;
  }
  return getComputedStyle(document.documentElement).backgroundColor;
}

// #292: WCAG 1.4.11 needs 3:1 between the off track and what it sits on, in both modes.
describe.each(['light', 'dark'] as const)('Switch off state (%s)', (mode) => {
  test.each([
    ['on the page', false],
    ['on a Surface card', true],
  ])('the off track has 3:1 against its background %s', (_, onSurface) => {
    const sw = <Switch>Notifications</Switch>;
    const { container } = render(
      <DesignSystemProvider applyToDocument colorMode={mode}>
        {onSurface ? <Surface>{sw}</Surface> : sw}
      </DesignSystemProvider>,
    );
    const track = container.querySelector<HTMLElement>('[class*="__track"]')!;
    const thumb = container.querySelector<HTMLElement>('[class*="__thumb"]')!;
    const trackColor = getComputedStyle(track).backgroundColor;
    expect(contrast(trackColor, backdrop(track))).toBeGreaterThanOrEqual(3);
    // The thumb still reads against the track, so the state is visible.
    expect(contrast(getComputedStyle(thumb).backgroundColor, trackColor)).toBeGreaterThanOrEqual(3);
  });
});
