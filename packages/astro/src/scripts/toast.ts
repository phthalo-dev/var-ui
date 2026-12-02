import type { Tone } from '@var-ui/core';
import { svg as closeSvg } from '@var-ui/icons/glyphs/close';
import { svg as errorSvg } from '@var-ui/icons/glyphs/error';
import { svg as infoSvg } from '@var-ui/icons/glyphs/info';
import { svg as successSvg } from '@var-ui/icons/glyphs/success';
import { svg as warningSvg } from '@var-ui/icons/glyphs/warning';
import { followModals, toastRole } from '@var-ui/core/shared/toastHost';

/** The one button a toast can carry besides dismiss, e.g. Undo. */
export type ToastAction = {
  /** Button text. */
  label: string;
  /** Runs on click; the toast is dismissed right after. */
  onAction: () => void;
};

export type ToastShowInput = {
  title: string;
  description?: string;
  tone?: Tone;
  /** An action button (Undo, Retry) shown before dismiss. */
  action?: ToastAction;
  /**
   * Announce assertively (`role="alert"`) instead of politely (`role="status"`).
   * @default true for `tone: 'danger'`, false otherwise
   */
  urgent?: boolean;
  /** Auto-dismiss delay in ms. Pass `0` to disable. @default 4000 */
  durationMs?: number;
};

export type ToastController = {
  show: (content: ToastShowInput) => string;
  dismiss: (id: string) => void;
  hide: (id: string) => void;
  update: (id: string, patch: Partial<ToastShowInput>) => boolean;
  dismissAll: () => void;
};

type ToastEntry = {
  id: string;
  el: HTMLElement;
  timer?: ReturnType<typeof setTimeout>;
  /** Auto-dismiss delay still to run (0: never). */
  remaining: number;
  /** When the running timer started. */
  started: number;
};

const ROOT_SELECTOR = '[data-var-ui-toast-region]';
const INITIALIZED_ATTR = 'data-var-ui-toast-region-initialized';
const URGENT_ATTR = 'data-var-ui-toast-urgent';
const DEFAULT_DURATION = 4000;

const toneIcon: Record<Tone, string> = {
  neutral: infoSvg,
  accent: infoSvg,
  info: infoSvg,
  success: successSvg,
  warning: warningSvg,
  danger: errorSvg,
};

const controllers = new WeakMap<HTMLElement, ToastController>();
let defaultRegion: HTMLElement | null = null;

function clearDefaultRegionIfDetached(): void {
  if (defaultRegion && !defaultRegion.isConnected) {
    defaultRegion = null;
  }
}

const hasPopover = (el: HTMLElement): boolean => typeof el.showPopover === 'function';
const isOpen = (el: HTMLElement): boolean => {
  try {
    return el.matches(':popover-open');
  } catch {
    return false;
  }
};

// Toast regions are `popover="manual"`, and a modal <dialog> makes everything outside it inert.
// `followModals` moves each region into the topmost open modal dialog (and back to <body>), so
// its toasts stay usable; moving hides the popover, so it is shown again. A dialog opening without
// a move re-promotes the region (`hidePopover(); showPopover()`) above it in the top layer.
function onRegionMove(root: HTMLElement): void {
  const count = root.childElementCount;
  if (isOpen(root)) root.hidePopover();
  if (count > 0 && !root.inert) root.showPopover();
}

/**
 * Shows the region while it has toasts. When it empties, the popover is hidden (which starts the
 * CSS exit) but the old toasts stay in the DOM, inert, until the exit animations finish.
 */
function syncPopover(root: HTMLElement, count: number): void {
  if (!hasPopover(root) || !root.hasAttribute('popover')) return;
  if (count > 0 && !isOpen(root)) root.showPopover();
  else if (count === 0 && isOpen(root)) root.hidePopover();
}

const exits = new WeakMap<HTMLElement, number>();

function runningAnimations(root: HTMLElement): Animation[] {
  if (typeof root.getAnimations !== 'function') return [];
  return root
    .getAnimations({ subtree: true })
    .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity);
}

/** Cancels a pending exit (a toast arrived, or the exit finished). */
function cancelExit(root: HTMLElement): void {
  exits.set(root, (exits.get(root) ?? 0) + 1);
  root.inert = false;
}

/**
 * Empties the region once its exit has finished. Resolves synchronously when nothing animates
 * (no popover, reduced motion, jsdom). A later render cancels it.
 */
function finishExit(root: HTMLElement): void {
  cancelExit(root);
  const token = exits.get(root)!;
  if (!hasPopover(root) || !root.hasAttribute('popover') || runningAnimations(root).length === 0) {
    root.replaceChildren();
    return;
  }
  root.inert = true;
  void (async () => {
    for (let pass = 0; pass < 4; pass++) {
      const animations = runningAnimations(root);
      if (animations.length === 0) break;
      await Promise.allSettled(animations.map((a) => a.finished));
      if (exits.get(root) !== token) return;
    }
    if (exits.get(root) !== token) return;
    root.inert = false;
    root.replaceChildren();
  })();
}

function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `_${Math.random().toString(36).slice(2)}`;
}

function applyDataTone(el: HTMLElement, tone: Tone, appearance = 'subtle'): void {
  el.setAttribute('data-tone', tone);
  el.setAttribute('data-appearance', appearance);
}

function createToastElement(
  id: string,
  content: ToastShowInput,
  onDismiss: (toastId: string) => void,
): HTMLElement {
  const tone = content.tone ?? 'info';
  const appearance = 'subtle';

  const item = document.createElement('div');
  item.className = 'var-ui-toast__item';
  applyDataTone(item, tone, appearance);
  item.setAttribute('role', toastRole(tone, content.urgent));
  if (content.urgent !== undefined) item.setAttribute(URGENT_ATTR, String(content.urgent));
  item.setAttribute('data-var-ui-toast-id', id);

  const icon = document.createElement('span');
  icon.className = 'var-ui-toast__icon';
  applyDataTone(icon, tone, appearance);
  icon.setAttribute('aria-hidden', 'true');
  icon.innerHTML = toneIcon[tone];

  const body = document.createElement('div');
  body.className = 'var-ui-toast__body';
  applyDataTone(body, tone, appearance);

  const title = document.createElement('div');
  title.className = 'var-ui-toast__title';
  applyDataTone(title, tone, appearance);
  title.textContent = content.title;

  body.append(title);

  if (content.description) {
    const description = document.createElement('div');
    description.className = 'var-ui-toast__description';
    applyDataTone(description, tone, appearance);
    description.textContent = content.description;
    body.append(description);
  }

  const close = document.createElement('button');
  close.type = 'button';
  close.className = 'var-ui-toast__close';
  applyDataTone(close, tone, appearance);
  close.setAttribute('aria-label', 'Dismiss');
  close.innerHTML = closeSvg;
  close.addEventListener('click', () => onDismiss(id));

  item.append(icon, body);
  if (content.action) {
    const { label, onAction } = content.action;
    const action = document.createElement('button');
    action.type = 'button';
    action.className = 'var-ui-toast__action';
    applyDataTone(action, tone, appearance);
    action.textContent = label;
    action.addEventListener('click', () => {
      onAction();
      onDismiss(id);
    });
    item.append(action);
  }
  item.append(close);
  return item;
}

function updateToastElement(el: HTMLElement, patch: Partial<ToastShowInput>): void {
  const tone = patch.tone ?? (el.getAttribute('data-tone') as Tone | null) ?? 'info';
  const appearance = 'subtle';

  applyDataTone(el, tone, appearance);
  el.querySelectorAll<HTMLElement>('[data-tone]').forEach((node) => {
    if (node !== el) applyDataTone(node, tone, appearance);
  });

  if (patch.urgent !== undefined) el.setAttribute(URGENT_ATTR, String(patch.urgent));
  if (patch.tone !== undefined || patch.urgent !== undefined) {
    const urgent = el.getAttribute(URGENT_ATTR);
    el.setAttribute('role', toastRole(tone, urgent === null ? undefined : urgent === 'true'));
  }

  if (patch.tone) {
    const icon = el.querySelector<HTMLElement>('.var-ui-toast__icon');
    if (icon) icon.innerHTML = toneIcon[tone];
  }

  if (patch.title !== undefined) {
    const title = el.querySelector<HTMLElement>('.var-ui-toast__title');
    if (title) title.textContent = patch.title;
  }

  if (patch.description !== undefined) {
    const body = el.querySelector<HTMLElement>('.var-ui-toast__body');
    if (!body) return;

    let description = body.querySelector<HTMLElement>('.var-ui-toast__description');
    if (patch.description) {
      if (!description) {
        description = document.createElement('div');
        description.className = 'var-ui-toast__description';
        body.append(description);
      }
      applyDataTone(description, tone, appearance);
      description.textContent = patch.description;
    } else {
      description?.remove();
    }
  }
}

function createToastController(root: HTMLElement): ToastController {
  const maxVisible = Number(root.dataset.varUiMaxVisible ?? 3);
  const queue: ToastEntry[] = [];

  // Timers pause while the pointer is over the region or focus is inside it, so there is time to
  // read a toast or reach its action.
  let hovered = false;
  let focused = false;
  const paused = () => hovered || focused;

  /** (Re)starts `entry`'s auto-dismiss with `ms` left; `0` never dismisses. */
  function arm(entry: ToastEntry, ms: number): void {
    clearTimeout(entry.timer);
    entry.timer = undefined;
    entry.remaining = ms;
    if (ms === 0 || paused()) return;
    entry.started = Date.now();
    entry.timer = setTimeout(() => dismiss(entry.id), ms);
  }

  function syncTimers(): void {
    queue.forEach((entry) => {
      if (paused() && entry.timer) {
        clearTimeout(entry.timer);
        entry.timer = undefined;
        entry.remaining = Math.max(1, entry.remaining - (Date.now() - entry.started));
      } else if (!paused() && !entry.timer && entry.remaining > 0) {
        arm(entry, entry.remaining);
      }
    });
  }

  root.addEventListener('pointerenter', () => {
    hovered = true;
    syncTimers();
  });
  root.addEventListener('pointerleave', () => {
    hovered = false;
    syncTimers();
  });
  root.addEventListener('focusin', () => {
    focused = true;
    syncTimers();
  });
  root.addEventListener('focusout', (event) => {
    if (event.relatedTarget instanceof Node && root.contains(event.relatedTarget)) return;
    focused = false;
    syncTimers();
  });

  function render(): void {
    const visible = queue.slice(0, maxVisible);
    if (visible.length === 0) {
      // Nothing left to hover or focus (removed nodes fire no leave/blur).
      hovered = false;
      focused = false;
      // Hide first so the exit transition starts, then drop the old toasts once it is done.
      syncPopover(root, 0);
      finishExit(root);
      return;
    }
    cancelExit(root);
    root.replaceChildren(...visible.map((entry) => entry.el));
    syncPopover(root, visible.length);
  }

  function dismiss(id: string): void {
    const index = queue.findIndex((entry) => entry.id === id);
    if (index === -1) return;
    const [removed] = queue.splice(index, 1);
    clearTimeout(removed.timer);
    render();
  }

  function show(content: ToastShowInput): string {
    const id = createId();
    const el = createToastElement(id, content, dismiss);
    const entry: ToastEntry = { id, el, remaining: 0, started: 0 };
    arm(entry, content.durationMs ?? DEFAULT_DURATION);
    queue.unshift(entry);
    render();
    return id;
  }

  function update(id: string, patch: Partial<ToastShowInput>): boolean {
    const entry = queue.find((item) => item.id === id);
    if (!entry) return false;
    updateToastElement(entry.el, patch);
    if (patch.durationMs !== undefined) arm(entry, patch.durationMs);
    return true;
  }

  function dismissAll(): void {
    queue.splice(0).forEach((entry) => clearTimeout(entry.timer));
    render();
  }

  return {
    show,
    dismiss,
    hide: dismiss,
    update,
    dismissAll,
  };
}

export function initToastRegion(root: HTMLElement): ToastController {
  if (controllers.has(root)) {
    return controllers.get(root)!;
  }

  root.setAttribute(INITIALIZED_ATTR, '');
  if (hasPopover(root)) {
    if (!root.hasAttribute('popover')) root.setAttribute('popover', 'manual');
    followModals(root, () => onRegionMove(root));
  }
  const controller = createToastController(root);
  controllers.set(root, controller);
  if (!defaultRegion) {
    defaultRegion = root;
  }
  return controller;
}

export function initToastRegions(root: ParentNode = document): void {
  root.querySelectorAll(ROOT_SELECTOR).forEach((node) => {
    if (node instanceof HTMLElement) {
      initToastRegion(node);
    }
  });
}

export function getToastController(element: Element): ToastController | null {
  const region = element.closest(ROOT_SELECTOR);
  if (!(region instanceof HTMLElement)) return null;
  return controllers.get(region) ?? null;
}

function getDefaultController(): ToastController | null {
  clearDefaultRegionIfDetached();

  if (defaultRegion && controllers.has(defaultRegion)) {
    return controllers.get(defaultRegion)!;
  }

  const region = document.querySelector(ROOT_SELECTOR);
  if (region instanceof HTMLElement) {
    return initToastRegion(region);
  }

  return null;
}

function ensureDefaultRegion(): ToastController {
  clearDefaultRegionIfDetached();
  const existing = getDefaultController();
  if (existing) return existing;

  const region = document.createElement('div');
  region.className = 'var-ui-toast__region';
  region.setAttribute('data-var-ui-toast-region', '');
  region.setAttribute('popover', 'manual');
  region.setAttribute('data-placement', 'bottom-end');
  region.setAttribute('data-var-ui-max-visible', '3');
  region.setAttribute('aria-live', 'polite');
  region.setAttribute('aria-relevant', 'additions');
  document.body.append(region);
  return initToastRegion(region);
}

function showToast(content: ToastShowInput): string {
  return ensureDefaultRegion().show(content);
}

export const toast: ToastController & ((content: ToastShowInput) => string) = Object.assign(
  showToast,
  {
    show: showToast,
    dismiss: (id: string) => ensureDefaultRegion().dismiss(id),
    hide: (id: string) => ensureDefaultRegion().hide(id),
    update: (id: string, patch: Partial<ToastShowInput>) => ensureDefaultRegion().update(id, patch),
    dismissAll: () => ensureDefaultRegion().dismissAll(),
  },
);
