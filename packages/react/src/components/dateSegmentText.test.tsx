import { CalendarDate, CalendarDateTime, Time } from '@internationalized/date';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { DateInput } from './DateInput';
import { DateRangeInput } from './DateRangeInput';
import { DateTimeInput } from './DateTimeInput';
import { NARROW_NO_BREAK_SPACE } from './dateSegmentText';
import { TimeInput } from './TimeInput';

// ICU builds disagree on the space before AM/PM (see dateSegmentText.ts). Server rendering
// with an ICU that emits U+202F must produce the same markup as one that emits a plain space.
function icuWithNarrowSpaces() {
  const proto = Intl.DateTimeFormat.prototype;
  const original = Object.getOwnPropertyDescriptor(proto, 'formatToParts')?.value as (
    this: Intl.DateTimeFormat,
    date?: Date | number,
  ) => Intl.DateTimeFormatPart[];
  vi.spyOn(proto, 'formatToParts').mockImplementation(function (this: Intl.DateTimeFormat, date) {
    return original
      .call(this, date)
      .map((part) =>
        part.type === 'literal'
          ? { ...part, value: part.value.split(' ').join(NARROW_NO_BREAK_SPACE) }
          : part,
      );
  });
}

afterEach(() => vi.restoreAllMocks());

describe('date and time segments render the same text whatever ICU build formats them', () => {
  it.each([
    ['TimeInput', <TimeInput label="Start" defaultValue={new Time(9, 30)} />],
    [
      'DateTimeInput',
      <DateTimeInput label="At" defaultValue={new CalendarDateTime(2026, 1, 2, 9, 30)} />,
    ],
    ['DateInput', <DateInput label="On" defaultValue={new CalendarDate(2026, 1, 2)} />],
    [
      'DateRangeInput',
      <DateRangeInput
        label="Between"
        defaultValue={{ start: new CalendarDate(2026, 1, 2), end: new CalendarDate(2026, 1, 9) }}
      />,
    ],
  ])('%s', (_name, ui) => {
    const plain = renderToString(ui);
    icuWithNarrowSpaces();
    const narrow = renderToString(ui);
    expect(narrow).not.toContain(NARROW_NO_BREAK_SPACE);
    expect(narrow).toBe(plain);
  });
});
