import { describe, expect, it } from 'vite-plus/test';
import { segmentedControlIndicatorCssVars } from '../src/components/indicators/segmented-control';
import { tabsIndicatorCssVars } from '../src/components/indicators/tabs';
import { tocIndicatorCssVars } from '../src/components/indicators/toc';
import { topNavIndicatorCssVars } from '../src/components/indicators/top-nav';
import { segmentedControl } from '../src/components/segmentedControl';
import { tabs } from '../src/components/tabs';
import { toc } from '../src/components/toc';
import { topNav } from '../src/components/topNav';

// The indicator scripts hard-code the variable names so the Astro bundles don't pull in the
// recipes. If a name drifts from the recipe's, the indicator stops moving.
describe('indicator scripts write the variables their recipe reads', () => {
  it.each([
    ['tabs', tabsIndicatorCssVars, tabs.vars],
    ['segmented control', segmentedControlIndicatorCssVars, segmentedControl.vars],
    ['top nav', topNavIndicatorCssVars, topNav.vars],
  ] as const)('%s', (_, script, vars) => {
    expect(script).toEqual({
      x: vars.indicatorX.name,
      width: vars.indicatorWidth.name,
      opacity: vars.indicatorOpacity.name,
    });
  });

  it('toc', () => {
    expect(tocIndicatorCssVars).toEqual({
      y: toc.vars.indicatorY.name,
      height: toc.vars.indicatorHeight.name,
      opacity: toc.vars.indicatorOpacity.name,
    });
  });
});
