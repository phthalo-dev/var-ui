import { tabs } from '../tabs';
import { observeSlidingIndicator, positionSlidingIndicator } from './sliding';

/** CSS custom properties updated by `positionTabsIndicator` on the tabs list element. */
export const tabsIndicatorCssVars = {
  x: tabs.vars.indicatorX.name,
  width: tabs.vars.indicatorWidth.name,
  opacity: tabs.vars.indicatorOpacity.name,
  y: tabs.vars.indicatorY.name,
  height: tabs.vars.indicatorHeight.name,
} as const;

/** The selected tab (`data-selected`) directly inside a tabs list. */
export function getActiveTab(list: HTMLElement): HTMLElement | null {
  return list.querySelector<HTMLElement>(':scope > [data-selected]');
}

/** Position the shared tabs indicator to match the active tab. */
export function positionTabsIndicator(list: HTMLElement, activeTab: HTMLElement | null): void {
  positionSlidingIndicator(
    list,
    activeTab && activeTab.parentElement === list ? activeTab : null,
    tabsIndicatorCssVars,
  );
}

/**
 * Keep the tabs underline under the `data-selected` tab: it slides when the selection moves and
 * follows layout, font and content changes, and it is placed before the first paint without
 * sliding in. Returns a cleanup function that disconnects the observers.
 */
export function observeTabsIndicator(list: HTMLElement): () => void {
  return observeSlidingIndicator(list, {
    cssVars: tabsIndicatorCssVars,
    getActive: getActiveTab,
    attributes: ['data-selected'],
  });
}
