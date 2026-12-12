import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Breadcrumbs, type BreadcrumbItemData } from './Breadcrumbs';

const TRAIL: BreadcrumbItemData[] = [
  { id: 'home', label: 'Home', href: '#home' },
  { id: 'projects', label: 'Projects', href: '#projects' },
  { id: 'acme', label: 'Acme', href: '#acme' },
  { id: 'settings', label: 'Settings', href: '#settings' },
  { id: 'current', label: 'Billing' },
];

const trail = () => page.getByRole('navigation', { name: 'Breadcrumb' });
const crumbs = () =>
  trail()
    .getByRole('listitem')
    .elements()
    .map((li) => li.textContent);

describe('Breadcrumbs', () => {
  test('a named nav landmark listing every crumb; the last one is the current page and goes nowhere', async () => {
    renderUI(<Breadcrumbs items={TRAIL} />);
    await expect.element(trail()).toBeVisible();
    expect(crumbs()).toEqual(['Home', 'Projects', 'Acme', 'Settings', 'Billing']);
    const current = page.getByRole('link', { name: 'Billing' });
    await expect.element(current).toHaveAttribute('aria-current', 'page');
    await expect.element(current).toHaveAttribute('aria-disabled', 'true');
    await expect.element(current).not.toHaveAttribute('href');
    for (const label of ['Home', 'Projects', 'Acme', 'Settings']) {
      await expect
        .element(page.getByRole('link', { name: label }))
        .not.toHaveAttribute('aria-current');
    }
    await expectAccessible(trail());
  });

  test('label names the landmark', async () => {
    renderUI(<Breadcrumbs label="You are here" items={TRAIL} />);
    await expect.element(page.getByRole('navigation', { name: 'You are here' })).toBeVisible();
  });

  test('Tab visits the links in order and skips the current page; Enter reports the id', async () => {
    const onAction = vi.fn();
    renderUI(<Breadcrumbs items={TRAIL} onAction={onAction} />);
    for (const label of ['Home', 'Projects', 'Acme', 'Settings']) {
      await userEvent.tab();
      await expect.element(page.getByRole('link', { name: label })).toHaveFocus();
    }
    await userEvent.keyboard('{Enter}');
    expect(onAction).toHaveBeenLastCalledWith('settings');
    await userEvent.tab();
    expect(trail().element().contains(document.activeElement)).toBe(false);
  });

  test('a click reports the pressed crumb id; the current crumb reports nothing', async () => {
    const onAction = vi.fn();
    renderUI(<Breadcrumbs items={TRAIL} onAction={onAction} />);
    await userEvent.click(page.getByRole('link', { name: 'Projects' }));
    expect(onAction).toHaveBeenCalledWith('projects');
    await userEvent.click(trail().getByText('Billing'), { force: true });
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  describe('collapsed (maxItems)', () => {
    test('hides the middle behind a named button; clicking it shows the whole trail', async () => {
      renderUI(<Breadcrumbs items={TRAIL} maxItems={3} />);
      const expand = page.getByRole('button', { name: 'Show all breadcrumbs' });
      await expect.element(expand).toBeVisible();
      expect(crumbs()).toEqual(['Home', '…', 'Billing']);
      await expect.element(trail().getByText('Billing')).toHaveAttribute('aria-current', 'page');
      await expectAccessible(trail());
      await userEvent.click(expand);
      await expect.element(page.getByRole('link', { name: 'Projects' })).toBeVisible();
      expect(crumbs()).toEqual(['Home', 'Projects', 'Acme', 'Settings', 'Billing']);
    });

    test('itemsBeforeCollapse / itemsAfterCollapse set the windows either side', async () => {
      renderUI(
        <Breadcrumbs items={TRAIL} maxItems={4} itemsBeforeCollapse={2} itemsAfterCollapse={2} />,
      );
      await expect.element(trail()).toBeVisible();
      expect(crumbs()).toEqual(['Home', 'Projects', '…', 'Settings', 'Billing']);
    });

    test('expanding from the keyboard moves focus to the first revealed crumb', async () => {
      renderUI(<Breadcrumbs items={TRAIL} maxItems={3} />);
      await userEvent.tab();
      await userEvent.tab();
      await expect
        .element(page.getByRole('button', { name: 'Show all breadcrumbs' }))
        .toHaveFocus();
      await userEvent.keyboard('{Enter}');
      // The button is gone; focus lands on what it revealed, not on <body>.
      await expect.element(page.getByRole('link', { name: 'Projects' })).toHaveFocus();
      await userEvent.tab();
      await expect.element(page.getByRole('link', { name: 'Acme' })).toHaveFocus();
    });
  });
});
