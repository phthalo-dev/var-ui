import { useState } from 'react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IconProvider } from '../icons';
import { Dialog, type DialogRootProps } from './Dialog';
import { Tooltip } from './Tooltip';

// API-shape tests. Platform behaviour (Escape, backdrop, focus, inert, animation) is covered in
// Dialog.browser.test.tsx.

function renderDialog(props: Partial<DialogRootProps>) {
  return render(
    <IconProvider icons={{}}>
      <Dialog.Root {...props}>
        <Dialog.Trigger>
          <button type="button">Custom</button>
        </Dialog.Trigger>
        <Dialog.Popup>
          <Dialog.Title>Only title</Dialog.Title>
        </Dialog.Popup>
      </Dialog.Root>
    </IconProvider>,
  );
}

describe('Dialog', () => {
  it('puts aria-haspopup and aria-expanded on the trigger and labels the dialog by its title', async () => {
    renderDialog({});
    const trigger = screen.getByRole('button', { name: 'Custom' });
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    await userEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('dialog', { name: 'Only title' })).toBeTruthy();
  });

  it('title shorthand renders the popup with header, close button and body', async () => {
    function Shorthand() {
      const [open, setOpen] = useState(true);
      return (
        <Dialog.Root open={open} onOpenChange={setOpen} title="Add memory" size="lg">
          <p>Body content</p>
        </Dialog.Root>
      );
    }
    render(<Shorthand />);
    expect(screen.getByText('Add memory')).toBeTruthy();
    expect(screen.getByText('Body content')).toBeTruthy();
    expect(screen.getByRole('dialog', { name: 'Add memory' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(screen.queryByText('Body content')).toBeNull();
  });

  it('fires onClose when the dialog closes and not when the change is vetoed', async () => {
    const onClose = vi.fn();
    function Harness({ veto }: { veto: boolean }) {
      const [open, setOpen] = useState(true);
      return (
        <Dialog.Root
          open={open}
          onOpenChange={(next, details) => {
            if (veto) {
              details.cancel();
              return;
            }
            setOpen(next);
          }}
          onClose={onClose}
          title="Confirm"
        >
          <p>body</p>
        </Dialog.Root>
      );
    }
    const { unmount } = render(<Harness veto={false} />);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
    unmount();

    render(<Harness veto />);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('nests Tooltip on Dialog.Trigger', async () => {
    render(
      <IconProvider icons={{}}>
        <Dialog.Root>
          <Tooltip.Root openDelay={0}>
            <Tooltip.Trigger>
              <Dialog.Trigger>
                <button type="button">Custom</button>
              </Dialog.Trigger>
            </Tooltip.Trigger>
            <Tooltip.Popup>Opens the dialog</Tooltip.Popup>
          </Tooltip.Root>
          <Dialog.Popup>
            <Dialog.Title>Only title</Dialog.Title>
          </Dialog.Popup>
        </Dialog.Root>
      </IconProvider>,
    );
    await userEvent.tab();
    expect((await screen.findByRole('tooltip')).textContent).toBe('Opens the dialog');
  });

  it('still fires a Trigger child onClick', async () => {
    const onClick = vi.fn();
    const onPointerDown = vi.fn();
    render(
      <Dialog.Root>
        <Dialog.Trigger>
          <button type="button" onClick={onClick} onPointerDown={onPointerDown}>
            Custom
          </button>
        </Dialog.Trigger>
        <Dialog.Popup>
          <Dialog.Title>Only title</Dialog.Title>
        </Dialog.Popup>
      </Dialog.Root>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Custom' }));
    expect(onClick).toHaveBeenCalled();
    expect(onPointerDown).toHaveBeenCalled();
    expect(screen.getByText('Only title')).toBeTruthy();
  });

  it('describes the dialog with Dialog.Description only when rendered', () => {
    render(
      <>
        <Dialog.Root defaultOpen>
          <Dialog.Popup>
            <Dialog.Title>Title</Dialog.Title>
            <Dialog.Description>Helpful text</Dialog.Description>
          </Dialog.Popup>
        </Dialog.Root>
        <Dialog.Root defaultOpen>
          <Dialog.Popup>
            <Dialog.Title>Bare</Dialog.Title>
          </Dialog.Popup>
        </Dialog.Root>
      </>,
    );
    const dialogs = screen.getAllByRole('dialog');
    expect(dialogs).toHaveLength(2);
    const describedBy = dialogs[0].getAttribute('aria-describedby');
    expect(document.getElementById(describedBy as string)?.textContent).toBe('Helpful text');
    expect(dialogs[1].hasAttribute('aria-describedby')).toBe(false);
  });
});
