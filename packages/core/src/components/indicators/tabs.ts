import { observeSlidingIndicator, positionSlidingIndicator } from './sliding';

/** CSS custom properties updated by `positionTabsIndicator` on the tabs list element. */
export const tabsIndicatorCssVars = {
  x: '--var-ui-tabs-indicatorx',
  width: '--var-ui-tabs-indicatorwidth',
  opacity: '--var-ui-tabs-indicatoropacity',
  y: '--var-ui-tabs-indicatory',
  height: '--var-ui-tabs-indicatorheight',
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
