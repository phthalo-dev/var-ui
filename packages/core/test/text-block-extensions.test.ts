import { getRegisteredCss } from 'typestyles';
import { describe, expect, it } from 'vite-plus/test';
import { textBlock } from '../src/components/typography';

/** CSS block for `data-{axis}` on the text-block recipe (boolean variants drop the value). */
function rule(matcher: string): string {
  const css = getRegisteredCss();
  return (
    css.split('}').find((block) => block.includes('text-block') && block.includes(matcher)) ?? ''
  );
}

describe('textBlock extensions', () => {
  it('bold weight maps to the bold token', () => {
    textBlock({ weight: 'bold' });
    expect(rule('data-weight="bold"')).toMatch(/font-weight:\s*var\(--var-ui-fontWeight-bold/);
  });
});
