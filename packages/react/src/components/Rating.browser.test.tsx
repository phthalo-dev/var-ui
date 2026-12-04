import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { settled } from '../test/browser';
import { colorDistance, pixels } from '../test/pixels';
import { Rating } from './Rating';
import { renderUI } from '../test/render';

const star = (n: number) => page.getByRole('radio', { name: `${n} of 5` });
const radios = () => page.getByRole('radio').elements() as HTMLInputElement[];
/** The star a user sees and clicks for radio `n`: the radio's label. */
const starBox = (n: number) => (star(n).element() as HTMLInputElement).labels![0]!;
const form = () => page.getByRole('form', { name: 'Review' }).element() as HTMLFormElement;

/** A colour reads as the rating's tone rather than the grey of an empty star. */
const toned = ([r, g, b]: number[]) => Math.max(r!, g!, b!) - Math.min(r!, g!, b!) > 40;

/**
 * How much of each star is painted in the rating's tone, in DOM order, and on which inline side
 * the painted part sits. Each run of columns with ink in them is one star (an empty star is a grey
 * outline); a column is painted when any of its pixels has the tone.
 */
async function fills(group: Element, dir: 'ltr' | 'rtl' = 'ltr') {
  await settled(group);
  const shot = await pixels(group);
  const bg = shot.at(0, 0);
  const column = (x: number) => {
    let ink = false;
    for (let y = 0; y < shot.height; y++) {
      const color = shot.at(x, y);
      if (toned(color)) return 'toned';
      ink ||= colorDistance(color, bg) > 24;
    }
    return ink ? 'grey' : null;
  };
  const runs: Array<Array<{ x: number; toned: boolean }>> = [];
  for (let x = 0, inRun = false; x < shot.width; x++) {
    const ink = column(x);
    if (ink && !inRun) runs.push([]);
    if (ink) runs[runs.length - 1]!.push({ x, toned: ink === 'toned' });
    inRun = ink !== null;
  }
  const stars = runs.map((run) => {
    const inner = run.slice(1, -1);
    const painted = inner.filter((c) => c.toned);
    const middle = (inner[0]!.x + inner[inner.length - 1]!.x) / 2;
    const right = painted.reduce((sum, c) => sum + c.x, 0) / painted.length > middle;
    return {
      share: Math.round((painted.length / inner.length) * 4) / 4,
      side: painted.length === 0 ? null : right === (dir === 'rtl') ? 'start' : 'end',
    };
  });
  return dir === 'rtl' ? stars.reverse() : stars;
}

const shares = async (group: Element, dir?: 'ltr' | 'rtl') =>
  (await fills(group, dir)).map((s) => s.share);

describe('Rating (real browser)', () => {
  test('Tab enters the group once on the checked star; arrows move and select', async () => {
    renderUI(
      <>
        <button type="button">before</button>
        <Rating defaultValue={2} label="Quality" />
        <button type="button">after</button>
      </>,
    );
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(star(2)).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(star(3)).toHaveFocus();
    await expect.element(star(3)).toBeChecked();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    await expect.element(star(1)).toBeChecked();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'after' })).toHaveFocus();
  });

  test('arrow keys follow the visual direction in RTL', async () => {
    renderUI(<Rating defaultValue={3} aria-label="Quality" />, { direction: 'rtl' });
    (star(3).element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(star(4)).toBeChecked();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(star(3)).toBeChecked();
  });

  test('shows a focus ring on the focused star only', async () => {
    renderUI(<Rating defaultValue={2} aria-label="Quality" />);
    await userEvent.tab();
    await expect.element(star(2)).toHaveFocus();
    expect(getComputedStyle(starBox(2)).outlineStyle).toBe('solid');
    expect(getComputedStyle(starBox(1)).outlineStyle).toBe('none');
  });

  test('hover previews up to the hovered star, then restores', async () => {
    renderUI(
      <>
        <button type="button">away</button>
        <Rating defaultValue={4} label="Quality" />
      </>,
    );
    const group = page.getByRole('radiogroup', { name: 'Quality' }).element();
    const away = page.getByRole('button', { name: 'away' });
    await userEvent.hover(away);
    expect(await shares(group)).toEqual([1, 1, 1, 1, 0]);
    await userEvent.hover(starBox(2));
    expect(await shares(group)).toEqual([1, 1, 0, 0, 0]);
    await userEvent.hover(away);
    expect(await shares(group)).toEqual([1, 1, 1, 1, 0]);
  });

  test('hover preview follows the DOM order in RTL (stars fill from the inline start)', async () => {
    renderUI(<Rating defaultValue={0} label="Quality" />, { direction: 'rtl' });
    const group = page.getByRole('radiogroup', { name: 'Quality' }).element();
    // In RTL the first star sits at the right edge.
    expect(starBox(1).getBoundingClientRect().left).toBeGreaterThan(
      starBox(5).getBoundingClientRect().left,
    );
    await userEvent.hover(starBox(3));
    expect(await shares(group, 'rtl')).toEqual([1, 1, 1, 0, 0]);
  });

  test('read-only fractional value clips the next star at the fraction', async () => {
    renderUI(<Rating readOnly value={3.5} />);
    const group = page.getByRole('img', { name: '3.5 out of 5' }).element();
    const stars = await fills(group);
    expect(stars.map((s) => s.share)).toEqual([1, 1, 1, 0.5, 0]);
    expect(stars[3]!.side).toBe('start');
  });

  test('read-only fractions fill from the inline start in RTL', async () => {
    renderUI(<Rating readOnly value={0.5} />, { direction: 'rtl' });
    const group = page.getByRole('img', { name: '0.5 out of 5' }).element();
    const [first] = await fills(group, 'rtl');
    expect(first).toEqual({ share: 0.5, side: 'start' });
  });

  test('clicking a star picks it and posts the number with a form', async () => {
    renderUI(
      <form aria-label="Review">
        <Rating name="quality" label="Quality" />
      </form>,
    );
    expect(new FormData(form()).get('quality')).toBeNull();
    await userEvent.click(starBox(4));
    await expect.element(star(4)).toBeChecked();
    expect(new FormData(form()).get('quality')).toBe('4');
  });

  test('an unnamed rating posts nothing', () => {
    renderUI(
      <form aria-label="Review">
        <Rating defaultValue={3} label="Quality" />
      </form>,
    );
    expect([...new FormData(form()).keys()]).toEqual([]);
  });

  test('required blocks submission until a star is picked', async () => {
    renderUI(
      <form aria-label="Review">
        <Rating name="q" required label="Quality" />
      </form>,
    );
    expect(form().checkValidity()).toBe(false);
    await userEvent.click(starBox(1));
    expect(form().checkValidity()).toBe(true);
  });

  function Controlled() {
    const [v, setV] = useState(3);
    return (
      <>
        <Rating clearable value={v} onValueChange={setV} label="Quality" />
        <output>{`Value ${v}`}</output>
      </>
    );
  }

  test('clearable: clicking the current star clears it, clicking another picks it', async () => {
    renderUI(<Controlled />);
    await userEvent.click(starBox(3));
    await expect.element(page.getByText('Value 0')).toBeInTheDocument();
    expect(radios().some((r) => r.checked)).toBe(false);
    await userEvent.click(starBox(2));
    await expect.element(page.getByText('Value 2')).toBeInTheDocument();
  });

  test('clearable: Space on the checked star clears it', async () => {
    renderUI(<Controlled />);
    (star(3).element() as HTMLElement).focus();
    await userEvent.keyboard(' ');
    await expect.element(page.getByText('Value 0')).toBeInTheDocument();
    expect(radios().some((r) => r.checked)).toBe(false);
  });

  test('disabled stars are not tabbable and ignore clicks', async () => {
    renderUI(
      <>
        <button type="button">before</button>
        <Rating disabled defaultValue={1} label="Quality" />
        <button type="button">after</button>
      </>,
    );
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'after' })).toHaveFocus();
    await userEvent.click(starBox(4), { force: true });
    await expect.element(star(1)).toBeChecked();
    await expect.element(star(4)).not.toBeChecked();
  });

  test('read-only has no focusable stars', async () => {
    renderUI(
      <>
        <button type="button">before</button>
        <Rating readOnly value={2} />
        <button type="button">after</button>
      </>,
    );
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'after' })).toHaveFocus();
    expect(page.getByRole('radio').elements()).toHaveLength(0);
  });
});
