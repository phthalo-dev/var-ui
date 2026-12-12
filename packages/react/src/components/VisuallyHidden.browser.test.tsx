import { page } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { VisuallyHidden } from './VisuallyHidden';

describe('VisuallyHidden (real browser)', () => {
  test('takes up no visible space but still names its button', async () => {
    renderUI(
      <>
        <button type="button">
          <span aria-hidden="true">x</span>
          <VisuallyHidden>Delete project</VisuallyHidden>
        </button>
        <button type="button">
          <span aria-hidden="true">x</span>
        </button>
      </>,
    );
    const labelled = page.getByRole('button', { name: 'Delete project' });
    await expect.element(labelled).toBeInTheDocument();
    const rect = page.getByText('Delete project').element().getBoundingClientRect();
    expect(rect.width).toBeLessThanOrEqual(1);
    expect(rect.height).toBeLessThanOrEqual(1);
    // The hidden label adds nothing to the button's box: it is as wide as the icon-only button.
    const bare = page.getByRole('button').nth(1).element().getBoundingClientRect();
    expect(labelled.element().getBoundingClientRect().width).toBe(bare.width);
  });
});
