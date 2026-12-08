import { useState, type ChangeEvent } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { at, drag } from '../test/pointer';
import { renderUI } from '../test/render';
import { Slider, type SliderProps } from './Slider';

const slider = () => page.getByRole('slider', { name: 'Volume' });
const value = () => Number((slider().element() as HTMLInputElement).value);
/** The visible thumb and the track it runs along have no role; they wrap the range input. */
const thumb = () => slider().element().parentElement!.parentElement!;
const track = () => thumb().parentElement!;

function Volume(props: Partial<SliderProps>) {
  return (
    <form aria-label="Settings" style={{ width: 400, padding: 24 }}>
      <Slider label="Volume" name="volume" {...props} />
    </form>
  );
}

const formValue = () =>
  new FormData(page.getByRole('form', { name: 'Settings' }).element() as HTMLFormElement).get(
    'volume',
  );

describe('Slider keyboard', () => {
  test('arrow keys step by one and announce the value', async () => {
    renderUI(<Volume defaultValue={30} />);
    await userEvent.tab();
    await expect.element(slider()).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}{ArrowUp}');
    await expect.element(slider()).toHaveAttribute('aria-valuetext', '33');
    await userEvent.keyboard('{ArrowLeft}{ArrowDown}');
    await expect.element(slider()).toHaveAttribute('aria-valuetext', '31');
    expect(value()).toBe(31);
    await expect.element(page.getByText('31', { exact: true })).toBeVisible();
  });

  test('a custom step, Page Up and Down, and Home and End', async () => {
    renderUI(<Volume defaultValue={50} min={0} max={200} step={5} />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    expect(value()).toBe(55);
    await userEvent.keyboard('{PageUp}');
    expect(value()).toBe(75);
    await userEvent.keyboard('{PageDown}{PageDown}');
    expect(value()).toBe(35);
    await userEvent.keyboard('{End}');
    expect(value()).toBe(200);
    await userEvent.keyboard('{ArrowRight}');
    expect(value()).toBe(200);
    await userEvent.keyboard('{Home}');
    expect(value()).toBe(0);
    await expect.element(slider()).toHaveAttribute('aria-valuetext', '0');
  });

  test('formatOptions format the spoken and shown value', async () => {
    renderUI(
      <Volume
        defaultValue={0.25}
        min={0}
        max={1}
        step={0.05}
        formatOptions={{ style: 'percent' }}
      />,
    );
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(slider()).toHaveAttribute('aria-valuetext', '30%');
    await expect.element(page.getByText('30%', { exact: true })).toBeVisible();
  });

  test('onValueChange reports each step and onValueCommit the settled value', async () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    renderUI(
      <Volume defaultValue={10} onValueChange={onValueChange} onValueCommit={onValueCommit} />,
    );
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    expect(onValueChange.mock.calls.map(([v]) => v)).toEqual([11, 12]);
    await vi.waitFor(() => expect(onValueCommit).toHaveBeenLastCalledWith(12));
  });

  test('onChange gets a change event from the thumb input for each keyboard and pointer change', async () => {
    const seen: [EventTarget, string][] = [];
    const onChange = vi.fn((event: ChangeEvent<HTMLInputElement>) =>
      seen.push([event.target, event.target.value]),
    );
    renderUI(<Volume defaultValue={10} onChange={onChange} />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    await drag(at(track(), 0.5));
    expect(value()).toBe(50);
    expect(seen).toEqual([
      [slider().element(), '11'],
      [slider().element(), '50'],
    ]);
  });

  test('a change made to the native input (assistive technology) reports once', async () => {
    const onChange = vi.fn();
    const onValueChange = vi.fn();
    const inputs = vi.fn();
    renderUI(<Volume defaultValue={10} onChange={onChange} onValueChange={onValueChange} />);
    const input = slider().element() as HTMLInputElement;
    input.addEventListener('input', inputs);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, '20');
    input.dispatchEvent(new Event('input', { bubbles: true }));
    await expect.element(slider()).toHaveAttribute('aria-valuetext', '20');
    expect(onChange).toHaveBeenCalledOnce();
    expect(onValueChange.mock.calls).toEqual([[20]]);
    expect(inputs).toHaveBeenCalledOnce();
  });

  test('onChange runs before onValueChange, and a refused controlled change leaves the thumb', async () => {
    const calls: string[] = [];
    renderUI(
      <Volume
        value={10}
        onChange={(event) => calls.push(`change ${event.target.value}`)}
        onValueChange={(next) => calls.push(`value ${next}`)}
      />,
    );
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    expect(calls).toEqual(['change 11', 'value 11']);
    await expect.element(slider()).toHaveAttribute('aria-valuetext', '10');
    expect(value()).toBe(10);
  });

  test('controlled: the thumb shows the parent value and stays when the parent refuses a change', async () => {
    function Controlled({ accept }: { accept: boolean }) {
      const [v, setV] = useState(10);
      return <Volume value={v} onValueChange={(next) => accept && setV(next)} max={20} />;
    }
    const { rerender } = renderUI(<Controlled accept />);
    await userEvent.tab();
    await userEvent.keyboard('{End}');
    expect(value()).toBe(20);
    rerender(<Controlled accept={false} />);
    await userEvent.keyboard('{Home}');
    await expect.element(slider()).toHaveAttribute('aria-valuetext', '20');
    expect(value()).toBe(20);
  });

  test('the submitted form value follows the thumb', async () => {
    renderUI(<Volume defaultValue={40} />);
    expect(formValue()).toBe('40');
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{End}');
    expect(formValue()).toBe('100');
  });

  test('disabled: the thumb is out of the tab order and keys do nothing', async () => {
    renderUI(
      <>
        <Volume defaultValue={40} disabled />
        <button type="button">after</button>
      </>,
    );
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'after' })).toHaveFocus();
    await expect.element(slider()).toBeDisabled();
    expect(value()).toBe(40);
  });
});

describe('Slider pointer', () => {
  test('dragging the thumb moves the value with the pointer, then commits once', async () => {
    const onValueChange = vi.fn();
    const onValueCommit = vi.fn();
    renderUI(
      <Volume defaultValue={20} onValueChange={onValueChange} onValueCommit={onValueCommit} />,
    );
    await drag(at(thumb()), at(track(), 0.5), at(track(), 0.75));
    expect(value()).toBeCloseTo(75, -1);
    await expect.element(slider()).toHaveAttribute('aria-valuetext', String(value()));
    const seen = onValueChange.mock.calls.map(([v]) => v);
    expect(seen.some((v) => Math.abs(v - 50) <= 2)).toBe(true);
    expect(onValueCommit).toHaveBeenCalledTimes(1);
    expect(onValueCommit).toHaveBeenCalledWith(value());
    expect(formValue()).toBe(String(value()));
  });

  test('the thumb sits at the value along the track', async () => {
    renderUI(<Volume defaultValue={25} />);
    const t = track().getBoundingClientRect();
    const center = at(thumb()).x;
    expect(Math.abs(center - (t.left + t.width * 0.25))).toBeLessThanOrEqual(2);
  });

  test('pressing the track jumps the thumb there', async () => {
    renderUI(<Volume defaultValue={0} />);
    await drag(at(track(), 0.6));
    expect(value()).toBeCloseTo(60, -1);
    expect(Math.abs(at(thumb()).x - at(track(), 0.6).x)).toBeLessThanOrEqual(4);
  });

  test('dragging past the end of the track clamps to max', async () => {
    renderUI(<Volume defaultValue={50} />);
    const end = at(track(), 1);
    await drag(at(thumb()), { x: end.x + 120, y: end.y + 40 });
    expect(value()).toBe(100);
  });
});

describe('Slider RTL', () => {
  test('the track runs right to left: low values sit at the right edge', async () => {
    renderUI(<Volume defaultValue={25} />, { direction: 'rtl' });
    const t = track().getBoundingClientRect();
    expect(Math.abs(at(thumb()).x - (t.right - t.width * 0.25))).toBeLessThanOrEqual(2);
  });

  test('ArrowLeft increases and ArrowRight decreases', async () => {
    renderUI(<Volume defaultValue={50} />, { direction: 'rtl' });
    await userEvent.tab();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    expect(value()).toBe(52);
    await userEvent.keyboard('{ArrowRight}');
    expect(value()).toBe(51);
  });

  test('dragging toward the left edge increases the value', async () => {
    renderUI(<Volume defaultValue={50} />, { direction: 'rtl' });
    await drag(at(thumb()), at(track(), 0.2));
    expect(value()).toBeCloseTo(80, -1);
  });
});

test('Slider is accessible', async () => {
  renderUI(<Volume defaultValue={30} description="System output" />);
  await expectAccessible(page.getByRole('group', { name: 'Volume' }));
});
