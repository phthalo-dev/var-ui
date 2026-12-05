import { cdp, page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { LoadingOverlay } from './LoadingOverlay';

const save = () => page.getByRole('button', { name: 'Save', includeHidden: true });
const before = () => page.getByRole('button', { name: 'Before' });
const after = () => page.getByRole('button', { name: 'After' });

const centre = (el: Element) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** What a pointer at the middle of `el` lands on. */
function hitAtCentre(el: Element): Element | null {
  const { x, y } = centre(el);
  return document.elementFromPoint(x, y);
}

/**
 * A trusted mouse click at the middle of `el`, whatever covers it (userEvent waits for the target
 * to take the click, which an inert element never does).
 */
async function clickAtCentre(el: Element) {
  const { x, y } = centre(el);
  // The Playwright provider's CDP session; typed loosely because the augmentation is not in this tsconfig.
  const session = cdp() as unknown as {
    send: (method: string, params: Record<string, unknown>) => Promise<unknown>;
  };
  for (const type of ['mousePressed', 'mouseReleased'])
    await session.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
}

function Form({ loading, onSave }: { loading: boolean; onSave: () => void }) {
  return (
    <>
      <button type="button">Before</button>
      <LoadingOverlay visible={loading} label="Saving" role="group" aria-label="Profile card">
        <form aria-label="Profile">
          <input aria-label="Name" />
          <button type="button" onClick={onSave}>
            Save
          </button>
        </form>
      </LoadingOverlay>
      <button type="button">After</button>
    </>
  );
}

describe('LoadingOverlay', () => {
  test('while loading, the content is busy, unreachable by Tab and takes no clicks', async () => {
    const onSave = vi.fn();
    renderUI(<Form loading onSave={onSave} />);
    await expect
      .element(page.getByRole('group', { name: 'Profile card' }))
      .toHaveAttribute('aria-busy', 'true');
    await expect.element(page.getByRole('status')).toHaveTextContent('Saving');
    await expectAccessible(page.getByRole('group', { name: 'Profile card' }));

    // Tab skips straight over the form.
    await userEvent.click(before());
    await userEvent.tab();
    await expect.element(after()).toHaveFocus();

    // Nothing in the form is hit by the pointer, and a click at the button does nothing.
    expect(save().element().contains(hitAtCentre(save().element()))).toBe(false);
    await clickAtCentre(save().element());
    expect(onSave).not.toHaveBeenCalled();
  });

  test('when loading ends, the content takes focus and clicks again', async () => {
    const onSave = vi.fn();
    const { rerender } = renderUI(<Form loading onSave={onSave} />);
    rerender(<Form loading={false} onSave={onSave} />);
    await expect.element(page.getByRole('status')).not.toBeInTheDocument();
    await expect
      .element(page.getByRole('group', { name: 'Profile card' }))
      .not.toHaveAttribute('aria-busy');

    await userEvent.click(before());
    await userEvent.tab();
    await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    expect(hitAtCentre(save().element())).toBe(save().element());
    await userEvent.click(save());
    expect(onSave).toHaveBeenCalledTimes(1);
  });
});
