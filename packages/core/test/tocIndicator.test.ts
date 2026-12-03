// @vitest-environment jsdom
import { describe, expect, it } from 'vite-plus/test';
import { positionTocIndicator, tocIndicatorCssVars } from '../src/components/indicators/toc';

describe('positionTocIndicator', () => {
  it('positions the indicator to match the active list item', () => {
    const list = document.createElement('ol');

    const item = document.createElement('li');
    item.getBoundingClientRect = () => ({ height: 32 }) as DOMRect;
    Object.defineProperty(item, 'offsetTop', { value: 48, configurable: true });
    Object.defineProperty(item, 'offsetHeight', { value: 32, configurable: true });

    const link = document.createElement('a');
    link.href = '#examples';
    item.append(link);
    list.append(item);

    positionTocIndicator(list, link);

    expect(list.style.getPropertyValue(tocIndicatorCssVars.y)).toBe('48px');
    expect(list.style.getPropertyValue(tocIndicatorCssVars.height)).toBe('32px');
    expect(list.style.getPropertyValue(tocIndicatorCssVars.opacity)).toBe('1');
  });

  it('hides the indicator when there is no active link', () => {
    const list = document.createElement('ol');

    positionTocIndicator(list, null);

    expect(list.style.getPropertyValue(tocIndicatorCssVars.opacity)).toBe('0');
  });
});
