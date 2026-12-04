import { act } from '@testing-library/react';
import { I18nProvider } from 'react-aria-components';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { animating, finishAll, freezeAt, holdMotion, viewport } from '../test/browser';
import { renderUI } from '../test/render';
import { createToaster, toast } from '../toast/imperativeToast';
import { Dialog } from './Dialog';
import { ToastProvider, ToastQueue, ToastRegion, type ToastProviderProps } from './Toast';
import { toast as toastRecipe } from '@var-ui/core/components/toast';
import { recipeVars } from '@var-ui/core/components/styleVars';

/**
 * The toast region ("1 notification." in en-US; the only landmark these tests render), also while
 * it is inert during its exit.
 */
const regionLocator = () => page.getByRole('region', { includeHidden: true });
const region = () => regionLocator().element() as HTMLElement;
/** In the top layer: above the page and any modal opened before it. */
const shown = () => region().matches(':popover-open');
const gone = () => expect.element(regionLocator()).not.toBeInTheDocument();
const dismissButtons = () => page.getByRole('button', { name: 'Dismiss' });

function Shell(props: Partial<ToastProviderProps> & { children?: React.ReactNode }) {
  const { children = null, ...rest } = props;
  return <ToastProvider {...rest}>{children}</ToastProvider>;
}

/** Show a toast through the global queue and wait until its text is on screen. */
async function show(options: Parameters<typeof toast.show>[0]): Promise<string> {
  let id = '';
  act(() => {
    id = toast.show(options);
  });
  await expect.element(page.getByText(String(options.title))).toBeVisible();
  return id;
}

describe('Toast region (native popover)', () => {
  test('appears in the top layer while toasts exist and leaves when the queue empties', async () => {
    renderUI(<Shell />);
    await gone();
    const id = await show({ title: 'Saved', durationMs: 0 });
    expect(shown()).toBe(true);
    act(() => toast.dismiss(id));
    await gone();
  });

  test('a click elsewhere on the page does not dismiss the toasts', async () => {
    renderUI(
      <Shell>
        <button type="button">Elsewhere</button>
      </Shell>,
    );
    await show({ title: 'Stays', durationMs: 0 });
    await userEvent.click(page.getByRole('button', { name: 'Elsewhere' }));
    await expect.element(page.getByText('Stays')).toBeVisible();
    expect(shown()).toBe(true);
    act(() => toast.dismissAll());
  });

  test('auto-dismisses after durationMs', async () => {
    renderUI(<Shell />);
    act(() => {
      toast.show({ title: 'Brief', durationMs: 60 });
    });
    await expect.element(page.getByText('Brief')).toBeVisible();
    await gone();
  });

  test('the dismiss button closes the toast', async () => {
    renderUI(<Shell />);
    await show({ title: 'Closable', durationMs: 0 });
    await userEvent.click(dismissButtons());
    await gone();
  });

  test('maxVisibleToasts caps what is rendered; the rest queue behind', async () => {
    renderUI(<Shell maxVisibleToasts={2} />);
    act(() => {
      toast.show({ title: 'A', durationMs: 0 });
      toast.show({ title: 'B', durationMs: 0 });
      toast.show({ title: 'C', durationMs: 0 });
    });
    await expect.element(page.getByText('B', { exact: true })).toBeVisible();
    expect(dismissButtons().elements()).toHaveLength(2);
    act(() => toast.dismissAll());
    await gone();
  });

  test.each([
    ['top-end', { top: true, end: true }],
    ['top-start', { top: true, end: false }],
    ['bottom-end', { top: false, end: true }],
    ['bottom-start', { top: false, end: false }],
  ] as const)('placement %s anchors to its corner', async (placement, want) => {
    renderUI(<Shell placement={placement} />);
    await show({ title: 'P', durationMs: 0 });
    const rect = region().getBoundingClientRect();
    if (want.top) expect(rect.top).toBeLessThan(window.innerHeight / 2);
    else expect(rect.bottom).toBeGreaterThan(window.innerHeight / 2);
    if (want.end) expect(rect.left).toBeGreaterThan(window.innerWidth / 2);
    else expect(rect.right).toBeLessThan(window.innerWidth / 2);
    act(() => toast.dismissAll());
  });

  test('end flips to the left in an RTL locale', async () => {
    const queue = new ToastQueue();
    renderUI(
      <I18nProvider locale="ar-EG">
        <ToastRegion queue={queue} placement="bottom-end" />
      </I18nProvider>,
      { direction: 'rtl' },
    );
    act(() => {
      queue.add({ title: 'RTL' });
    });
    await expect.element(page.getByText('RTL')).toBeVisible();
    expect(region().getBoundingClientRect().left).toBeLessThan(window.innerWidth / 2);
  });
});

describe('Toast placement and offset (#242)', () => {
  test('bottom-center centers the region horizontally', async () => {
    renderUI(<Shell placement="bottom-center" />);
    await show({ title: 'Centered', durationMs: 0 });
    // Measured against the usable viewport: Linux CI reserves a classic scrollbar gutter.
    const r = region().getBoundingClientRect();
    const v = viewport();
    expect(Math.abs(r.left + r.width / 2 - (v.left + v.right) / 2)).toBeLessThanOrEqual(1);
    expect(Math.round(v.bottom - r.bottom)).toBe(0);
  });

  test('offset moves the region off its edges; className and style reach it', async () => {
    renderUI(
      <Shell
        placement="bottom-end"
        offset={{ block: 64, inline: '1rem' }}
        className="mine"
        style={{ outlineStyle: 'dashed' }}
      />,
    );
    await show({ title: 'Above the bar', durationMs: 0 });
    const r = region().getBoundingClientRect();
    const v = viewport();
    expect(Math.round(v.bottom - r.bottom)).toBe(64);
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    expect(Math.round(v.right - r.right)).toBe(rem);
    // A className and style the app passes as props.
    await expect.element(regionLocator()).toHaveClass('mine');
    expect(region().style.outlineStyle).toBe('dashed');
  });

  test('the offset custom property works from plain CSS on :root (it inherits)', async () => {
    document.documentElement.style.setProperty(recipeVars(toastRecipe).offsetBlock.name, '40px');
    const queue = new ToastQueue();
    renderUI(<ToastRegion queue={queue} />);
    act(() => {
      queue.add({ title: 'CSS' });
    });
    await expect.element(page.getByText('CSS')).toBeVisible();
    expect(Math.round(viewport().bottom - region().getBoundingClientRect().bottom)).toBe(40);
  });

  test('ToastProvider keeps the limit of an app-owned queue unless maxVisibleToasts is passed', async () => {
    const queue = new ToastQueue({ maxVisibleToasts: 5 });
    renderUI(<Shell queue={queue} />);
    act(() => {
      for (let i = 0; i < 6; i++) queue.add({ title: `T${i}` });
    });
    await expect.element(page.getByText('T4')).toBeVisible();
    expect(dismissButtons().elements()).toHaveLength(5);
    expect(queue.visibleToasts).toHaveLength(5);
    act(() => queue.clear());
  });

  test('createToaster targets an app-owned queue and region', async () => {
    const queue = new ToastQueue();
    const notify = createToaster(queue);
    renderUI(<ToastRegion queue={queue} />);
    let id = '';
    act(() => {
      id = notify({ title: 'Added to favorites', durationMs: 0 });
    });
    await expect.element(page.getByText('Added to favorites')).toBeVisible();
    act(() => notify.dismiss(id));
    await gone();
  });

  test('ToastProvider takes an existing queue, and toast() reaches it', async () => {
    const queue = new ToastQueue();
    renderUI(<Shell queue={queue} />);
    await show({ title: 'Shared', durationMs: 0 });
    expect(queue.visibleToasts.map((t) => t.content.title)).toEqual(['Shared']);
    act(() => queue.clear());
    await gone();
  });
});

describe('Toast above modal dialogs', () => {
  function Page({ open, dialog = true }: { open: boolean; dialog?: boolean }) {
    return (
      <Shell>
        {dialog ? (
          <Dialog.Root open={open}>
            <Dialog.Popup>
              <Dialog.Title>Modal</Dialog.Title>
              <Dialog.Description>Body</Dialog.Description>
            </Dialog.Popup>
          </Dialog.Root>
        ) : null}
      </Shell>
    );
  }

  const modal = () => page.getByRole('dialog', { name: 'Modal' });
  const modalOpen = async () => {
    await expect.element(modal()).toBeVisible();
    await expect.poll(() => modal().element().matches(':modal')).toBe(true);
  };

  // The top layer has no ordering API, and an inert toast is skipped by hit-testing. A click is
  // the observable proof: it reaches the toast only if the toast is above the modal and not inert
  // (anything under a modal is inert, so the click would land on the modal instead).

  test('a toast shown after a modal opened is above it and usable', async () => {
    renderUI(<Page open />);
    await modalOpen();
    await show({ title: 'After', durationMs: 0 });
    expect(shown()).toBe(true);
    await userEvent.click(dismissButtons());
    await gone();
    await expect.element(modal()).toBeVisible();
  });

  test('a toast shown before a modal opened is shown again above it', async () => {
    const view = renderUI(<Page open={false} />);
    await show({ title: 'Before', durationMs: 0 });
    view.rerender(<Page open />);
    await modalOpen();
    await expect.element(page.getByText('Before')).toBeVisible();
    expect(shown()).toBe(true);
    await userEvent.click(dismissButtons());
    await gone();
  });

  test('toasts stay usable inside an open modal: the action is clickable', async () => {
    const onAction = vi.fn();
    renderUI(<Page open />);
    await modalOpen();
    await show({ title: 'Invite revoked', action: { label: 'Undo', onAction }, durationMs: 0 });
    await userEvent.click(page.getByRole('button', { name: 'Undo' }));
    expect(onAction).toHaveBeenCalledOnce();
    await gone();
  });

  test('the toast stays on screen when the modal closes, or unmounts without closing', async () => {
    const view = renderUI(<Page open />);
    await modalOpen();
    await show({ title: 'Kept', durationMs: 0 });
    view.rerender(<Page open={false} />);
    await expect.element(modal()).not.toBeInTheDocument();
    await expect.element(page.getByText('Kept')).toBeVisible();
    expect(shown()).toBe(true);

    view.rerender(<Page open />);
    await modalOpen();
    await expect.element(page.getByText('Kept')).toBeVisible();
    view.rerender(<Page open dialog={false} />);
    await expect.element(modal()).not.toBeInTheDocument();
    await expect.element(page.getByText('Kept')).toBeVisible();
    await expect.poll(shown).toBe(true);
    // Still usable on the page.
    await userEvent.click(dismissButtons());
    await gone();
  });
});

describe('Toast announcements and actions', () => {
  test('content is a polite status unless the toast is urgent (danger by default)', async () => {
    renderUI(<Shell />);
    act(() => {
      toast.show({ title: 'Saved', tone: 'success', durationMs: 0 });
      toast.show({ title: 'Failed', tone: 'danger', durationMs: 0 });
      toast.show({ title: 'Offline', tone: 'warning', urgent: true, durationMs: 0 });
    });
    await expect.element(page.getByRole('status').filter({ hasText: 'Saved' })).toBeVisible();
    await expect.element(page.getByRole('alert').filter({ hasText: 'Failed' })).toBeVisible();
    await expect.element(page.getByRole('alert').filter({ hasText: 'Offline' })).toBeVisible();
    act(() => toast.dismissAll());
  });

  test('the action runs and dismisses its toast', async () => {
    const onAction = vi.fn();
    renderUI(<Shell />);
    await show({ title: 'Deleted', action: { label: 'Undo', onAction }, durationMs: 0 });
    await userEvent.click(page.getByRole('button', { name: 'Undo' }));
    expect(onAction).toHaveBeenCalledOnce();
    await gone();
  });
});

describe('Toast region exit', () => {
  test('dismissing the last toast animates out, then removes the region', async () => {
    holdMotion();
    renderUI(<Shell />);
    const id = await show({ title: 'Last', durationMs: 0 });
    const el = region();
    await finishAll(el);
    act(() => toast.dismiss(id));
    await animating(el);
    // Still mounted, no longer open or interactive, and fading rather than gone.
    expect(region()).toBe(el);
    expect(shown()).toBe(false);
    expect(el.inert).toBe(true);
    await expect.element(page.getByText('Last')).toBeInTheDocument();
    freezeAt(el, 0.5);
    expect(Number(getComputedStyle(el).opacity)).toBeLessThan(1);
    await finishAll(el);
    await gone();
  });

  test('dismissing while the region is still entering reverses into the exit', async () => {
    holdMotion();
    renderUI(<Shell />);
    let id = '';
    act(() => {
      toast.show({ title: 'Other', durationMs: 0 });
      id = toast.show({ title: 'Entering', durationMs: 0 });
    });
    await expect.element(page.getByText('Entering')).toBeInTheDocument();
    const el = region();
    await animating(el);
    freezeAt(el, 0.3);
    act(() => toast.dismiss(id));
    // Another toast remains: the region stays open and the dismissed toast is gone.
    await expect.element(page.getByText('Entering')).not.toBeInTheDocument();
    expect(region()).toBe(el);
    expect(shown()).toBe(true);
    await expect.element(page.getByText('Other')).toBeInTheDocument();
    expect(dismissButtons().elements()).toHaveLength(1);
    act(() => toast.dismissAll());
  });

  test('dismissing the only toast mid-enter still finishes the exit before unmounting', async () => {
    holdMotion();
    renderUI(<Shell />);
    let id = '';
    act(() => {
      id = toast.show({ title: 'Quick', durationMs: 0 });
    });
    await expect.element(page.getByText('Quick')).toBeInTheDocument();
    const el = region();
    await animating(el);
    freezeAt(el, 0.4);
    act(() => toast.dismiss(id));
    await animating(el);
    expect(region()).toBe(el);
    expect(shown()).toBe(false);
    await finishAll(el);
    await gone();
  });

  test('a toast arriving during the last toast exit cancels the removal', async () => {
    holdMotion();
    renderUI(<Shell />);
    const id = await show({ title: 'Going', durationMs: 0 });
    const el = region();
    await finishAll(el);
    act(() => toast.dismiss(id));
    await animating(el);
    expect(shown()).toBe(false);
    act(() => {
      toast.show({ title: 'Back', durationMs: 0 });
    });
    await expect.element(page.getByText('Back')).toBeInTheDocument();
    expect(region()).toBe(el);
    expect(shown()).toBe(true);
    expect(el.inert).toBe(false);
    await expect.element(page.getByText('Going')).not.toBeInTheDocument();
    await finishAll(el);
    expect(region()).toBe(el);
    expect(shown()).toBe(true);
  });
});
