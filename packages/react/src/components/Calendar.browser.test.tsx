import { CalendarDate } from '@internationalized/date';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Calendar, type CalendarProps } from './Calendar';

const july15 = new CalendarDate(2026, 7, 15);

function Appointment(props: Partial<CalendarProps<CalendarDate>>) {
  return (
    <>
      <button type="button">Before</button>
      <Calendar aria-label="Appointment date" defaultValue={july15} {...props} />
      <button type="button">After</button>
    </>
  );
}

/** A day cell, by the full date in its accessible name ("Wednesday, July 15, 2026"). */
const day = (date: string) => page.getByRole('button', { name: new RegExp(`\\b${date}\\b`) });
/** The grid's heading, "Appointment date, July 2026" (the visible month title is aria-hidden). */
const heading = (month: string) =>
  page.getByRole('heading', { name: `Appointment date, ${month}` });
const focusDay = (date: string) => (day(date).element() as HTMLElement).focus();

describe('Calendar keyboard', () => {
  test('Tab passes the month buttons, enters the grid at the selected date, then leaves', async () => {
    renderUI(<Appointment />);
    await expectAccessible(page.getByRole('application', { name: /Appointment date/ }));
    await userEvent.click(page.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    // React Aria also renders an untabbable, visually hidden "Next" after the grid.
    await expect.element(page.getByRole('button', { name: 'Previous' }).first()).toHaveFocus();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Next' }).first()).toHaveFocus();
    await userEvent.tab();
    await expect.element(day('July 15, 2026')).toHaveFocus();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  test('arrows move focus by day and week; Enter and Space select', async () => {
    const onValueChange = vi.fn();
    renderUI(<Appointment onValueChange={onValueChange} />);
    focusDay('July 15, 2026');
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(day('July 16, 2026')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(day('July 23, 2026')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(day('July 22, 2026')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(day('July 15, 2026')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(onValueChange).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith(new CalendarDate(2026, 7, 22));
    await userEvent.keyboard('{ArrowRight} ');
    expect(onValueChange).toHaveBeenLastCalledWith(new CalendarDate(2026, 7, 23));
  });

  test('Home and End move to the first and last day of the month', async () => {
    renderUI(<Appointment />);
    focusDay('July 15, 2026');
    await userEvent.keyboard('{End}');
    await expect.element(day('July 31, 2026')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    await expect.element(day('July 1, 2026')).toHaveFocus();
  });

  test('arrowing past the end of the month shows the next month, focus following', async () => {
    renderUI(<Appointment />);
    focusDay('July 15, 2026');
    await userEvent.keyboard('{End}{ArrowRight}');
    await expect.element(heading('August 2026')).toBeInTheDocument();
    await expect.element(day('August 1, 2026')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(heading('July 2026')).toBeInTheDocument();
    await expect.element(day('July 31, 2026')).toHaveFocus();
  });

  test('PageUp and PageDown change the month; with Shift, the year', async () => {
    renderUI(<Appointment />);
    focusDay('July 15, 2026');
    await userEvent.keyboard('{PageDown}');
    await expect.element(heading('August 2026')).toBeInTheDocument();
    await expect.element(day('August 15, 2026')).toHaveFocus();
    await userEvent.keyboard('{PageUp}{PageUp}');
    await expect.element(heading('June 2026')).toBeInTheDocument();
    await expect.element(day('June 15, 2026')).toHaveFocus();
    await userEvent.keyboard('{Shift>}{PageDown}{/Shift}');
    await expect.element(heading('June 2027')).toBeInTheDocument();
    await expect.element(day('June 15, 2027')).toHaveFocus();
    await userEvent.keyboard('{Shift>}{PageUp}{/Shift}');
    await expect.element(day('June 15, 2026')).toHaveFocus();
  });

  test('Tab returns to the last focused date, not the selected one', async () => {
    renderUI(<Appointment />);
    focusDay('July 15, 2026');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect.element(day('July 17, 2026')).toHaveFocus();
  });

  test('focus stops at max', async () => {
    renderUI(<Appointment max={new CalendarDate(2026, 7, 17)} />);
    focusDay('July 15, 2026');
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await expect.element(day('July 17, 2026')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(day('July 17, 2026')).toHaveFocus();
    await userEvent.keyboard('{PageDown}');
    await expect.element(heading('July 2026')).toBeInTheDocument();
  });

  test('RTL reverses Left and Right', async () => {
    renderUI(<Appointment />, { direction: 'rtl' });
    // The RTL locale names cells in Arabic, so find them by their day number.
    const cell = (n: string) => page.getByRole('grid').getByText(n, { exact: true });
    (cell('15').element() as HTMLElement).focus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(cell('16')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await expect.element(cell('14')).toHaveFocus();
    const d14 = cell('14').element().getBoundingClientRect();
    const d15 = cell('15').element().getBoundingClientRect();
    expect(d15.right).toBeLessThanOrEqual(d14.left + 1);
  });
});
