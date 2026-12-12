import { describe, expect, test, vi } from 'vite-plus/test';
import { page, userEvent } from 'vite-plus/test/browser';
import type { OverlayOpenChangeHandler } from '../overlays';
import { inTopLayer, raf, settled } from '../test/browser';
import { renderUI } from '../test/render';
import { Dialog } from './Dialog';
import { Popover } from './Popover';

// Own file on purpose: the grouping below depends on the page's user-activation history, which
// earlier clicks in a shared page (other tests in the same file) change.
const reasons = (h: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) =>
  h.mock.calls.map(([open, d]) => [open, d.reason]);

describe('Escape with a popover inside a modal dialog', () => {
  test.each(Array.from({ length: 50 }, (_, i) => i))(
    'a popover opened without a user activation: one Escape closes only the popover (%i of 50)',
    async (i) => {
      // Chromium groups the close watcher of a popover shown outside a user activation (a timer, a
      // controlled `open`, `showPopover()`) with the modal dialog's: one Escape then fires the
      // dialog's `cancel` right after the popover's hide. The dialog must stay open.
      const dialogChange = vi.fn<OverlayOpenChangeHandler>();
      const popChange = vi.fn<OverlayOpenChangeHandler>();
      renderUI(
        <Dialog.Root defaultOpen onOpenChange={dialogChange}>
          <Dialog.Popup>
            <Dialog.Title>Modal</Dialog.Title>
            <Popover.Root onOpenChange={popChange}>
              <Popover.Trigger>
                <button type="button">Open</button>
              </Popover.Trigger>
              <Popover.Popup aria-label="Inner">
                <button type="button">Inner</button>
              </Popover.Popup>
            </Popover.Root>
          </Dialog.Popup>
        </Dialog.Root>,
      );
      const dialog = page.getByRole('dialog', { name: 'Modal' });
      await expect.element(dialog).toBeVisible();
      await settled(dialog.element());
      const popup = page.getByRole('dialog', { name: 'Inner', includeHidden: true }).element();
      (popup as HTMLElement).showPopover();
      const inner = page.getByRole('button', { name: 'Inner' });
      await expect.element(inner).toBeVisible();
      (inner.element() as HTMLElement).focus();
      await userEvent.keyboard('{Escape}');
      await expect.poll(() => inTopLayer(popup), { message: `iteration ${i}` }).toBe(false);
      await raf();
      await expect.element(dialog, { message: `iteration ${i}` }).toBeVisible();
      expect(dialog.element().matches(':modal'), `iteration ${i}`).toBe(true);
      expect(dialogChange).not.toHaveBeenCalled();
      expect(reasons(popChange).slice(-1)[0]).toEqual([false, 'escape-key']);
    },
  );
});
