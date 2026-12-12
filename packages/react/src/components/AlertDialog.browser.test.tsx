import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import type { OverlayOpenChangeHandler } from '../overlays';
import { clickBackdrop, raf } from '../test/browser';
import { renderUI } from '../test/render';
import { AlertDialog, type AlertDialogRootProps } from './AlertDialog';
import { Button } from './Button';

const alert = () => page.getByRole('alertdialog', { name: 'Delete item?' });
const alertElement = () =>
  page.getByRole('alertdialog', { includeHidden: true }).element() as HTMLDialogElement;
const trigger = () =>
  page.getByRole('button', { name: 'Delete', exact: true, includeHidden: true });
const cancel = () => page.getByRole('button', { name: 'Cancel' });
const confirm = () => alert().getByRole('button', { name: 'Delete' });
const reasons = (h: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) =>
  h.mock.calls.map(([open, d]) => [open, d.reason]);

/** The documented confirm recipe. */
function Confirm({
  destructive = false,
  onConfirm = () => {},
  ...root
}: Partial<AlertDialogRootProps> & { destructive?: boolean; onConfirm?: () => void }) {
  return (
    <AlertDialog {...root}>
      <AlertDialog.Trigger>
        <Button>Delete</Button>
      </AlertDialog.Trigger>
      <AlertDialog.Popup>
        <AlertDialog.Header>
          <AlertDialog.Title>Delete item?</AlertDialog.Title>
        </AlertDialog.Header>
        <AlertDialog.Description>This cannot be undone.</AlertDialog.Description>
        <AlertDialog.Actions>
          <AlertDialog.Close>
            <Button autoFocus={destructive}>Cancel</Button>
          </AlertDialog.Close>
          <AlertDialog.Close>
            <Button tone={destructive ? 'danger' : 'accent'} appearance="solid" onClick={onConfirm}>
              Delete
            </Button>
          </AlertDialog.Close>
        </AlertDialog.Actions>
      </AlertDialog.Popup>
    </AlertDialog>
  );
}

describe('AlertDialog (real Chromium)', () => {
  test('is a modal alertdialog, named by its title and described by its description', async () => {
    renderUI(<Confirm />);
    await userEvent.click(trigger());
    await expect.element(alert()).toBeVisible();
    await expect.element(alert()).toHaveAccessibleDescription('This cannot be undone.');
    expect(alertElement().matches(':modal')).toBe(true);
  });

  test('a backdrop click does not dismiss by default', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Confirm defaultOpen onOpenChange={onOpenChange} />);
    await clickBackdrop(alertElement());
    await raf();
    expect(onOpenChange).not.toHaveBeenCalled();
    await expect.element(alert()).toBeVisible();
    expect(alertElement().matches(':modal')).toBe(true);
  });

  test('dismissable opts in to closing on a backdrop click (outside-press)', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Confirm defaultOpen dismissable onOpenChange={onOpenChange} />);
    await clickBackdrop(alertElement());
    await expect.element(alert()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([[false, 'outside-press']]);
  });

  test('Escape still closes (escape-key) and never confirms', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    const onConfirm = vi.fn();
    renderUI(<Confirm defaultOpen onOpenChange={onOpenChange} onConfirm={onConfirm} />);
    await expect.element(alert()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(alert()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([[false, 'escape-key']]);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  test('destructive: Cancel has focus on open; the trigger gets it back on close', async () => {
    renderUI(<Confirm destructive />);
    await userEvent.click(trigger());
    await expect.element(cancel()).toHaveFocus();
    await userEvent.click(cancel());
    await expect.element(alert()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();
  });

  test('not destructive: focus moves into the dialog', async () => {
    renderUI(<Confirm />);
    await userEvent.click(trigger());
    await expect.poll(() => alert().element().contains(document.activeElement)).toBe(true);
  });

  test('confirm runs once and closes with close-press', async () => {
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Confirm destructive onConfirm={onConfirm} onOpenChange={onOpenChange} />);
    await userEvent.click(trigger());
    await userEvent.click(confirm());
    await expect.element(alert()).not.toBeInTheDocument();
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(reasons(onOpenChange)).toEqual([
      [true, 'trigger-press'],
      [false, 'close-press'],
    ]);
  });
});

describe('autofocus on a plain button', () => {
  // React's `autoFocus` works too (see Dialog's focus tests); an `autofocus` attribute set from a
  // ref callback, after the dialog opened, must keep working as well.
  test('the native autofocus attribute wins the initial focus', async () => {
    renderUI(
      <AlertDialog defaultOpen>
        <AlertDialog.Popup>
          <AlertDialog.Title>T</AlertDialog.Title>
          <button type="button">first</button>
          <button type="button" ref={(el) => el?.setAttribute('autofocus', '')}>
            safe
          </button>
        </AlertDialog.Popup>
      </AlertDialog>,
    );
    await expect.element(page.getByRole('button', { name: 'safe' })).toHaveFocus();
  });
});
