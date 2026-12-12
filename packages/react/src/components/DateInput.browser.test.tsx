import { CalendarDate, CalendarDateTime } from '@internationalized/date';
import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { animating, finishAll, holdMotion, raf, settled } from '../test/browser';
import { renderUI } from '../test/render';
import { DateInput } from './DateInput';
import { DateRangeInput } from './DateRangeInput';
import { DateTimeInput } from './DateTimeInput';
import { Dialog } from './Dialog';

// The range calendar is ~370-380px wide and the vitest viewport 414px minus a 15px classic-scrollbar
// gutter on Linux, so pin the field near the edge: the popup then fits beside it (a popup wider than
// the space the anchor leaves does not flip, it is only shifted back into view).
const pinned = (top: number, rtl = false) =>
  ({
    position: 'fixed',
    top,
    width: 300,
    ...(rtl ? { right: 8 } : { left: 8 }),
  }) as React.CSSProperties;

type Kind = 'date' | 'range' | 'datetime';

function Picker({
  kind,
  onOpenChange,
  onValueChange,
}: {
  kind: Kind;
  onOpenChange?: (open: boolean) => void;
  onValueChange?: (v: unknown) => void;
}) {
  const [date, setDate] = useState<CalendarDate | null>(new CalendarDate(2026, 7, 15));
  const [dt, setDt] = useState<CalendarDateTime | null>(new CalendarDateTime(2026, 7, 15, 9, 30));
  const [range, setRange] = useState({
    start: new CalendarDate(2026, 7, 10),
    end: new CalendarDate(2026, 7, 20),
  });
  if (kind === 'date')
    return (
      <DateInput
        label="Date"
        value={date}
        onOpenChange={onOpenChange}
        onValueChange={(v) => {
          setDate(v as CalendarDate | null);
          onValueChange?.(v);
        }}
      />
    );
  if (kind === 'datetime')
    return (
      <DateTimeInput
        label="Date"
        value={dt}
        onOpenChange={onOpenChange}
        onValueChange={(v) => {
          setDt(v as CalendarDateTime | null);
          onValueChange?.(v);
        }}
      />
    );
  return (
    <DateRangeInput
      label="Date"
      value={range}
      onOpenChange={onOpenChange}
      onValueChange={(v) => {
        if (v) setRange(v as typeof range);
        onValueChange?.(v);
      }}
    />
  );
}

const grid = () => page.getByRole('grid');
/** The calendar's painted box: the native popover that holds the calendar dialog. */
const box = () => grid().element().closest<HTMLElement>('[popover]')!;
/** A day of July 2026 in the calendar grid, by its accessible name. */
const day = (n: number) => page.getByRole('button', { name: `July ${n}, 2026`, exact: false });
const field = () => page.getByRole('group', { name: 'Date' }).first();
/** The calendar button in the field (its name is localized: "Calendar" only in English). */
const trigger = () => field().getByRole('button');
const rect = (el: Element) => el.getBoundingClientRect();

async function open() {
  await userEvent.click(trigger());
  await expect.element(grid()).toBeVisible();
}

describe.each<Kind>(['date', 'datetime', 'range'])('%s picker on a native popover', (kind) => {
  test('opens by click with a calendar dialog that takes focus; reports open', async () => {
    const onOpenChange = vi.fn();
    renderUI(<Picker kind={kind} onOpenChange={onOpenChange} />);
    await expect.element(grid()).not.toBeInTheDocument();
    await open();
    // The content brings its own dialog: the shell adds none.
    expect(page.getByRole('dialog').elements()).toHaveLength(1);
    await vi.waitFor(() =>
      expect(page.getByRole('dialog').element().contains(document.activeElement)).toBe(true),
    );
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
  });

  test('opens by keyboard (Enter on the trigger) and Escape closes, returning focus', async () => {
    renderUI(<Picker kind={kind} />);
    trigger().element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(grid()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(grid()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });

  test('an outside click closes it and lands on the target', async () => {
    const onClick = vi.fn();
    renderUI(
      <>
        <button type="button" onClick={onClick}>
          outside
        </button>
        <Picker kind={kind} />
      </>,
    );
    await open();
    await userEvent.click(page.getByRole('button', { name: 'outside' }));
    await expect.element(grid()).not.toBeInTheDocument();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('clicking the calendar button again closes it', async () => {
    renderUI(<Picker kind={kind} />);
    await open();
    await userEvent.click(trigger());
    await expect.element(grid()).not.toBeInTheDocument();
  });

  test('clicking a date segment (inside the anchor) never leaves the picker half-open', async () => {
    renderUI(<Picker kind={kind} />);
    await open();
    await userEvent.click(page.getByRole('spinbutton').first());
    // Focus moved into the field (blur-close is RAC's rule), but the press itself is not outside:
    // the calendar is either shown and reported open, or gone and reported closed.
    await raf();
    await vi.waitFor(() => {
      const expanded = trigger().element().getAttribute('aria-expanded') === 'true';
      expect(grid().query() !== null).toBe(expanded);
    });
  });

  test('anchored below the field, aligned at its start', async () => {
    renderUI(
      <div style={pinned(40)}>
        <Picker kind={kind} />
      </div>,
    );
    await open();
    await settled(box());
    const f = rect(field().element());
    expect(rect(box()).top).toBeGreaterThanOrEqual(f.bottom - 1);
    expect(Math.round(rect(box()).left)).toBe(Math.round(f.left));
  });

  test('flips above near the viewport bottom', async () => {
    renderUI(
      <div style={pinned(window.innerHeight - 70)}>
        <Picker kind={kind} />
      </div>,
    );
    await open();
    await settled(box());
    expect(rect(box()).bottom).toBeLessThanOrEqual(rect(field().element()).top + 1);
  });

  test('RTL: aligns to the right (start) edge of the field', async () => {
    renderUI(
      <div style={pinned(40, true)}>
        <Picker kind={kind} />
      </div>,
      { direction: 'rtl' },
    );
    await open();
    await settled(box());
    expect(Math.round(rect(box()).right)).toBe(Math.round(rect(field().element()).right));
  });

  test('exit keeps the calendar mounted until the animation ends', async () => {
    holdMotion();
    renderUI(<Picker kind={kind} />);
    await open();
    const popup = box();
    await animating(popup);
    await finishAll(popup);
    await userEvent.keyboard('{Escape}');
    await animating(popup);
    await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
    await expect.element(grid()).toBeInTheDocument();
    await finishAll(popup);
    await expect.element(grid()).not.toBeInTheDocument();
  });
});

describe('selecting a date', () => {
  test('DateInput: clicking a day reports it and closes the popup', async () => {
    const onValueChange = vi.fn();
    renderUI(<Picker kind="date" onValueChange={onValueChange} />);
    await open();
    await userEvent.click(day(20));
    await expect.element(grid()).not.toBeInTheDocument();
    expect(String(onValueChange.mock.lastCall![0])).toBe('2026-07-20');
  });

  test('DateRangeInput: picking start and end reports the range', async () => {
    const onValueChange = vi.fn();
    renderUI(<Picker kind="range" onValueChange={onValueChange} />);
    await open();
    await userEvent.click(day(5));
    await userEvent.click(day(8));
    await expect.element(grid()).not.toBeInTheDocument();
    const last = onValueChange.mock.lastCall![0] as { start: CalendarDate; end: CalendarDate };
    expect(String(last.start)).toBe('2026-07-05');
    expect(String(last.end)).toBe('2026-07-08');
  });
});

describe('date pickers inside a modal Dialog (no shim)', () => {
  const dialog = () => page.getByRole('dialog', { name: 'Pick' });
  const inDialog = (
    <Dialog.Root defaultOpen>
      <Dialog.Popup>
        <Dialog.Title>Pick</Dialog.Title>
        <Picker kind="date" />
      </Dialog.Popup>
    </Dialog.Root>
  );

  test('the calendar opens inside the dialog and a trusted click selects a day', async () => {
    renderUI(inDialog);
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
    await open();
    // userEvent.click hit-tests: it fails on an inert or covered day.
    await userEvent.click(day(21));
    await expect.element(grid()).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
  });

  test('Escape closes the calendar first; the dialog stays open', async () => {
    renderUI(inDialog);
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
    await open();
    await userEvent.keyboard('{Escape}');
    await expect.element(grid()).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
  });
});
