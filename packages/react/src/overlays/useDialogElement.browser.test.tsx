import { render } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { beforeAll, describe, expect, test, vi } from 'vite-plus/test';
import {
  animating,
  clickBackdrop as sharedClickBackdrop,
  finishAll,
  freezeAt,
  holdMotion,
  raf,
} from '../test/browser';
import type { OverlayOpenChangeHandler } from './changeEvent';
import { useDialogElement, type UseDialogElementOptions } from './useDialogElement';
import { useOverlayRoot } from './useOverlayRoot';

// Stand-ins for what core emits: the global scroll lock rule and a dialog enter/exit transition.
beforeAll(() => {
  const style = document.createElement('style');
  style.textContent = `
    html:has(dialog:modal){overflow:hidden}
    dialog.fx{padding:0;opacity:0;transition:opacity var(--test-fx-duration,120ms),overlay var(--test-fx-duration,120ms) allow-discrete,display var(--test-fx-duration,120ms) allow-discrete}
    dialog.fx[open]{opacity:1}
    @starting-style{dialog.fx[open]{opacity:0}}
    dialog.nofx{padding:0}
  `;
  document.head.append(style);
});

type Props = UseDialogElementOptions & {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: OverlayOpenChangeHandler;
  fx?: boolean;
};

function TestDialog({ open, defaultOpen, onOpenChange, dismissable, fx = false }: Props) {
  const root = useOverlayRoot({ open, defaultOpen, onOpenChange });
  const dialog = useDialogElement(root, { dismissable });
  return (
    <>
      <button onClick={root.triggerPress}>open</button>
      <dialog
        ref={dialog.ref}
        aria-label="test dialog"
        className={fx ? 'fx' : 'nofx'}
        style={{ width: 200, height: 100 }}
      >
        {dialog.mounted ? (
          <div style={{ padding: 8 }}>
            <input aria-label="Name" />
            <button onClick={() => root.close({ reason: 'close-press' })}>close</button>
          </div>
        ) : null}
      </dialog>
    </>
  );
}

/** Controlled wrapper whose parent mirrors `onOpenChange` unless told to keep the dialog open. */
function Controlled({ keepOpen = false, onOpenChange, ...rest }: Props & { keepOpen?: boolean }) {
  const [open, setOpen] = useState(true);
  return (
    <TestDialog
      {...rest}
      open={open}
      onOpenChange={(next, details) => {
        onOpenChange?.(next, details);
        if (!keepOpen) setOpen(next);
      }}
    />
  );
}

const trigger = () => page.getByRole('button', { name: 'open', exact: true });
const closeButton = () => page.getByRole('button', { name: 'close', exact: true });
/** The dialog element under test, found whether it is open or not. */
const dialogEl = () =>
  page
    .getByRole('dialog', { name: 'test dialog', includeHidden: true })
    .element() as HTMLDialogElement;
/** The dialog's children (mounted while open and through the exit). */
const body = () => page.getByRole('textbox', { name: 'Name', includeHidden: true }).query();
const reasons = (h: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) =>
  h.mock.calls.map(([open, d]) => [open, d.reason]);

/** A point on the backdrop: outside the 200x100 centered dialog box. */
const clickBackdrop = () => sharedClickBackdrop(dialogEl());

describe('open sync', () => {
  test('defaultOpen shows a real modal and mounts the body', async () => {
    render(<TestDialog defaultOpen />);
    await raf();
    expect(dialogEl().matches(':modal')).toBe(true);
    expect(body()).toBeTruthy();
  });

  test('closed by default: no body; trigger opens as trigger-press and focuses inside', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog onOpenChange={onOpenChange} />);
    expect(dialogEl().open).toBe(false);
    expect(body()).toBeNull();
    await userEvent.click(trigger());
    await raf();
    expect(dialogEl().matches(':modal')).toBe(true);
    expect(reasons(onOpenChange)).toEqual([[true, 'trigger-press']]);
    expect(dialogEl().contains(document.activeElement)).toBe(true);
  });

  test('controlled open follows the prop both ways without reporting', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    const { rerender } = render(<TestDialog open={false} onOpenChange={onOpenChange} />);
    rerender(<TestDialog open onOpenChange={onOpenChange} />);
    await raf();
    expect(dialogEl().matches(':modal')).toBe(true);
    rerender(<TestDialog open={false} onOpenChange={onOpenChange} />);
    await raf();
    expect(dialogEl().open).toBe(false);
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test('StrictMode double effects leave a single open modal', async () => {
    render(
      <StrictMode>
        <TestDialog defaultOpen />
      </StrictMode>,
    );
    await raf();
    expect(dialogEl().matches(':modal')).toBe(true);
    expect(
      page
        .getByRole('dialog')
        .elements()
        .filter((d) => d.matches(':modal')),
    ).toHaveLength(1);
  });
});

describe('reason matrix', () => {
  test('Escape (trusted keyboard): escape-key, uncontrolled and controlled', async () => {
    const a = vi.fn<OverlayOpenChangeHandler>();
    const first = render(<TestDialog defaultOpen onOpenChange={a} />);
    await raf();
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(reasons(a)).toEqual([[false, 'escape-key']]);
    expect(a.mock.calls[0]![1].event?.type).toBe('keydown');
    expect(dialogEl().open).toBe(false);
    first.unmount();

    const b = vi.fn<OverlayOpenChangeHandler>();
    render(<Controlled onOpenChange={b} />);
    await raf();
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(reasons(b)).toEqual([[false, 'escape-key']]);
    expect(dialogEl().open).toBe(false);
  });

  test('backdrop click: outside-press when dismissable, nothing when not', async () => {
    const a = vi.fn<OverlayOpenChangeHandler>();
    const first = render(<TestDialog defaultOpen onOpenChange={a} />);
    await raf();
    await clickBackdrop();
    await raf();
    expect(reasons(a)).toEqual([[false, 'outside-press']]);
    expect(a.mock.calls[0]![1].event?.type).toBe('click');
    expect(dialogEl().open).toBe(false);
    first.unmount();

    const b = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog defaultOpen dismissable={false} onOpenChange={b} />);
    await raf();
    await clickBackdrop();
    await raf();
    expect(b).not.toHaveBeenCalled();
    expect(dialogEl().matches(':modal')).toBe(true);
  });

  test('a press inside the content is not an outside press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    // Inside the content's padding, away from its controls.
    await userEvent.click(dialogEl(), { position: { x: 2, y: 2 } });
    await userEvent.click(page.getByRole('textbox', { name: 'Name' }));
    // A click on the dialog with no backdrop pointerdown first (a drag released over the backdrop).
    dialogEl().click();
    await raf();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  test('close button: close-press (explicit reason through root.close)', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    await userEvent.click(closeButton());
    await raf();
    expect(reasons(onOpenChange)).toEqual([[false, 'close-press']]);
    expect(dialogEl().open).toBe(false);
  });

  test('requestClose() from outside the hook is imperative', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    dialogEl().requestClose();
    await raf();
    expect(reasons(onOpenChange)).toEqual([[false, 'imperative']]);
  });

  test('a native form method=dialog submit is close-press', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    const form = document.createElement('form');
    form.method = 'dialog';
    const submit = document.createElement('button');
    form.append(submit);
    dialogEl().append(form);
    await userEvent.click(submit);
    await raf();
    expect(reasons(onOpenChange)).toEqual([[false, 'close-press']]);
    expect(dialogEl().open).toBe(false);
  });
});

describe('veto and dedupe', () => {
  test('details.cancel() on Escape keeps the dialog open (first Escape per activation)', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>((_o, d) => d.cancel());
    render(<TestDialog defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(onOpenChange).toHaveBeenCalledTimes(1);
    expect(dialogEl().matches(':modal')).toBe(true);
  });

  test('details.cancel() on backdrop click and on close button keeps it open', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>((_o, d) => d.cancel());
    render(<TestDialog defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    await clickBackdrop();
    await userEvent.click(closeButton());
    await raf();
    expect(reasons(onOpenChange)).toEqual([
      [false, 'outside-press'],
      [false, 'close-press'],
    ]);
    expect(dialogEl().matches(':modal')).toBe(true);
  });

  test('controlled open stays true: Escape is reported and the dialog stays modal', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<Controlled keepOpen onOpenChange={onOpenChange} />);
    await raf();
    await userEvent.keyboard('{Escape}');
    await raf();
    expect(reasons(onOpenChange)).toEqual([[false, 'escape-key']]);
    expect(dialogEl().matches(':modal')).toBe(true);
  });

  test('repeated Escapes beyond the native veto limit re-show the dialog when open stays true', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<Controlled keepOpen onOpenChange={onOpenChange} />);
    await raf();
    for (let i = 0; i < 3; i++) {
      await userEvent.keyboard('{Escape}');
      await raf();
      await raf();
    }
    // Every Escape is reported once, and the dialog is modal again afterwards, even when Chromium
    // closed it natively on the non-cancelable ones.
    expect(onOpenChange.mock.calls.length).toBeGreaterThanOrEqual(3);
    expect(onOpenChange.mock.calls.every(([next]) => next === false)).toBe(true);
    expect(dialogEl().matches(':modal')).toBe(true);
  });

  test('an accepted non-cancelable cancel does not re-show the dialog', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    const dialog = dialogEl();
    const show = vi.spyOn(dialog, 'showModal');
    dialog.dispatchEvent(new Event('cancel', { cancelable: false }));
    await raf();
    expect(reasons(onOpenChange)).toEqual([[false, 'imperative']]);
    expect(dialog.open).toBe(false);
    expect(show).not.toHaveBeenCalled();
  });

  test('a vetoed non-cancelable cancel re-shows after the browser closes the dialog', async () => {
    render(<TestDialog defaultOpen onOpenChange={(_open, details) => details.cancel()} />);
    await raf();
    const dialog = dialogEl();
    const show = vi.spyOn(dialog, 'showModal');
    dialog.dispatchEvent(new Event('cancel', { cancelable: false }));
    dialog.close();
    await raf();
    expect(dialog.matches(':modal')).toBe(true);
    expect(show).toHaveBeenCalled();
  });

  test('two cancel requests in a row report once', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<TestDialog defaultOpen onOpenChange={onOpenChange} />);
    await raf();
    const dialog = dialogEl();
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
    await raf();
    expect(reasons(onOpenChange)).toEqual([[false, 'imperative']]);
    expect(dialog.open).toBe(false);
  });

  test('a close that follows our own reported request reports once', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    render(<Controlled onOpenChange={onOpenChange} />);
    await raf();
    await userEvent.keyboard('{Escape}');
    await raf();
    await raf();
    expect(onOpenChange).toHaveBeenCalledTimes(1);
  });
});

describe('focus and scroll lock', () => {
  test('focus returns to the trigger that opened the dialog', async () => {
    render(<TestDialog />);
    await userEvent.click(trigger());
    await raf();
    await expect.element(trigger()).not.toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await raf();
    await expect.element(trigger()).toHaveFocus();
  });

  test('autofocus child gets initial focus', async () => {
    function Auto() {
      const root = useOverlayRoot({ defaultOpen: true });
      const dialog = useDialogElement(root);
      return (
        <dialog ref={dialog.ref}>
          {dialog.mounted ? (
            <>
              <button>first</button>
              {/* React's `autoFocus` focuses at mount, before the dialog is shown; the native
                  attribute is what `showModal()` honors. */}
              <button ref={(el) => el?.setAttribute('autofocus', '')}>auto</button>
            </>
          ) : null}
        </dialog>
      );
    }
    render(<Auto />);
    await raf();
    await expect.element(page.getByRole('button', { name: 'auto' })).toHaveFocus();
  });

  test('the global scroll-lock rule applies while a modal is open and lifts on close', async () => {
    const { rerender } = render(<TestDialog open={false} />);
    const overflow = () => getComputedStyle(document.documentElement).overflow;
    expect(overflow()).toBe('visible');
    rerender(<TestDialog open />);
    await raf();
    expect(overflow()).toBe('hidden');
    rerender(<TestDialog open={false} />);
    await raf();
    expect(overflow()).toBe('visible');
  });
});

describe('exit mounting', () => {
  test('children stay mounted through the exit transition, then unmount', async () => {
    holdMotion();
    const { rerender } = render(<TestDialog fx open />);
    await animating(dialogEl());
    await finishAll(dialogEl());
    expect(body()).toBeTruthy();
    rerender(<TestDialog fx open={false} />);
    // Right after close the dialog is not :modal anymore, but still displayed and animating.
    expect(dialogEl().open).toBe(false);
    expect(body()).toBeTruthy();
    await animating(dialogEl());
    expect(body()).toBeTruthy();
    await finishAll(dialogEl());
    await vi.waitFor(() => expect(body()).toBeNull(), { timeout: 2000 });
  });

  test('reopening during the exit keeps the body mounted', async () => {
    holdMotion();
    const { rerender } = render(<TestDialog fx open />);
    await animating(dialogEl());
    await finishAll(dialogEl());
    rerender(<TestDialog fx open={false} />);
    rerender(<TestDialog fx open />);
    await finishAll(dialogEl());
    expect(body()).toBeTruthy();
    expect(dialogEl().matches(':modal')).toBe(true);
  });

  test('reopening while the exit runs always reopens, and the stale exit never unmounts it', async () => {
    holdMotion();
    const { rerender } = render(<TestDialog fx open />);
    const dialog = dialogEl();
    await animating(dialog);
    await finishAll(dialog);
    // The body that must survive every cycle (looked up once: a role query per step is slow).
    const field = body()!;
    for (let i = 0; i < 50; i++) {
      rerender(<TestDialog fx open={false} />);
      await animating(dialog); // the exit is really running
      expect(field.isConnected, `close ${i}`).toBe(true);
      rerender(<TestDialog fx open />);
      expect(dialog.matches(':modal'), `reopen ${i}`).toBe(true);
      // The first exit's `finished` promise settles when it is cancelled by the reopen: that must
      // not unmount the body of the newer open.
      await finishAll(dialog);
      await raf();
      expect(field.isConnected, `after reopen ${i}`).toBe(true);
      expect(dialog.matches(':modal'), `modal ${i}`).toBe(true);
    }
  });

  test('child state survives the exit', async () => {
    holdMotion();
    function Stateful() {
      const root = useOverlayRoot({ defaultOpen: true });
      const dialog = useDialogElement(root);
      const [value, setValue] = useState('a');
      return (
        <dialog ref={dialog.ref} aria-label="test dialog" className="fx">
          {dialog.mounted ? (
            <input
              aria-label="field"
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          ) : null}
        </dialog>
      );
    }
    render(<Stateful />);
    await animating(dialogEl());
    await finishAll(dialogEl());
    const field = page.getByRole('textbox', { name: 'field', includeHidden: true });
    await userEvent.type(field, 'b');
    await expect.element(field).toHaveValue('ab');
    // The modal makes the page inert, so close with Escape rather than a control outside it.
    await userEvent.keyboard('{Escape}');
    await animating(dialogEl());
    expect(freezeAt(dialogEl(), 0.5)).toBeGreaterThan(0);
    expect((field.element() as HTMLInputElement).value).toBe('ab');
  });

  test('an infinite animation inside the body does not hold the exit open', async () => {
    holdMotion();
    // A script-driven spinner: the browser cancels a CSS animation once the closed dialog is
    // `display: none`, but not a Web Animations one, so only the hook can ignore it.
    const spin = (el: HTMLElement | null) =>
      void el?.animate([{ rotate: '0turn' }, { rotate: '1turn' }], {
        duration: 1000,
        iterations: Infinity,
      });
    function WithSpinner({ open }: { open: boolean }) {
      const root = useOverlayRoot({ open });
      const dialog = useDialogElement(root);
      return (
        <dialog ref={dialog.ref} className="fx">
          {dialog.mounted ? <span ref={spin}>loading</span> : null}
        </dialog>
      );
    }
    const { rerender } = render(<WithSpinner open />);
    const spinner = page.getByText('loading');
    await expect.element(spinner).toBeInTheDocument();
    const dialog = spinner.element().closest('dialog')!;
    const finishFinite = () => {
      for (const animation of dialog.getAnimations({ subtree: true }))
        if (animation.effect?.getComputedTiming().iterations !== Infinity) animation.finish();
    };
    await animating(dialog);
    finishFinite();
    rerender(<WithSpinner open={false} />);
    await animating(dialog);
    await expect.element(spinner).toBeInTheDocument();
    finishFinite();
    await expect.element(spinner).not.toBeInTheDocument();
  });

  test('without a transition the body unmounts immediately', async () => {
    const { rerender } = render(<TestDialog open />);
    await raf();
    rerender(<TestDialog open={false} />);
    expect(body()).toBeNull();
  });
});
