import { page, userEvent } from 'vite-plus/test/browser';
import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';
import type { OverlayOpenChangeHandler } from '../overlays';
import { expectAccessible } from '../test/a11y';
import { emulateMedia, fakeClock, raf, viewport } from '../test/browser';
import { renderUI } from '../test/render';
import { TopNav } from './TopNav';

beforeEach(async () => {
  // No enter/exit motion: a closed popup is gone as soon as it closes.
  await emulateMedia({ reducedMotion: 'reduce' });
});

/**
 * A bar item by its label. Chromium names the link by its label alone, but the locator engine
 * ignores the CSS alt text on the width-reserving `::after` copy and appends it, so match a prefix.
 */
const barItem = (label: string) => page.getByRole('link', { name: label, exact: false });
const trigger = (label: string) => page.getByRole('button', { name: label });
const link = (name: string) => page.getByRole('link', { name, exact: false });
const reasons = (h: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) =>
  h.mock.calls.map(([open, d]) => [open, d.reason]);

type BarProps = {
  onSolutions?: OverlayOpenChangeHandler;
  onStartups?: () => void;
  /** The mega menus' hover/focus open delay. */
  megaOpenDelay?: number;
};

/**
 * For tests that click a mega trigger: the pointer reaches the trigger before the press, so a short
 * open delay could open the panel by hover first, and the press would only keep it open.
 */
const CLICK_ONLY = 60_000;

function Bar({ onSolutions, onStartups, megaOpenDelay = 20 }: BarProps) {
  return (
    <>
      <TopNav label="Main" heading={<TopNav.Heading heading="Acme" />}>
        <TopNav.Item label="Home" href="#home" selected />
        <TopNav.Menu
          label="Products"
          openDelay={20}
          closeDelay={40}
          items={[
            { id: 'analytics', title: 'Analytics', description: 'Track usage', href: '#analytics' },
            { id: 'billing', title: 'Billing', href: '#billing' },
          ]}
        />
        <TopNav.MegaMenu
          label="Solutions"
          openDelay={megaOpenDelay}
          closeDelay={40}
          onOpenChange={onSolutions}
          items={[
            { id: 'startups', title: 'For startups', onClick: onStartups },
            { id: 'teams', title: 'Large teams', href: '#teams' },
            { id: 'legacy', title: 'Legacy', href: '#legacy', disabled: true },
          ]}
          featured={
            <TopNav.MegaMenu.FeaturedCard
              title="New: Enterprise"
              description="Scale with confidence"
              href="#featured"
            />
          }
        />
        <TopNav.MegaMenu
          label="Resources"
          openDelay={megaOpenDelay}
          closeDelay={40}
          items={[{ id: 'blog', title: 'Blog', href: '#blog' }]}
        />
        <TopNav.Item label="Pricing" href="#pricing" />
      </TopNav>
      {/* Well clear of any open panel, so a click here is an outside click. */}
      <p style={{ marginTop: 480 }}>Page content</p>
    </>
  );
}

describe('TopNav bar', () => {
  test('is a named nav landmark; only the selected item is aria-current="page"', async () => {
    renderUI(<Bar />);
    await expect.element(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await expect.element(barItem('Home')).toHaveAttribute('aria-current', 'page');
    await expect.element(barItem('Pricing')).not.toHaveAttribute('aria-current');
  });

  test('Tab moves through the top-level items in order', async () => {
    renderUI(<Bar />);
    // A trigger opens its panel on focus after the open delay; stop the clock so Tab moves on.
    fakeClock();
    const order = [
      barItem('Home'),
      trigger('Products'),
      trigger('Solutions'),
      trigger('Resources'),
      barItem('Pricing'),
    ];
    for (const item of order) {
      await userEvent.tab();
      expect(document.activeElement).toBe(item.element());
    }
  });
});

describe('TopNav.MegaMenu', () => {
  test('click opens the panel (trigger-press) and a second click closes it', async () => {
    const onSolutions = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Bar onSolutions={onSolutions} megaOpenDelay={CLICK_ONLY} />);
    const solutions = trigger('Solutions');
    await expect.element(solutions).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(solutions);
    await expect.element(link('Large teams')).toBeVisible();
    await expect.element(solutions).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(solutions);
    await expect.element(link('Large teams')).not.toBeInTheDocument();
    await expect.element(solutions).toHaveAttribute('aria-expanded', 'false');
    expect(reasons(onSolutions).filter(([, r]) => r === 'trigger-press')).toEqual([
      [true, 'trigger-press'],
      [false, 'trigger-press'],
    ]);
  });

  test('a click on the trigger after hovering it keeps the panel open', async () => {
    renderUI(<Bar />);
    await userEvent.hover(trigger('Solutions'));
    await expect.element(link('Large teams')).toBeVisible();
    await userEvent.click(trigger('Solutions'));
    await raf();
    expect(link('Large teams').query()).not.toBeNull();
  });

  test('hover opens the panel (hover); leaving the trigger and panel closes it', async () => {
    const onSolutions = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Bar onSolutions={onSolutions} />);
    await userEvent.hover(trigger('Solutions'));
    await expect.element(link('Large teams')).toBeVisible();
    await expect.element(page.getByText('New: Enterprise')).toBeVisible();
    const advance = fakeClock();
    // The pointer travels from the trigger onto the panel: far past the close delay, still open.
    await userEvent.hover(link('Large teams'));
    advance(1000);
    expect(link('Large teams').query()).not.toBeNull();
    await userEvent.hover(page.getByText('Page content'));
    advance(39);
    expect(link('Large teams').query()).not.toBeNull();
    advance(1);
    await raf();
    expect(link('Large teams').query()).toBeNull();
    expect(reasons(onSolutions)).toEqual([
      [true, 'hover'],
      [false, 'hover'],
    ]);
  });

  test('keyboard: focus on the trigger opens the panel (focus)', async () => {
    const onSolutions = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Bar onSolutions={onSolutions} />);
    // Stop the clock while tabbing: Products opens on focus too, and once open Tab enters it.
    const advance = fakeClock();
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    expect(document.activeElement).toBe(trigger('Solutions').element());
    advance(20);
    await raf();
    expect(link('Large teams').query()).not.toBeNull();
    expect(trigger('Solutions').element().getAttribute('aria-expanded')).toBe('true');
    expect(reasons(onSolutions)).toEqual([[true, 'focus']]);
  });

  test('keyboard: Tab into the panel keeps it open', async () => {
    renderUI(<Bar megaOpenDelay={CLICK_ONLY} />);
    await userEvent.click(trigger('Solutions'));
    await expect.element(link('Large teams')).toBeVisible();
    const advance = fakeClock();
    await userEvent.tab();
    expect(document.activeElement).toBe(
      page.getByRole('button', { name: 'For startups' }).element(),
    );
    // Far past the close delay: focus inside the panel keeps it open.
    advance(1000);
    await raf();
    expect(link('Large teams').query()).not.toBeNull();
    expect(document.activeElement).toBe(
      page.getByRole('button', { name: 'For startups' }).element(),
    );
  });

  test('Enter and Space on the trigger toggle the panel', async () => {
    renderUI(<Bar />);
    // Stop the focus-open timer, so only the key presses open and close the panel.
    fakeClock();
    (trigger('Solutions').element() as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    await raf();
    expect(link('Large teams').query()).not.toBeNull();
    expect(trigger('Solutions').element().getAttribute('aria-expanded')).toBe('true');
    await userEvent.keyboard('{Enter}');
    await raf();
    expect(link('Large teams').query()).toBeNull();
    await userEvent.keyboard(' ');
    await raf();
    expect(link('Large teams').query()).not.toBeNull();
  });

  test('Escape on the trigger closes the panel and keeps it closed', async () => {
    const onSolutions = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Bar onSolutions={onSolutions} megaOpenDelay={CLICK_ONLY} />);
    await userEvent.click(trigger('Solutions'));
    await expect.element(link('Large teams')).toBeVisible();
    const advance = fakeClock();
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(link('Large teams').query()).toBeNull();
    expect(document.activeElement).toBe(trigger('Solutions').element());
    // The trigger is focused again, which must not reopen the panel after the open delay.
    advance(1000);
    await raf();
    expect(link('Large teams').query()).toBeNull();
    expect(reasons(onSolutions).slice(-1)[0]).toEqual([false, 'escape-key']);
  });

  test('Escape from an item in the panel closes it and returns focus to the trigger', async () => {
    renderUI(<Bar megaOpenDelay={CLICK_ONLY} />);
    await userEvent.click(trigger('Solutions'));
    const teams = link('Large teams');
    await expect.element(teams).toBeVisible();
    (teams.element() as HTMLElement).focus();
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(teams.query()).toBeNull();
    expect(document.activeElement).toBe(trigger('Solutions').element());
  });

  test('an outside click closes it (outside-press)', async () => {
    const onSolutions = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Bar onSolutions={onSolutions} megaOpenDelay={CLICK_ONLY} />);
    await userEvent.click(trigger('Solutions'));
    await expect.element(link('Large teams')).toBeVisible();
    await userEvent.click(page.getByText('Page content'));
    await expect.element(link('Large teams')).not.toBeInTheDocument();
    expect(reasons(onSolutions).slice(-1)[0]).toEqual([false, 'outside-press']);
  });

  test('a click inside the panel keeps it open', async () => {
    await page.viewport(1024, 768);
    renderUI(<Bar megaOpenDelay={CLICK_ONLY} />);
    await userEvent.click(trigger('Solutions'));
    await expect.element(link('Large teams')).toBeVisible();
    const advance = fakeClock();
    await userEvent.click(page.getByText('Scale with confidence'));
    advance(1000);
    await raf();
    expect(link('Large teams').query()).not.toBeNull();
  });

  test('only one menu is open at a time', async () => {
    renderUI(<Bar megaOpenDelay={CLICK_ONLY} />);
    await userEvent.click(trigger('Solutions'));
    await expect.element(link('Large teams')).toBeVisible();
    await userEvent.click(trigger('Resources'));
    await expect.element(link('Blog')).toBeVisible();
    await expect.element(link('Large teams')).not.toBeInTheDocument();
    await expect.element(trigger('Solutions')).toHaveAttribute('aria-expanded', 'false');
    // Hovering the hover-card menu closes the open mega panel as well.
    await userEvent.hover(trigger('Products'));
    await expect.element(link('Analytics')).toBeVisible();
    await expect.element(link('Blog')).not.toBeInTheDocument();
  });

  /** The open mega panel: the nearest box holding both an item and the featured card. */
  function megaPanel(): HTMLElement {
    const card = page.getByText('Scale with confidence').element();
    let panel = link('Large teams').element() as HTMLElement;
    while (!panel.contains(card)) panel = panel.parentElement!;
    return panel;
  }

  test.each([1024, 400])('the panel spans the bar, directly below it (%ipx)', async (width) => {
    await page.viewport(width, 768);
    renderUI(<Bar megaOpenDelay={CLICK_ONLY} />);
    await userEvent.click(trigger('Solutions'));
    await expect.element(link('Large teams')).toBeVisible();
    await raf();
    const bar = page.getByRole('navigation', { name: 'Main' }).element().getBoundingClientRect();
    const r = megaPanel().getBoundingClientRect();
    expect(Math.abs(r.left - bar.left)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.right - bar.right)).toBeLessThanOrEqual(1);
    expect(Math.abs(r.top - bar.bottom)).toBeLessThanOrEqual(1);
    expect(r.bottom).toBeLessThanOrEqual(viewport().bottom);
    // It is painted above the page content below the bar.
    const item = link('Large teams').element().getBoundingClientRect();
    const hit = document.elementFromPoint(item.left + item.width / 2, item.top + item.height / 2);
    expect(link('Large teams').element().contains(hit)).toBe(true);
  });

  test('items: onClick fires; a disabled item is disabled', async () => {
    const onStartups = vi.fn();
    renderUI(<Bar onStartups={onStartups} megaOpenDelay={CLICK_ONLY} />);
    await userEvent.click(trigger('Solutions'));
    await userEvent.click(page.getByRole('button', { name: 'For startups' }));
    expect(onStartups).toHaveBeenCalledTimes(1);
    await expect.element(link('Legacy')).toHaveAttribute('aria-disabled', 'true');
  });

  test('an open panel passes axe', async () => {
    renderUI(<Bar megaOpenDelay={CLICK_ONLY} />);
    await userEvent.click(trigger('Solutions'));
    await expect.element(link('Large teams')).toBeVisible();
    await expectAccessible(page.getByRole('navigation', { name: 'Main' }));
  });
});

describe('TopNav.Menu', () => {
  test('hover opens its items; leaving closes them', async () => {
    renderUI(<Bar />);
    await userEvent.hover(trigger('Products'));
    await expect.element(link('Analytics')).toBeVisible();
    await expect.element(page.getByText('Track usage')).toBeVisible();
    await userEvent.hover(page.getByText('Page content'));
    await expect.element(link('Analytics')).not.toBeInTheDocument();
  });

  test('keyboard: focus opens it, Tab reaches its items, Escape on the trigger closes it', async () => {
    renderUI(<Bar />);
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(trigger('Products')).toHaveFocus();
    await expect.element(link('Analytics')).toBeVisible();
    await userEvent.tab();
    await expect.element(link('Analytics')).toHaveFocus();
    const advance = fakeClock();
    // Focus returns to the trigger of the open menu.
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(trigger('Products').element());
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(link('Analytics').query()).toBeNull();
    // Far past the open delay: the focus that came back must not reopen the menu.
    advance(1000);
    await raf();
    expect(link('Analytics').query()).toBeNull();
    expect(document.activeElement).toBe(trigger('Products').element());
  });

  test.fails('Escape from an item closes it and returns focus to the trigger (#398)', async () => {
    renderUI(<Bar />);
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(link('Analytics')).toBeVisible();
    await userEvent.tab();
    await expect.element(link('Analytics')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(link('Analytics').query()).toBeNull();
    expect(document.activeElement).toBe(trigger('Products').element());
  });

  test('an outside click closes it', async () => {
    renderUI(<Bar />);
    await userEvent.hover(trigger('Products'));
    await expect.element(link('Analytics')).toBeVisible();
    await userEvent.click(page.getByText('Page content'));
    await expect.element(link('Analytics')).not.toBeInTheDocument();
  });

  test('the popup sits below its trigger, aligned to its start edge', async () => {
    await page.viewport(1024, 768);
    renderUI(<Bar />);
    await userEvent.hover(trigger('Products'));
    await expect.element(link('Analytics')).toBeVisible();
    await raf();
    const t = trigger('Products').element().getBoundingClientRect();
    const popup = page.getByRole('dialog').element().getBoundingClientRect();
    expect(popup.top).toBeGreaterThanOrEqual(t.bottom - 1);
    expect(Math.abs(popup.left - t.left)).toBeLessThanOrEqual(1);
  });

  test.fails('an open menu passes axe: its popup is a named dialog (#398)', async () => {
    renderUI(<Bar />);
    await userEvent.hover(trigger('Products'));
    await expect.element(link('Analytics')).toBeVisible();
    await expectAccessible(page.getByRole('navigation', { name: 'Main' }));
  });
});
