import axe from 'axe-core';
import { expect } from 'vite-plus/test';
import type { Locator } from 'vite-plus/test/browser';
import { settled } from './browser';

// axe's `aria-dialog-name` matches only `[role="dialog"]` and `[role="alertdialog"]`, so a native
// `<dialog>` with no name passes. This rule runs the same naming checks on `<dialog>` too.
axe.configure({
  rules: [
    {
      id: 'var-ui-dialog-name',
      selector: 'dialog, [role="dialog"], [role="alertdialog"]',
      tags: ['var-ui'],
      any: ['aria-label', 'aria-labelledby', 'non-empty-title'],
      all: [],
      none: [],
      metadata: {
        description: 'Ensures every dialog, native <dialog> included, has an accessible name',
        help: 'Dialogs must have an accessible name',
        helpUrl: 'https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/',
      },
    },
  ],
});

/**
 * WCAG 2.x A and AA rules, plus `var-ui-dialog-name`. Scoping the run to a subtree skips axe's
 * page-level rules (`bypass`, `document-title`, `html-has-lang`). Landmark and heading rules such
 * as `region`, `landmark-one-main` and `page-has-heading-one` are tagged best-practice, so this
 * tag list leaves them out.
 */
const options: axe.RunOptions = {
  runOnly: {
    type: 'tag',
    values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'var-ui'],
  },
  resultTypes: ['violations'],
};

function describeViolation(v: axe.Result): string {
  const nodes = v.nodes.map(
    (n) => `    ${n.target.join(' ')}\n      ${n.failureSummary?.split('\n').join('\n      ')}`,
  );
  return `${v.id} (${v.impact}): ${v.help}\n  ${v.helpUrl}\n${nodes.join('\n')}`;
}

/**
 * Runs axe-core on the element `locator` finds and its subtree, once its enter animation has
 * finished (a half-faded surface would fail contrast). Do not call it while `holdMotion()` is on.
 *
 * Axe resolves contrast against top-layer surfaces (modal `<dialog>`, open `popover`). It does not
 * count CSS-generated `::before`/`::after` text toward an accessible name, and it leaves contrast
 * over a pseudo-element background as "incomplete", which this helper does not fail on.
 */
export async function expectAccessible(locator: Locator): Promise<void> {
  const el = locator.element();
  await settled(el);
  const { violations } = await axe.run(el, options);
  expect(violations.map(describeViolation), 'axe-core violations').toEqual([]);
}
