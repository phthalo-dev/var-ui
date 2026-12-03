// @vitest-environment jsdom
import { describe, expect, it } from 'vite-plus/test';
import { positionTabsIndicator, tabsIndicatorCssVars } from '../src/components/indicators/tabs';

describe('positionTabsIndicator', () => {
  it('positions the indicator to match the active tab', () => {
    const list = document.createElement('div');

    const tab = document.createElement('button');
    tab.setAttribute('role', 'tab');
    Object.defineProperty(tab, 'offsetLeft', { value: 24, configurable: true });
    Object.defineProperty(tab, 'offsetWidth', { value: 80, configurable: true });
    list.append(tab);

    positionTabsIndicator(list, tab);

    expect(list.style.getPropertyValue(tabsIndicatorCssVars.x)).toBe('24px');
    expect(list.style.getPropertyValue(tabsIndicatorCssVars.width)).toBe('80px');
    expect(list.style.getPropertyValue(tabsIndicatorCssVars.opacity)).toBe('1');
  });

  it('hides the indicator when there is no active tab', () => {
    const list = document.createElement('div');

    positionTabsIndicator(list, null);

    expect(list.style.getPropertyValue(tabsIndicatorCssVars.opacity)).toBe('0');
  });
});
