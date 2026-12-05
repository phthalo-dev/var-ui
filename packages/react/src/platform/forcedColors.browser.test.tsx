import { CalendarDate } from '@internationalized/date';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { emulateMedia, settled } from '../test/browser';
import { colorDistance, pixels, type Pixels, type Rgba } from '../test/pixels';
import { renderUI } from '../test/render';
import { Button } from '../components/Button';
import { Calendar } from '../components/Calendar';
import { ColorSwatch } from '../components/ColorSwatch';
import { Meter } from '../components/Meter';
import { ProgressCircle } from '../components/ProgressCircle';
import { Select } from '../components/Select';

/**
 * A system colour as this browser paints it in the emulated forced-colors palette: a probe filled
 * with the keyword, read back from the screen. Linux Chromium's `Highlight` is translucent, so the
 * painted colour is the reference, not the computed one.
 */
async function painted(keyword: 'Highlight' | 'Canvas'): Promise<Rgba> {
  const probe = document.createElement('div');
  probe.style.cssText = `width:8px;height:8px;background-color:${keyword}`;
  probe.popover = 'manual';
  probe.style.cssText += ';position:fixed;inset:auto 0 0 auto;margin:0;padding:0;border:0';
  document.body.append(probe);
  probe.showPopover();
  const shot = await pixels(probe);
  probe.remove();
  return shot.at(4, 4);
}

/** The share of the painted box that is `color`. */
function coverage(shot: Pixels, color: Rgba): number {
  let hits = 0;
  let total = 0;
  for (let y = 0.5; y < shot.height; y += 1) {
    for (let x = 0.5; x < shot.width; x += 1) {
      total += 1;
      if (colorDistance(shot.at(x, y), color) < 16) hits += 1;
    }
  }
  return hits / total;
}

// Chromium paints a Canvas backplate behind text in forced-colors mode, so these tests measure the
// fill around the label, not the label itself.
describe('forced colors (Windows High Contrast)', () => {
  test('the keyboard focus ring stays visible', async () => {
    await emulateMedia({ forcedColors: 'active' });
    renderUI(
      // A margin around the button, so its screenshot includes the ring.
      <div style={{ display: 'inline-block', padding: 12 }}>
        <Button>Save</Button>
      </div>,
    );
    const button = page.getByRole('button', { name: 'Save' });
    const frame = button.element().parentElement!;
    const before = await pixels(frame);

    await userEvent.tab();
    await expect.element(button).toHaveFocus();
    await settled(frame);
    const after = await pixels(frame);

    // Just outside the button's start edge, where a ring drawn off the edge lands.
    const b = button.element().getBoundingClientRect();
    const f = frame.getBoundingClientRect();
    const x = b.left - f.left - 3;
    const y = b.top - f.top + b.height / 2;
    expect(colorDistance(before.at(x, y), await painted('Canvas'))).toBeLessThan(16);
    expect(colorDistance(after.at(x, y), before.at(x, y))).toBeGreaterThan(64);
  });

  test('the selected option in an open Select is filled with Highlight', async () => {
    await emulateMedia({ forcedColors: 'active' });
    renderUI(
      <Select
        label="Fruit"
        defaultValue="banana"
        options={[
          { value: 'apple', label: 'Apple' },
          { value: 'banana', label: 'Banana' },
        ]}
      />,
    );
    await userEvent.click(page.getByRole('button', { name: 'Fruit', exact: false }));
    const selected = page.getByRole('option', { name: 'Banana' });
    await expect.element(selected).toHaveAttribute('aria-selected', 'true');
    await settled(selected.element().closest('[popover]')!);

    const highlight = await painted('Highlight');
    expect(coverage(await pixels(selected.element()), highlight)).toBeGreaterThan(0.5);
    const other = page.getByRole('option', { name: 'Apple' }).element();
    expect(coverage(await pixels(other), highlight)).toBeLessThan(0.05);
  });

  test('the selected Calendar day is filled with Highlight', async () => {
    await emulateMedia({ forcedColors: 'active' });
    renderUI(
      <Calendar aria-label="Appointment date" defaultValue={new CalendarDate(2026, 7, 15)} />,
    );
    const day = page.getByRole('gridcell', { selected: true }).getByRole('button');
    await expect.element(day).toBeVisible();

    const highlight = await painted('Highlight');
    expect(coverage(await pixels(day.element()), highlight)).toBeGreaterThan(0.3);
    const other = page.getByRole('gridcell', { selected: false }).getByText('16').element();
    expect(coverage(await pixels(other), highlight)).toBeLessThan(0.05);
  });

  test('a ProgressCircle still shows its progress, and a Meter fill is painted in Highlight', async () => {
    await emulateMedia({ forcedColors: 'active' });
    renderUI(
      <>
        <ProgressCircle label="Upload" value={50} />
        <Meter label="Disk" value={50} />
      </>,
    );
    const ring = page.getByRole('progressbar', { name: 'Upload' });
    const meter = page.getByRole('meter', { name: 'Disk' });
    await expect.element(ring).toBeVisible();
    await settled(ring.element());

    // Along each ray from the centre, the ink furthest from the page is the ring there.
    const shot = await pixels(ring.element());
    const page0 = shot.at(0, 0);
    const r = Math.min(shot.width, shot.height) / 2;
    const inks = Array.from({ length: 72 }, (_, i) => {
      const angle = (i / 72) * 2 * Math.PI;
      let ink = page0;
      for (let d = r * 0.5; d < r; d += 0.5) {
        const sample = shot.at(r + d * Math.sin(angle), r - d * Math.cos(angle));
        if (colorDistance(sample, page0) > colorDistance(ink, page0)) ink = sample;
      }
      return ink;
    });
    // At 50% the arc runs clockwise from 12 to 6 o'clock; the track covers the other half.
    const arc = inks[18]!;
    const track = inks[54]!;
    expect(colorDistance(arc, track)).toBeGreaterThan(48);
    const share = inks.filter((ink) => colorDistance(ink, arc) < colorDistance(ink, track)).length;
    expect(share / inks.length).toBeCloseTo(0.5, 1);

    expect(coverage(await pixels(meter.element()), await painted('Highlight'))).toBeGreaterThan(
      0.02,
    );
  });

  test('a colour swatch keeps its authored colour', async () => {
    await emulateMedia({ forcedColors: 'active' });
    renderUI(<ColorSwatch color="rgb(225, 29, 72)" aria-label="Rose" />);
    const swatch = page.getByRole('button', { name: 'Rose' });
    await expect.element(swatch).toBeVisible();

    const shot = await pixels(swatch.element());
    const centre = shot.at(shot.width / 2, shot.height / 2);
    expect(colorDistance(centre, [225, 29, 72, 255])).toBeLessThan(8);
  });
});
