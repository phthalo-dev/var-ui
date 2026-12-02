import { beforeEach, describe, expect, it, vi } from 'vite-plus/test';
import { initToastRegion, toast } from './toast';

function mountRegion(options?: { maxVisible?: number }): HTMLElement {
  const root = document.createElement('div');
  root.setAttribute('data-var-ui-toast-region', '');
  root.className = 'var-ui-toast__region';
  if (options?.maxVisible !== undefined) {
    root.dataset.varUiMaxVisible = String(options.maxVisible);
  }
  document.body.append(root);
  initToastRegion(root);
  return root;
}

describe('initToastRegion', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    vi.useRealTimers();
  });

  it('shows a toast with title and description', () => {
    const region = mountRegion();
    const controller = initToastRegion(region);
    controller.show({
      tone: 'success',
      title: 'Saved',
      description: 'Draft stored.',
      durationMs: 0,
    });

    expect(region.querySelector('.var-ui-toast__title')?.textContent).toBe('Saved');
    expect(region.querySelector('.var-ui-toast__description')?.textContent).toBe('Draft stored.');
    expect(region.querySelector('.var-ui-toast__item')?.getAttribute('data-tone')).toBe('success');
  });

  it('dismisses a toast from the close button', () => {
    const region = mountRegion();
    const controller = initToastRegion(region);
    controller.show({ title: 'Hello', durationMs: 0 });
    const close = region.querySelector<HTMLButtonElement>('.var-ui-toast__close');
    close?.click();
    expect(region.querySelector('.var-ui-toast__item')).toBeNull();
  });

  it('auto-dismisses after durationMs', () => {
    vi.useFakeTimers();
    const region = mountRegion();
    const controller = initToastRegion(region);
    controller.show({ title: 'Temporary', durationMs: 50 });
    expect(region.querySelector('.var-ui-toast__item')).toBeTruthy();
    vi.advanceTimersByTime(60);
    expect(region.querySelector('.var-ui-toast__item')).toBeNull();
  });

  it('updates an existing toast', () => {
    const region = mountRegion();
    const controller = initToastRegion(region);
    const id = controller.show({ title: 'Loading', durationMs: 0 });
    controller.update(id, { title: 'Done', tone: 'success' });
    expect(region.querySelector('.var-ui-toast__title')?.textContent).toBe('Done');
    expect(region.querySelector('.var-ui-toast__icon')?.innerHTML).toContain('M8.5 12.5');
  });

  it('limits visible toasts to maxVisible', () => {
    const region = mountRegion({ maxVisible: 2 });
    const controller = initToastRegion(region);
    controller.show({ title: 'One', durationMs: 0 });
    controller.show({ title: 'Two', durationMs: 0 });
    controller.show({ title: 'Three', durationMs: 0 });
    expect(region.querySelectorAll('.var-ui-toast__item')).toHaveLength(2);
    expect(region.querySelector('.var-ui-toast__title')?.textContent).toBe('Three');
  });
});

describe('toast imperative API', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('uses the mounted region through toast.show()', () => {
    const region = mountRegion();
    toast.show({ title: 'Hello', durationMs: 0 });
    expect(region.querySelector('.var-ui-toast__title')?.textContent).toBe('Hello');
  });

  it('creates a default region when none is mounted', () => {
    toast.show({ title: 'Auto region', durationMs: 0 });
    const region = document.querySelector('[data-var-ui-toast-region]');
    expect(region).toBeTruthy();
    expect(region?.querySelector('.var-ui-toast__title')?.textContent).toBe('Auto region');
  });
});

describe('popover region', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('shows the manual popover while it has toasts and hides it when empty', () => {
    const open = new WeakSet<HTMLElement>();
    const proto = HTMLElement.prototype as unknown as Record<string, unknown>;
    proto.showPopover = function (this: HTMLElement) {
      open.add(this);
    };
    proto.hidePopover = function (this: HTMLElement) {
      open.delete(this);
    };
    const original = Element.prototype.matches;
    const spy = vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      sel: string,
    ) {
      return sel === ':popover-open'
        ? open.has(this as HTMLElement)
        : Reflect.apply(original, this, [sel]);
    } as typeof Element.prototype.matches);
    try {
      const region = mountRegion();
      expect(region.getAttribute('popover')).toBe('manual');
      expect(open.has(region)).toBe(false);
      const id = initToastRegion(region).show({ title: 'Hi', durationMs: 0 });
      expect(open.has(region)).toBe(true);
      initToastRegion(region).dismiss(id);
      expect(open.has(region)).toBe(false);
    } finally {
      spy.mockRestore();
      delete proto.showPopover;
      delete proto.hidePopover;
    }
  });

  it('keeps the last toast until the exit animation finishes, and a new toast cancels the removal', async () => {
    const region = mountRegion();
    region.setAttribute('popover', 'manual');
    let open = false;
    region.showPopover = () => {
      open = true;
    };
    region.hidePopover = () => {
      open = false;
    };
    const realMatches = region.matches.bind(region);
    Object.defineProperty(region, 'matches', {
      configurable: true,
      value: (selector: string) => (selector === ':popover-open' ? open : realMatches(selector)),
    });
    let finish!: () => void;
    const finished = new Promise<void>((resolve) => (finish = resolve));
    let animating = true;
    region.getAnimations = () =>
      animating
        ? ([{ finished, effect: { getComputedTiming: () => ({ iterations: 1 }) } }] as never)
        : [];

    const controller = initToastRegion(region);
    const id = controller.show({ title: 'Last', durationMs: 0 });
    expect(open).toBe(true);
    controller.dismiss(id);
    expect(open).toBe(false);
    expect(region.querySelector('.var-ui-toast__item')).toBeTruthy();
    expect(region.inert).toBe(true);

    finish();
    animating = false;
    await finished;
    await Promise.resolve();
    await Promise.resolve();
    expect(region.querySelector('.var-ui-toast__item')).toBeNull();
    expect(region.inert).toBe(false);

    // A toast arriving mid-exit keeps the region.
    animating = true;
    const second = controller.show({ title: 'Second', durationMs: 0 });
    controller.dismiss(second);
    controller.show({ title: 'Third', durationMs: 0 });
    expect(open).toBe(true);
    expect(region.inert).toBe(false);
    expect(region.querySelectorAll('.var-ui-toast__item')).toHaveLength(1);
  });

  it('announces politely unless the toast is urgent (danger by default)', () => {
    const region = mountRegion();
    const controller = initToastRegion(region);
    const roleOf = (id: string) =>
      region.querySelector(`[data-var-ui-toast-id="${id}"]`)?.getAttribute('role');
    const saved = controller.show({ title: 'Saved', tone: 'success', durationMs: 0 });
    const failed = controller.show({ title: 'Failed', tone: 'danger', durationMs: 0 });
    const offline = controller.show({
      title: 'Offline',
      tone: 'warning',
      urgent: true,
      durationMs: 0,
    });
    expect(roleOf(saved)).toBe('status');
    expect(roleOf(failed)).toBe('alert');
    expect(roleOf(offline)).toBe('alert');
    controller.update(saved, { tone: 'danger' });
    expect(roleOf(saved)).toBe('alert');
    controller.update(failed, { urgent: false });
    expect(roleOf(failed)).toBe('status');
    controller.update(offline, { tone: 'info' });
    expect(roleOf(offline)).toBe('alert');
  });

  it('runs the action, then dismisses the toast', () => {
    const region = mountRegion();
    const controller = initToastRegion(region);
    const onAction = vi.fn();
    controller.show({ title: 'Deleted', action: { label: 'Undo', onAction }, durationMs: 0 });
    const action = region.querySelector<HTMLButtonElement>('.var-ui-toast__action')!;
    expect(action.textContent).toBe('Undo');
    expect(action.type).toBe('button');
    action.click();
    expect(onAction).toHaveBeenCalledOnce();
    expect(region.querySelector('.var-ui-toast__item')).toBeNull();
  });

  it('pauses auto-dismiss while hovered or focused, then resumes with the time left', () => {
    vi.useFakeTimers();
    const region = mountRegion();
    const controller = initToastRegion(region);
    controller.show({ title: 'Deleted', action: { label: 'Undo', onAction: () => {} } });
    vi.advanceTimersByTime(3000);
    region.dispatchEvent(new Event('pointerenter'));
    vi.advanceTimersByTime(10_000);
    expect(region.querySelector('.var-ui-toast__item')).toBeTruthy();
    region.dispatchEvent(new Event('pointerleave'));
    region.querySelector<HTMLButtonElement>('.var-ui-toast__action')!.focus();
    vi.advanceTimersByTime(10_000);
    expect(region.querySelector('.var-ui-toast__item')).toBeTruthy();
    region.querySelector<HTMLButtonElement>('.var-ui-toast__action')!.blur();
    vi.advanceTimersByTime(900);
    expect(region.querySelector('.var-ui-toast__item')).toBeTruthy();
    vi.advanceTimersByTime(200);
    expect(region.querySelector('.var-ui-toast__item')).toBeNull();
  });
});
