import type { Locator, Page } from 'playwright';
import { describe, test, type ExpectStatic } from 'vite-plus/test';
import { demoRoot, useBrowser, visit } from './browser';

/**
 * Cross-framework behaviour (#368 E2, #367): each scenario is written once, by role, label and
 * text, and runs against the React and the Astro rendering of the same demo. A component whose
 * Astro script behaves differently from its React counterpart fails one of the two runs.
 *
 * Scenarios assert what a user or assistive technology observes (roles, names, `aria-*` state,
 * focus, visibility), never class names. Where the two demos differ only in content (a label,
 * an extra item), the scenario uses what both have.
 */
const browser = useBrowser();

/** Checks that retry until they pass; each takes a label for its failure message. */
type Check = {
  /** `read()` eventually returns `want`. */
  is: <T>(what: string, read: () => Promise<T>, want: T) => Promise<void>;
  attr: (what: string, el: Locator, name: string, want: string | null) => Promise<void>;
  visible: (what: string, el: Locator, want?: boolean) => Promise<void>;
  focused: (what: string, el: Locator) => Promise<void>;
  expect: ExpectStatic;
};
type Scenario = (page: Page, check: Check) => Promise<void>;

// Concurrent tests must use their own `expect` (from the test context).
function checks(expect: ExpectStatic): Check {
  const is: Check['is'] = async (what, read, want) => {
    await expect.poll(read, { timeout: 5000, message: what }).toEqual(want);
  };
  // A missing element reads as MISSING, so the failure names the step instead of timing out.
  const MISSING = '<missing>';
  const quick = { timeout: 250 };
  return {
    is,
    attr: (what, el, name, want) =>
      is<string | null>(what, () => el.getAttribute(name, quick).catch(() => MISSING), want),
    visible: (what, el, want = true) => is(what, () => el.isVisible(), want),
    focused: (what, el) =>
      is<boolean | string>(
        what,
        () =>
          el.evaluate((node) => node === document.activeElement, null, quick).catch(() => MISSING),
        true,
      ),
    expect,
  };
}

const scenarios: Record<string, Scenario> = {
  async 'accordion.default'(page, check) {
    const billing = page.getByRole('button', { name: 'Billing' });
    const shipping = page.getByRole('button', { name: 'Shipping' });
    const billingText = page.getByText('Update payment method');
    const shippingText = page.getByText('Manage delivery addresses');
    await check.attr('Billing starts expanded', billing, 'aria-expanded', 'true');
    await check.visible('its panel shows', billingText);
    await check.attr('Shipping starts collapsed', shipping, 'aria-expanded', 'false');
    await check.visible('its panel is hidden', shippingText, false);

    await shipping.click();
    await check.attr('clicking Shipping expands it', shipping, 'aria-expanded', 'true');
    await check.visible('and shows its panel', shippingText);
    await check.attr('single: Billing collapses', billing, 'aria-expanded', 'false');
    await check.visible('and its panel hides', billingText, false);

    await billing.focus();
    await page.keyboard.press('ArrowDown');
    await check.focused('ArrowDown moves to Shipping', shipping);
    await page.keyboard.press('Home');
    await check.focused('Home moves to Billing', billing);
  },

  async 'tabs.default'(page, check) {
    const overview = page.getByRole('tab', { name: 'Overview' });
    const details = page.getByRole('tab', { name: 'Details' });
    const first = page.getByText('First panel content.');
    const second = page.getByText('Second panel content.');
    await check.attr('Overview starts selected', overview, 'aria-selected', 'true');
    await check.visible('its panel shows', first);
    await check.visible('the other panel is hidden', second, false);

    await details.click();
    await check.attr('clicking Details selects it', details, 'aria-selected', 'true');
    await check.attr('and deselects Overview', overview, 'aria-selected', 'false');
    await check.visible('its panel shows', second);
    await check.visible('the first panel hides', first, false);

    await page.keyboard.press('ArrowLeft');
    await check.focused('ArrowLeft moves to Overview', overview);
    await check.attr('and selects it', overview, 'aria-selected', 'true');
    await check.visible('its panel shows', first);
    await page.keyboard.press('End');
    await check.focused('End moves to Details', details);
    await check.attr('and selects it', details, 'aria-selected', 'true');
  },

  async 'search-input.default'(page, check) {
    const search = page.getByRole('searchbox', { name: 'Search' });
    await search.fill('button');
    await check.is('typing fills the field', () => search.inputValue(), 'button');
    await page.keyboard.press('Escape');
    await check.is('Escape empties the field', () => search.inputValue(), '');
    await check.focused('and keeps focus in it', search);
  },

  async 'mobile-nav.default'(page, check) {
    // The demos label the opener differently ("Open menu" / "Open navigation").
    const opener = page.getByRole('button', { name: /^Open (menu|navigation)$/ });
    await opener.click();
    const nav = page.getByRole('dialog', { name: 'Navigation' });
    await check.visible('the opener shows a dialog named Navigation', nav);
    await check.visible('with the Home link', nav.getByRole('link', { name: 'Home' }));
    await check.visible('and the Docs link', nav.getByRole('link', { name: 'Docs' }));

    await page.keyboard.press('Escape');
    await check.visible('Escape closes it', nav, false);
    await check.focused('and focus returns to the opener', opener);
  },

  async 'top-nav.default'(page, check) {
    const nav = page.getByRole('navigation');
    for (const name of ['Home', 'Docs', 'Blog']) {
      await check.visible(`the ${name} link shows`, nav.getByRole('link', { name }));
    }
    const home = nav.getByRole('link', { name: 'Home' });
    await check.attr('the selected item is the current page', home, 'aria-current', 'page');
    const docs = nav.getByRole('link', { name: 'Docs' });
    await check.attr('the others are not', docs, 'aria-current', null);
  },

  async 'side-nav.default'(page, check) {
    const nav = page.getByRole('navigation');
    const dashboard = nav.getByRole('link', { name: 'Dashboard' });
    const projects = nav.getByRole('link', { name: 'Projects' });
    await check.visible('the Dashboard link shows', dashboard);
    await check.visible('the Projects link shows', projects);
    await check.attr('the selected item is the current page', dashboard, 'aria-current', 'page');
    await check.attr('the others are not', projects, 'aria-current', null);
  },

  async 'toc.default'(page, check) {
    const nav = page.getByRole('navigation', { name: 'On this page' });
    const examples = nav.getByRole('link', { name: 'Examples' });
    await check.attr('Examples links to its section', examples, 'href', '#examples');
    const props = nav.getByRole('link', { name: 'Props' });
    await check.attr('Props links to its section', props, 'href', '#props');
    await check.attr(
      'the selected entry is the current location',
      examples,
      'aria-current',
      'location',
    );
  },

  async 'resize-handle.default'(page, check) {
    const handle = page.getByRole('separator', { name: 'Resize sidebar' });
    await check.visible('the handle is a separator named Resize sidebar', handle);
    const value = async () => Number(await handle.getAttribute('aria-valuenow'));
    const start = await value();
    await handle.focus();
    await page.keyboard.press('ArrowRight');
    await check.expect.poll(value, { message: 'ArrowRight grows it' }).toBeGreaterThan(start);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await check.expect.poll(value, { message: 'ArrowLeft shrinks it' }).toBeLessThan(start);
  },

  async 'toast.default'(page, check) {
    // The demos label the trigger differently ("useToast" / "Save").
    await page.getByRole('button', { name: /^(useToast|Save)$/ }).click();
    const toast = page.getByRole('status').filter({ hasText: 'Saved' });
    await check.visible('the trigger shows a Saved status', toast);
    await check.visible('with its description', toast.getByText('Your draft was stored.'));
  },
};

/** Known differences: run as `test.fails`, so they turn red once fixed (then delete the entry). */
const known: Record<string, string> = {
  // The trigger label renders inside the panel and the <summary> is empty, so the trigger has no
  // name (and a <summary>, not a button with aria-expanded).
  'astro:accordion.default': 'Accordion trigger label renders in the panel',
  // Only AppShell initialises a `data-var-ui-mobile-nav-provider`: outside one, the toggle flips
  // aria-expanded but never opens the dialog.
  'astro:mobile-nav.default': 'MobileNav does not open outside AppShell',
  // A bare div: no separator role, value or keyboard resizing.
  'astro:resize-handle.default': 'ResizeHandle is not an accessible separator',
};

for (const [id, scenario] of Object.entries(scenarios)) {
  describe(id, () => {
    for (const framework of ['react', 'astro'] as const) {
      const bug = known[`${framework}:${id}`];
      const run = bug ? test.fails : test;
      run.concurrent(bug ? `${framework} (known bug: ${bug})` : framework, async ({ expect }) => {
        const { page, problems } = await visit(browser(), id, framework);
        try {
          await expect.poll(() => demoRoot(page).innerHTML()).not.toBe('');
          await scenario(page, checks(expect));
          expect(problems).toEqual([]);
        } finally {
          await page.close();
        }
      });
    }
  });
}
