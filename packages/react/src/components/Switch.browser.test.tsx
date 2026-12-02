import { render } from '@testing-library/react';
import { describe, expect, test } from 'vite-plus/test';
import '../../../core/src/theme/base-styles';
import '../../../core/src/theme/register-default';
import { DesignSystemProvider } from '../DesignSystemProvider';
import { Surface } from './Surface';
import { Switch } from './Switch';

/** A CSS colour as sRGBA bytes, resolved by the browser (canvas handles `oklch()` / `color-mix()`). */
function srgba(color: string): number[] {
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

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi! + 0.05) / (lo! + 0.05);
}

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
