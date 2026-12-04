import { page } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { settled } from '../test/browser';
import { colorDistance, pixels, type Rgba } from '../test/pixels';
import { Meter } from './Meter';
import { ProgressCircle } from './ProgressCircle';
import { renderUI } from '../test/render';

const STEPS = 72;

/**
 * The ring as painted: for each of `STEPS` angles, clockwise from 12 o'clock, whether the arc
 * covers it. Along each ray the strongest ink (the colour furthest from the page) is the ring;
 * the arc is the ink that matches the strongest ink on the whole ring, the track is the rest.
 */
async function arc(el: Element): Promise<boolean[]> {
  const shot = await pixels(el);
  const bg = shot.at(0, 0);
  const r = Math.min(shot.width, shot.height) / 2;
  const inks: Rgba[] = [];
  for (let i = 0; i < STEPS; i++) {
    const angle = (i / STEPS) * 2 * Math.PI;
    let ink = bg;
    for (let d = r * 0.5; d < r; d += 0.5) {
      const sample = shot.at(r + d * Math.sin(angle), r - d * Math.cos(angle));
      if (colorDistance(sample, bg) > colorDistance(ink, bg)) ink = sample;
    }
    inks.push(ink);
  }
  const fill = inks.reduce((a, b) => (colorDistance(b, bg) > colorDistance(a, bg) ? b : a));
  return inks.map((ink) => colorDistance(ink, fill) < 48);
}

const share = (covered: boolean[]) => covered.filter(Boolean).length / covered.length;
/** Whether the arc covers the angle, in degrees clockwise from 12 o'clock. */
const covers = (covered: boolean[], degrees: number) =>
  covered[Math.round((degrees / 360) * STEPS) % STEPS];

/** Pause every animation on `el` at `fraction` of one iteration (an infinite spin has no end). */
function seek(el: Element, fraction: number) {
  for (const animation of el.getAnimations({ subtree: true })) {
    animation.pause();
    animation.currentTime = Number(animation.effect?.getComputedTiming().duration) * fraction;
  }
}

/** The angle at the middle of the arc, in degrees clockwise from 12 o'clock. */
function middle(covered: boolean[]) {
  const [x, y] = covered.reduce(
    ([sx, sy], on, i) => {
      const a = (i / STEPS) * 2 * Math.PI;
      return on ? [sx + Math.sin(a), sy + Math.cos(a)] : [sx, sy];
    },
    [0, 0],
  );
  return ((Math.atan2(x, y) * 180) / Math.PI + 360) % 360;
}

describe('ProgressCircle (browser)', () => {
  test('the arc covers the share of the ring the value is', async () => {
    const { rerender } = renderUI(<ProgressCircle label="Upload" value={25} />);
    const ring = page.getByRole('progressbar', { name: 'Upload' }).element();
    await settled(ring);
    expect(share(await arc(ring))).toBeCloseTo(0.25, 1);
    rerender(<ProgressCircle label="Upload" value={3} min={0} max={4} />);
    await settled(ring);
    expect(share(await arc(ring))).toBeCloseTo(0.75, 1);
  });

  test('the arc starts at 12 o’clock and runs clockwise', async () => {
    renderUI(<ProgressCircle label="Upload" value={25} />);
    const covered = await arc(page.getByRole('progressbar', { name: 'Upload' }).element());
    expect(covers(covered, 45), 'the arc covers 1:30').toBe(true);
    expect(covers(covered, 315), 'the arc covers 10:30').toBe(false);
  });

  test('RTL mirrors the sweep: it runs counter-clockwise', async () => {
    renderUI(<ProgressCircle label="Upload" value={25} />, { direction: 'rtl' });
    const covered = await arc(page.getByRole('progressbar', { name: 'Upload' }).element());
    expect(covers(covered, 315), 'the arc covers 10:30').toBe(true);
    expect(covers(covered, 45), 'the arc covers 1:30').toBe(false);
  });

  test('draws a square ring sized by the size axis, with children centered', async () => {
    renderUI(
      <>
        <ProgressCircle label="Upload" value={50} size="lg">
          50%
        </ProgressCircle>
        <ProgressCircle label="Small" value={50} size="sm" />
      </>,
    );
    const root = page.getByRole('progressbar', { name: 'Upload' }).element();
    const small = page.getByRole('progressbar', { name: 'Small' }).element();
    const rect = root.getBoundingClientRect();
    expect(rect.height).toBe(rect.width);
    expect(rect.width).toBeGreaterThan(small.getBoundingClientRect().width);
    const t = page.getByText('50%').element().getBoundingClientRect();
    expect(Math.abs(t.left + t.width / 2 - (rect.left + rect.width / 2))).toBeLessThan(1);
    expect(Math.abs(t.top + t.height / 2 - (rect.top + rect.height / 2))).toBeLessThan(1);
  });

  test('indeterminate spins a quarter arc around the ring', async () => {
    renderUI(<ProgressCircle label="Loading" />);
    const ring = page.getByRole('progressbar', { name: 'Loading' }).element();
    seek(ring, 0);
    const start = await arc(ring);
    expect(share(start)).toBeCloseTo(0.25, 1);
    seek(ring, 0.5);
    const half = await arc(ring);
    expect(share(half)).toBeCloseTo(0.25, 1);
    // Half a turn later the arc sits on the other side of the ring.
    const turned = (middle(half) - middle(start) + 360) % 360;
    expect(Math.abs(turned - 180)).toBeLessThan(10);
  });
});

describe('Meter (browser)', () => {
  /**
   * The painted share of the bar: along the middle row of the bar (the bottom of the meter),
   * the run of pixels that match the colour at the bar's start, over the bar's painted length.
   */
  async function filled(meter: Element) {
    const shot = await pixels(meter);
    const bg = shot.at(shot.width - 1, 0);
    const ink = (x: number, y: number) => colorDistance(shot.at(x, y), bg) > 2;
    let bottom = Math.floor(shot.height) - 1;
    while (bottom > 0 && !ink(shot.width / 2, bottom)) bottom--;
    let top = bottom;
    while (top > 0 && ink(shot.width / 2, top - 1)) top--;
    const y = (top + bottom) / 2;
    const xs = Array.from({ length: Math.floor(shot.width) }, (_, x) => x).filter((x) => ink(x, y));
    const start = shot.at(xs[0]! + 2, y);
    const run = xs.filter((x) => colorDistance(shot.at(x, y), start) < 24).length;
    return { share: run / xs.length, color: start };
  }

  test('the fill covers the value’s share of the bar and the tone paints it', async () => {
    renderUI(
      <>
        <Meter label="Disk" value={30} />
        <Meter label="Disk full" value={90} high={75} optimum={10} />
      </>,
    );
    const low = page.getByRole('meter', { name: 'Disk', exact: true }).element();
    const high = page.getByRole('meter', { name: 'Disk full' }).element();
    await settled(low);
    await settled(high);
    const [a, b] = [await filled(low), await filled(high)];
    expect(a.share).toBeCloseTo(0.3, 1);
    expect(b.share).toBeCloseTo(0.9, 1);
    expect(colorDistance(a.color, b.color)).toBeGreaterThan(24);
  });
});
