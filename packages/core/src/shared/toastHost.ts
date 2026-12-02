import type { Tone } from './semanticTone';

/**
 * Live-region role for a toast. Only urgent toasts interrupt a screen reader (`alert`, assertive);
 * everything else waits its turn (`status`, polite). `urgent` defaults to `tone === 'danger'`.
 */
export function toastRole(tone: Tone, urgent?: boolean): 'alert' | 'status' {
  return (urgent ?? tone === 'danger') ? 'alert' : 'status';
}

/**
 * Keeps a toast region usable while modal `<dialog>`s are open.
 *
 * A modal dialog makes everything outside it inert, top-layer popovers included, so a toast
 * region in `<body>` can be seen but not clicked (or read) while one is open. `followModals`
 * moves `host` (the region, or an element that only wraps it) into the topmost open modal dialog
 * and back to where it was (its parent when this was called) when the last one closes. Moving a node hides any popover inside it, so
 * `onMove` runs after every move to show the region again. When a dialog opens and the host does
 * not move (a non-modal `show()`), `onMove` also runs, so the region can re-promote itself above
 * it in the top layer.
 *
 * Inside a dialog the region inherits the dialog's inherited styles (font, color); the toast
 * recipe sets its own colors. One shared observer serves every host. Returns the unsubscribe.
 */
export function followModals(host: HTMLElement, onMove: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => {};
  const entry: Host = { host, home: host.parentElement ?? document.body, onMove };
  hosts.add(entry);
  start();
  place(entry);
  syncRemovals();
  return () => {
    hosts.delete(entry);
    if (hosts.size === 0) stop();
  };
}

type Host = { host: HTMLElement; home: HTMLElement; onMove: () => void };

const hosts = new Set<Host>();
/** Open modal dialogs, oldest first (the last one is on top). */
let modals: HTMLDialogElement[] = [];
let attributes: MutationObserver | null = null;
/** Watches removals only while some host sits inside a dialog that could be unmounted. */
let removals: MutationObserver | null = null;

const isModal = (dialog: HTMLDialogElement): boolean => {
  try {
    return dialog.isConnected && dialog.open && dialog.matches(':modal');
  } catch {
    return false;
  }
};

const topModal = (): HTMLDialogElement | null => {
  modals = modals.filter(isModal);
  return modals[modals.length - 1] ?? null;
};

/** Moves `entry.host` to the top modal (or home). Returns whether it moved. */
function place(entry: Host): boolean {
  // Removed by its owner (not by an unmounted dialog): leave it alone.
  if (!entry.host.isConnected && !(entry.host.parentElement instanceof HTMLDialogElement)) {
    return false;
  }
  const target = topModal() ?? entry.home;
  if (entry.host.parentElement === target) return false;
  target.append(entry.host);
  entry.onMove();
  return true;
}

function placeAll(promote: boolean): void {
  hosts.forEach((entry) => {
    if (!place(entry) && promote) entry.onMove();
  });
  syncRemovals();
}

function syncRemovals(): void {
  const nested = [...hosts].some((entry) => entry.host.parentElement instanceof HTMLDialogElement);
  if (nested && !removals) {
    removals = new MutationObserver(() => {
      // A dialog unmounted without `close()` takes the host with it.
      const orphaned = [...hosts].some(
        (entry) =>
          entry.host.parentElement instanceof HTMLDialogElement &&
          !entry.host.parentElement.isConnected,
      );
      if (orphaned) placeAll(false);
    });
    removals.observe(document.body, { childList: true, subtree: true });
  } else if (!nested && removals) {
    removals.disconnect();
    removals = null;
  }
}

function onOpenChange(records: MutationRecord[]): void {
  let opened = false;
  for (const { target } of records) {
    if (!(target instanceof HTMLDialogElement)) continue;
    modals = modals.filter((dialog) => dialog !== target);
    if (isModal(target)) modals.push(target);
    if (target.open) opened = true;
  }
  placeAll(opened);
}

function start(): void {
  if (attributes) return;
  // Dialogs that were already open: document order is the best guess at stacking order.
  modals = Array.from(document.querySelectorAll('dialog')).filter(isModal);
  attributes = new MutationObserver(onOpenChange);
  attributes.observe(document, { subtree: true, attributes: true, attributeFilter: ['open'] });
}

function stop(): void {
  attributes?.disconnect();
  attributes = null;
  removals?.disconnect();
  removals = null;
  modals = [];
}
