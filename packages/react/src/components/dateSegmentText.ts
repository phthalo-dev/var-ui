import type { DateSegmentProps } from 'react-aria-components';

type Segment = DateSegmentProps['segment'];

/** U+202F NARROW NO-BREAK SPACE. */
export const NARROW_NO_BREAK_SPACE = String.fromCharCode(0x202f);

/**
 * ICU builds disagree on the space before AM/PM: CLDR 42+ data has U+202F, and other builds a
 * plain space. A server and a browser with different builds would render different literal text,
 * and React would fail to hydrate the field. Literal segments render with plain spaces, so both
 * sides agree.
 */
export function plainDateSegment(segment: Segment): Segment {
  if (segment.type !== 'literal' || !segment.text.includes(NARROW_NO_BREAK_SPACE)) return segment;
  return { ...segment, text: segment.text.split(NARROW_NO_BREAK_SPACE).join(' ') };
}
