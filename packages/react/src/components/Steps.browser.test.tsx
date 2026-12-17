import { page } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { contrast, emulateMedia } from '../test/browser';
import { renderUI } from '../test/render';
import { Steps, type StepsProps } from './Steps';

function Checkout(props: Omit<StepsProps, 'children'>) {
  return (
    <Steps current={1} aria-label="Checkout progress" {...props}>
      <Steps.Item>Choose a plan</Steps.Item>
      <Steps.Item>Enter billing details</Steps.Item>
      <Steps.Item>Confirm purchase</Steps.Item>
    </Steps>
  );
}

const list = () => page.getByRole('list', { name: 'Checkout progress' });
const items = () => list().getByRole('listitem').elements();
/** The numbered (or checked) circle in front of a step. */
const indicator = (item: Element) => getComputedStyle(item, '::before');

describe('Steps', () => {
  test('the current step is announced as the current step, a done step as completed', async () => {
    renderUI(<Checkout />);
    await expect.element(list()).toBeVisible();
    const [done, current, upcoming] = items();
    await expect.element(current!).toHaveAttribute('aria-current', 'step');
    await expect.element(done!).not.toHaveAttribute('aria-current');
    await expect.element(upcoming!).not.toHaveAttribute('aria-current');
    await expect.element(done!).toHaveTextContent('Completed: Choose a plan');
    await expect.element(current!).not.toHaveTextContent('Completed');
    await expectAccessible(list());
  });

  test('a done step shows a check, the others keep their number', async () => {
    renderUI(<Checkout />);
    await expect.element(list()).toBeVisible();
    const [done, current, upcoming] = items();
    expect(indicator(done!).content).toContain('✓');
    expect(indicator(current!).content).toBe('counter(docs-step)');
    expect(indicator(upcoming!).content).toBe('counter(docs-step)');
  });

  test('only the current step has a ring around its indicator', async () => {
    renderUI(<Checkout />);
    await expect.element(list()).toBeVisible();
    const [done, current, upcoming] = items();
    expect(indicator(current!).outlineStyle).toBe('solid');
    expect(parseFloat(indicator(current!).outlineWidth)).toBeGreaterThan(0);
    expect(indicator(done!).outlineStyle).toBe('none');
    expect(indicator(upcoming!).outlineStyle).toBe('none');
  });

  for (const colorMode of ['light', 'dark'] as const) {
    test(`${colorMode}: upcoming steps recede, and every indicator stays readable`, async () => {
      renderUI(<Checkout />, { colorMode });
      await expect.element(list()).toBeVisible();
      const [done, current, upcoming] = items();
      // Upcoming steps drop the filled indicator and the primary text colour.
      expect(indicator(upcoming!).backgroundColor).not.toBe(indicator(current!).backgroundColor);
      expect(indicator(done!).backgroundColor).toBe(indicator(current!).backgroundColor);
      expect(getComputedStyle(upcoming!).color).not.toBe(getComputedStyle(current!).color);
      for (const item of [done!, current!, upcoming!]) {
        const { color, backgroundColor } = indicator(item);
        expect(contrast(color, backgroundColor), item.textContent!).toBeGreaterThanOrEqual(4.5);
      }
    });
  }

  test('forced colors: reached steps are filled with the highlight, upcoming ones are not', async () => {
    await emulateMedia({ forcedColors: 'active' });
    renderUI(<Checkout />);
    await expect.element(list()).toBeVisible();
    const [done, current, upcoming] = items();
    expect(indicator(done!).backgroundColor).toBe(indicator(current!).backgroundColor);
    expect(indicator(upcoming!).backgroundColor).not.toBe(indicator(current!).backgroundColor);
  });

  for (const direction of ['ltr', 'rtl'] as const) {
    test(`${direction}: horizontal steps sit in one row in reading order`, async () => {
      renderUI(<Checkout orientation="horizontal" />, { direction });
      await expect.element(list()).toBeVisible();
      const rects = items().map((item) => item.getBoundingClientRect());
      for (const rect of rects) expect(rect.top).toBe(rects[0]!.top);
      const lefts = rects.map((rect) => rect.left);
      const ordered = [...lefts].sort((a, b) => (direction === 'ltr' ? a - b : b - a));
      expect(lefts).toEqual(ordered);
      expect(new Set(lefts).size).toBe(3);
    });
  }

  test('vertical steps stack in order', async () => {
    renderUI(<Checkout />);
    await expect.element(list()).toBeVisible();
    const tops = items().map((item) => item.getBoundingClientRect().top);
    expect(tops).toEqual([...tops].sort((a, b) => a - b));
    expect(new Set(tops).size).toBe(3);
  });
});
