import { CalendarDate } from '@internationalized/date';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { DateRangeInput, type DateRangeInputProps } from './DateRangeInput';

const segment = (type: string, side: 'Start' | 'End') =>
  page.getByRole('spinbutton', { name: new RegExp(`^${type}, ${side} Date, Trip`) });
const form = () => page.getByRole('form', { name: 'Booking' }).element() as HTMLFormElement;
const submitted = () => [new FormData(form()).get('from'), new FormData(form()).get('to')];
const range = (value: unknown) => {
  const { start, end } = value as { start: CalendarDate; end: CalendarDate };
  return [String(start), String(end)];
};

function Trip(props: Partial<DateRangeInputProps<CalendarDate>>) {
  return (
    <form aria-label="Booking" onSubmit={(e) => e.preventDefault()}>
      <DateRangeInput label="Trip" startName="from" endName="to" {...props} />
      <button type="submit">Save</button>
    </form>
  );
}

const march = { start: new CalendarDate(2024, 3, 10), end: new CalendarDate(2024, 3, 20) };

describe('DateRangeInput segments', () => {
  test('typing runs through the start date into the end date', async () => {
    const onValueChange = vi.fn();
    renderUI(<Trip onValueChange={onValueChange} />);
    await userEvent.click(segment('month', 'Start'));
    await userEvent.keyboard('3102024');
    await expect.element(segment('month', 'End')).toHaveFocus();
    await userEvent.keyboard('3202024');
    expect(range(onValueChange.mock.lastCall![0])).toEqual(['2024-03-10', '2024-03-20']);
    expect(submitted()).toEqual(['2024-03-10', '2024-03-20']);
  });

  test('arrow keys edit one side without touching the other', async () => {
    const onValueChange = vi.fn();
    renderUI(<Trip defaultValue={march} onValueChange={onValueChange} />);
    await userEvent.click(segment('day', 'End'));
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    await expect.element(segment('day', 'End')).toHaveTextContent('22');
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    await expect.element(segment('year', 'Start')).toHaveFocus();
    expect(range(onValueChange.mock.lastCall![0])).toEqual(['2024-03-10', '2024-03-22']);
  });
});

test('startName and endName submit each end of the range under its own name', async () => {
  renderUI(<Trip defaultValue={march} />);
  expect([...new FormData(form()).entries()]).toEqual([
    ['from', '2024-03-10'],
    ['to', '2024-03-20'],
  ]);
});

test('the range names come as a pair, and there is no single name', () => {
  // @ts-expect-error -- a range submits two values, so one `name` is not accepted.
  void (<DateRangeInput label="Trip" name="trip" />);
  // @ts-expect-error -- naming one end alone would drop the other from the form.
  void (<DateRangeInput label="Trip" startName="from" />);
  // @ts-expect-error -- naming one end alone would drop the other from the form.
  void (<DateRangeInput label="Trip" endName="to" />);
});

describe('DateRangeInput range order', () => {
  test('an end before the start blocks submit, marks the field invalid and says why', async () => {
    const onSubmit = vi.fn();
    renderUI(
      <div onSubmit={onSubmit}>
        <Trip defaultValue={march} />
      </div>,
    );
    await userEvent.click(segment('month', 'End'));
    await userEvent.keyboard('2');
    await userEvent.click(page.getByRole('button', { name: 'Save' }));
    expect(onSubmit).not.toHaveBeenCalled();
    await expect.element(page.getByText('Start date must be before end date.')).toBeVisible();
    await expect.element(segment('month', 'End')).toHaveAttribute('aria-invalid', 'true');
    await expect.element(segment('month', 'Start')).toHaveFocus();
    await expect
      .element(segment('month', 'Start'))
      .toHaveAccessibleDescription(/Start date must be before end date\.$/);
  });

  test('fixing the order clears the error and submits', async () => {
    const onSubmit = vi.fn();
    renderUI(
      <div onSubmit={onSubmit}>
        <Trip defaultValue={march} />
      </div>,
    );
    await userEvent.click(segment('month', 'End'));
    await userEvent.keyboard('2');
    await userEvent.click(page.getByRole('button', { name: 'Save' }));
    await expect.element(page.getByText('Start date must be before end date.')).toBeVisible();
    await userEvent.click(segment('month', 'End'));
    await userEvent.keyboard('4');
    await userEvent.click(page.getByRole('button', { name: 'Save' }));
    await vi.waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    await expect
      .element(page.getByText('Start date must be before end date.'))
      .not.toBeInTheDocument();
    expect(submitted()).toEqual(['2024-03-10', '2024-04-20']);
  });

  test('picking the later day first in the calendar still gives start before end', async () => {
    const onValueChange = vi.fn();
    renderUI(<Trip defaultValue={march} onValueChange={onValueChange} />);
    await userEvent.click(page.getByRole('button', { name: /Calendar/ }));
    await userEvent.click(page.getByRole('button', { name: /March 25, 2024/ }));
    await userEvent.click(page.getByRole('button', { name: /March 12, 2024/ }));
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(range(onValueChange.mock.lastCall![0])).toEqual(['2024-03-12', '2024-03-25']);
    await expect.element(segment('day', 'Start')).toHaveTextContent('12');
    await expect.element(segment('day', 'End')).toHaveTextContent('25');
  });
});

test('DateRangeInput is accessible', async () => {
  renderUI(<Trip defaultValue={march} description="Arrival to departure" />);
  await expectAccessible(page.getByRole('form', { name: 'Booking' }));
});
