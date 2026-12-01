// @vitest-environment jsdom
import { describe, expect, it } from 'vite-plus/test';
import { pickActiveHeadingByPosition, resolveActiveHeading } from '../src/components/toc/spy';

describe('pickActiveHeadingByPosition', () => {
  it.each([
    { clientHeight: 0, scrollHeight: 0, scrollTop: 0, expected: 'first' },
    { clientHeight: 100, scrollHeight: 100, scrollTop: 0, expected: 'first' },
    { clientHeight: 100, scrollHeight: 200, scrollTop: 95, expected: 'first' },
    { clientHeight: 100, scrollHeight: 200, scrollTop: 96, expected: 'last' },
    { clientHeight: 100, scrollHeight: 200, scrollTop: 100, expected: 'last' },
  ])(
    'selects $expected for scroll dimensions $clientHeight/$scrollHeight/$scrollTop',
    (metrics) => {
      const container = document.createElement('div');
      Object.defineProperties(container, {
        clientHeight: { value: metrics.clientHeight },
        scrollHeight: { value: metrics.scrollHeight },
        scrollTop: { value: metrics.scrollTop },
      });

      expect(pickActiveHeadingByPosition(['first', 'last'], container)).toBe(metrics.expected);
    },
  );
});

describe('resolveActiveHeading', () => {
  it('prefers the last intersecting heading in document order', () => {
    const intersecting = new Map([
      ['examples', true],
      ['default', true],
      ['props', false],
    ]);

    expect(resolveActiveHeading(['examples', 'default', 'props'], intersecting, null)).toBe(
      'default',
    );
  });
});
