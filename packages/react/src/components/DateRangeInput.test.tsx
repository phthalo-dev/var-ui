import { CalendarDate } from '@internationalized/date';
import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { IconProvider } from '../icons';
import { DateRangeInput } from './DateRangeInput';

const value = {
  start: new CalendarDate(2024, 3, 10),
  end: new CalendarDate(2024, 3, 20),
};

describe('DateRangeInput', () => {
  it('renders the label', () => {
    render(
      <IconProvider icons={{}}>
        <DateRangeInput label="Trip dates" value={value} onValueChange={() => {}} />
      </IconProvider>,
    );
    expect(screen.getByText('Trip dates')).toBeTruthy();
  });

  it('renders both a start and end segment group', () => {
    render(
      <IconProvider icons={{}}>
        <DateRangeInput label="Trip dates" value={value} onValueChange={() => {}} />
      </IconProvider>,
    );
    // Each date is split into month/day/year segments; two groups means six
    // spinbutton-role segments total (three per date).
    const segments = screen.getAllByRole('spinbutton');
    expect(segments).toHaveLength(6);
    expect(screen.getByText('10')).toBeTruthy();
    expect(screen.getByText('20')).toBeTruthy();
  });
});
