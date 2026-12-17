import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import type { AppShellMobileBreakpoint } from '@var-ui/core';
import { useHeadroom } from '../hooks/useHeadroom';
import { expectAccessible } from '../test/a11y';
import { raf, settled } from '../test/browser';
import { renderUI } from '../test/render';
import { AppShell, type AppShellProps } from './AppShell';

const skipLink = () => page.getByRole('link', { name: 'Skip to content' });
const header = () => page.getByRole('banner');
const main = () => page.getByRole('main');
const sideLink = () => page.getByRole('link', { name: 'Settings', includeHidden: true });
const asideLink = () => page.getByRole('link', { name: 'On this page', includeHidden: true });
const shown = (link: ReturnType<typeof sideLink>) => link.element().checkVisibility();

function Shell(props: Partial<AppShellProps>) {
  return (
    <AppShell
      topNav={<a href="#home">Home</a>}
      sideNav={
        <nav aria-label="Sections">
          <a href="#settings">Settings</a>
        </nav>
      }
      aside={<a href="#toc">On this page</a>}
      {...props}
    >
      <button type="button">Save draft</button>
      <div style={{ height: 3000 }} />
    </AppShell>
  );
}

/**
 * Scroll and wait for the scroll event: events coalesce per frame, so a second move before the
 * next frame would be seen as one. Instant, past the theme's smooth `scroll-behavior`.
 */
async function scrollTo(el: Element, top: number) {
  el.scrollTo({ top, behavior: 'instant' });
  await raf();
}
const scrollWindow = (top: number) => scrollTo(document.scrollingElement!, top);

describe('AppShell skip link', () => {
  test('is the first tab stop, shows on focus, and moves keyboard focus past the chrome into main', async () => {
    await page.viewport(1024, 700);
    renderUI(<Shell />);
    // Visually hidden until focused.
    expect(skipLink().element().getBoundingClientRect().width).toBeLessThanOrEqual(1);

    await userEvent.tab();
    await expect.element(skipLink()).toHaveFocus();
    const box = skipLink().element().getBoundingClientRect();
    expect(box.width).toBeGreaterThan(20);
    expect(box.top).toBeGreaterThanOrEqual(0);
    expect(box.left).toBeGreaterThanOrEqual(0);
    await expectAccessible(page.getByRole('link', { name: 'Skip to content' }));

    await userEvent.keyboard('{Enter}');
    // The next Tab starts from main, skipping the top nav and side nav links.
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Save draft' })).toHaveFocus();
  });

  test('without it, Tab walks through the chrome first', async () => {
    await page.viewport(1024, 700);
    renderUI(<Shell />);
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(page.getByRole('link', { name: 'Home' })).toHaveFocus();
  });
});

describe('AppShell mobile breakpoint', () => {
  test.each([
    ['md', 768],
    ['sm', 640],
    ['lg', 1024],
  ] as const)(
    'mobileBreakpoint="%s": the side nav and aside hide below %ipx and come back at it',
    async (mobileBreakpoint, px) => {
      await page.viewport(px, 700);
      renderUI(<Shell mobileBreakpoint={mobileBreakpoint as AppShellMobileBreakpoint} />);
      expect(shown(sideLink())).toBe(true);
      expect(shown(asideLink())).toBe(true);
      // Desktop layout: the side nav sits beside main, not above it.
      const side = sideLink().element().getBoundingClientRect();
      expect(side.right).toBeLessThanOrEqual(main().element().getBoundingClientRect().left + 1);

      await page.viewport(px - 1, 700);
      await expect.poll(() => shown(sideLink())).toBe(false);
      expect(shown(asideLink())).toBe(false);
      // Mobile layout: main spans the width under the header.
      const m = main().element().getBoundingClientRect();
      expect(m.left).toBeLessThanOrEqual(1);
      expect(m.top).toBeGreaterThanOrEqual(header().element().getBoundingClientRect().bottom - 1);

      await page.viewport(px, 700);
      await expect.poll(() => shown(sideLink())).toBe(true);
      expect(shown(asideLink())).toBe(true);
    },
  );

  test('mobileBreakpoint="none" keeps the desktop layout at phone width', async () => {
    await page.viewport(360, 700);
    renderUI(<Shell mobileBreakpoint="none" />);
    expect(shown(sideLink())).toBe(true);
  });
});

/** The header is out of view: slid up past the top of the shell. */
const headerHidden = () => header().element().getBoundingClientRect().bottom <= 1;
/** The header has left its place at the top of the shell, even partly. */
const headerMoved = () => header().element().getBoundingClientRect().top < -0.5;

describe('AppShell headroom', () => {
  test('the header hides on scroll down and comes back on scroll up', async () => {
    await page.viewport(1024, 700);
    renderUI(<Shell headroom />);
    const scroller = main().element();
    expect(headerHidden()).toBe(false);

    await scrollTo(scroller, 400);
    await expect.poll(headerHidden).toBe(true);
    await scrollTo(scroller, 800);
    await expect.poll(headerHidden).toBe(true);

    await scrollTo(scroller, 700);
    await expect.poll(headerHidden).toBe(false);
    await scrollTo(scroller, 900);
    await expect.poll(headerHidden).toBe(true);
    await scrollTo(scroller, 0);
    await expect.poll(headerHidden).toBe(false);
  });

  test('fixedAt keeps the header until the content has scrolled that far', async () => {
    await page.viewport(1024, 700);
    renderUI(<Shell headroom={{ fixedAt: 200 }} />);
    const scroller = main().element();
    await scrollTo(scroller, 150);
    // A hide would have started its slide by now: let it finish, then check nothing moved.
    await settled(header().element());
    expect(headerMoved()).toBe(false);
    await scrollTo(scroller, 300);
    await expect.poll(headerHidden).toBe(true);
  });

  test('without headroom the header stays put while main scrolls', async () => {
    await page.viewport(1024, 700);
    renderUI(<Shell />);
    await scrollTo(main().element(), 600);
    await settled(header().element());
    expect(headerMoved()).toBe(false);
  });
});

describe('useHeadroom on the window', () => {
  function Page() {
    const { pinned } = useHeadroom();
    return (
      <>
        <p role="status">{pinned ? 'Header shown' : 'Header hidden'}</p>
        <div style={{ height: 4000 }} />
      </>
    );
  }

  test('unpins on scroll down and pins again on scroll up', async () => {
    await page.viewport(800, 600);
    renderUI(<Page />);
    const status = page.getByRole('status');
    await expect.element(status).toHaveTextContent('Header shown');
    await scrollWindow(500);
    await expect.element(status).toHaveTextContent('Header hidden');
    await scrollWindow(300);
    await expect.element(status).toHaveTextContent('Header shown');
    await scrollWindow(0);
    await expect.element(status).toHaveTextContent('Header shown');
  });
});

describe('AppShell disabled', () => {
  const saveDraft = () => page.getByRole('button', { name: 'Save draft' });
  const inset = () => {
    const outer = main().element().getBoundingClientRect();
    const inner = saveDraft().element().getBoundingClientRect();
    return { top: inner.top - outer.top, left: inner.left - outer.left };
  };

  test('renders only main, which fills the viewport and scrolls inside', async () => {
    await page.viewport(1024, 700);
    renderUI(<Shell disabled />);
    await expect.element(main()).toBeVisible();
    await expect.element(header()).not.toBeInTheDocument();
    await expect.element(skipLink()).not.toBeInTheDocument();
    const box = main().element().getBoundingClientRect();
    expect(box.top).toBe(0);
    expect(box.height).toBe(700);
    expect(inset()).toEqual({ top: 0, left: 0 });

    await scrollTo(main().element(), 500);
    expect(main().element().scrollTop).toBe(500);
    expect(document.scrollingElement!.scrollTop).toBe(0);
  });

  test('keeps contentPadding around the content', async () => {
    await page.viewport(1024, 700);
    renderUI(<Shell disabled contentPadding="lg" />);
    const { top, left } = inset();
    expect(top).toBeGreaterThan(0);
    expect(left).toBe(top);
    expect(main().element().getBoundingClientRect().height).toBe(700);
  });

  test('height="stretch" fills its container and height="auto" fits the content', async () => {
    await page.viewport(1024, 700);
    const { rerender } = renderUI(
      <div style={{ height: 400 }}>
        <Shell disabled height="stretch" contentPadding="md" />
      </div>,
    );
    expect(main().element().getBoundingClientRect().height).toBe(400);
    expect(main().element().scrollHeight).toBeGreaterThan(400);

    rerender(
      <div style={{ height: 400 }}>
        <Shell disabled height="auto" />
      </div>,
    );
    expect(main().element().getBoundingClientRect().height).toBeGreaterThan(3000);
  });
});
