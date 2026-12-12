import { CalendarDateTime } from '@internationalized/date';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { DateTimeInput, type DateTimeInputProps } from './DateTimeInput';

const segment = (type: string) =>
  page.getByRole('spinbutton', { name: new RegExp(`^${type}, Appointment`) });
const texts = () =>
  ['month', 'day', 'year', 'hour', 'minute', 'AM/PM'].map((t) => segment(t).element().textContent);
const form = () => page.getByRole('form', { name: 'Booking' }).element() as HTMLFormElement;
const submitted = () => new FormData(form()).get('appt');

function Appointment(props: Partial<DateTimeInputProps<CalendarDateTime>>) {
  return (
    <form aria-label="Booking" onSubmit={(e) => e.preventDefault()}>
      <DateTimeInput label="Appointment" name="appt" {...props} />
      <button type="button">after</button>
    </form>
  );
}

describe('DateTimeInput segments', () => {
  test('typing fills each segment and moves to the next', async () => {
    const onValueChange = vi.fn();
    renderUI(<Appointment onValueChange={onValueChange} />);
    await userEvent.click(segment('month'));
    await userEvent.keyboard('7');
    await expect.element(segment('day')).toHaveFocus();
    await userEvent.keyboard('15');
    await expect.element(segment('year')).toHaveFocus();
    await userEvent.keyboard('2026');
    await expect.element(segment('hour')).toHaveFocus();
    await userEvent.keyboard('2');
    await expect.element(segment('minute')).toHaveFocus();
    await userEvent.keyboard('30p');
    expect(texts()).toEqual(['7', '15', '2026', '2', '30', 'PM']);
    expect(String(onValueChange.mock.lastCall![0])).toBe('2026-07-15T14:30:00');
    expect(submitted()).toBe('2026-07-15T14:30:00');
  });

  test('ArrowUp and ArrowDown change the focused segment and wrap', async () => {
    const onValueChange = vi.fn();
    renderUI(
      <Appointment
        defaultValue={new CalendarDateTime(2026, 12, 15, 23, 59)}
        onValueChange={onValueChange}
      />,
    );
    await userEvent.click(segment('month'));
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(segment('month')).toHaveTextContent('1');
    await expect.element(segment('month')).toHaveAttribute('aria-valuenow', '1');
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect.element(segment('month')).toHaveAttribute('aria-valuenow', '11');
    expect(String(onValueChange.mock.lastCall![0])).toBe('2026-11-15T23:59:00');
    expect(submitted()).toBe('2026-11-15T23:59:00');
  });

  test('a day the new month does not have is clamped when the field loses focus', async () => {
    const onValueChange = vi.fn();
    renderUI(
      <Appointment
        defaultValue={new CalendarDateTime(2026, 12, 31, 23, 59)}
        onValueChange={onValueChange}
      />,
    );
    await userEvent.click(segment('month'));
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(segment('month')).toHaveTextContent('11');
    await userEvent.click(page.getByRole('button', { name: 'after' }));
    await expect.element(segment('day')).toHaveTextContent('30');
    expect(String(onValueChange.mock.lastCall![0])).toBe('2026-11-30T23:59:00');
    expect(submitted()).toBe('2026-11-30T23:59:00');
  });

  test('ArrowRight and ArrowLeft move between segments', async () => {
    renderUI(<Appointment defaultValue={new CalendarDateTime(2026, 7, 15, 14, 30)} />);
    await userEvent.click(segment('day'));
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(segment('year')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(segment('hour')).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}');
    await expect.element(segment('month')).toHaveFocus();
  });

  test('Backspace deletes digits from the focused segment', async () => {
    const onValueChange = vi.fn();
    renderUI(
      <Appointment
        defaultValue={new CalendarDateTime(2026, 7, 15, 14, 30)}
        onValueChange={onValueChange}
      />,
    );
    await userEvent.click(segment('year'));
    await userEvent.keyboard('{Backspace}');
    await expect.element(segment('year')).toHaveTextContent('202');
    expect(String(onValueChange.mock.lastCall![0])).toBe('0202-07-15T14:30:00');
  });

  test.fails('Backspace empties a segment; the cleared value is not submitted (#409)', async () => {
    const onValueChange = vi.fn();
    renderUI(
      <Appointment
        defaultValue={new CalendarDateTime(2026, 7, 15, 14, 30)}
        onValueChange={onValueChange}
      />,
    );
    await userEvent.click(segment('minute'));
    await userEvent.keyboard('{Backspace}{Backspace}');
    await expect.element(segment('minute')).toHaveAttribute('aria-valuetext', 'Empty');
    await userEvent.click(page.getByRole('button', { name: 'after' }));
    expect(submitted()).not.toBe('2026-07-15T14:03:00');
    expect(onValueChange).toHaveBeenLastCalledWith(null);
  });

  test('a controlled value shows in the segments', async () => {
    renderUI(
      <Appointment value={new CalendarDateTime(2026, 7, 15, 14, 30)} onValueChange={() => {}} />,
    );
    expect(texts()).toEqual(['7', '15', '2026', '2', '30', 'PM']);
  });

  test('granularity="day" leaves out the time segments', async () => {
    renderUI(<Appointment granularity="day" />);
    await expect.element(segment('year')).toBeVisible();
    await expect.element(segment('hour')).not.toBeInTheDocument();
  });

  test('picking a day in the calendar keeps the typed time', async () => {
    const onValueChange = vi.fn();
    renderUI(
      <Appointment
        defaultValue={new CalendarDateTime(2026, 7, 15, 14, 30)}
        onValueChange={onValueChange}
      />,
    );
    await userEvent.click(page.getByRole('button', { name: /Calendar/ }));
    await userEvent.click(page.getByRole('button', { name: /July 20, 2026/ }));
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(String(onValueChange.mock.lastCall![0])).toBe('2026-07-20T14:30:00');
  });
});

test('an error message marks every segment invalid and describes it', async () => {
  renderUI(<Appointment errorMessage="Pick a weekday" description="Local time" />);
  for (const type of ['month', 'hour']) {
    await expect.element(segment(type)).toHaveAttribute('aria-invalid', 'true');
    await expect.element(segment(type)).toHaveAccessibleDescription('Local time Pick a weekday');
  }
});

test('DateTimeInput is accessible', async () => {
  renderUI(
    <Appointment
      defaultValue={new CalendarDateTime(2026, 7, 15, 14, 30)}
      description="Local time"
    />,
  );
  await expectAccessible(page.getByRole('form', { name: 'Booking' }));
});
