/**
 * Bounded exhaustive check that an overlay's open state stays in sync (#368, F4; first written for
 * the Dialog in #365).
 *
 * A spec names an overlay's consumer policies and the actions a user, the page or the parent can
 * take. `describeOverlaySequences` enumerates every sequence of up to DEPTH actions that the model
 * allows and registers one `test()` per policy and sequence. Each test mounts the overlay open, in
 * real Chromium with trusted input, runs the sequence and checks after every action:
 *
 *   agree    every view of the open state says the same thing: the native element (`<dialog>`
 *            `open` and `:modal`, or `:popover-open`), the root's `data-open`, the trigger's
 *            `aria-expanded` and whether the content is mounted;
 *   decided  that shared state is what the consumer decided (accepted, vetoed, ignored);
 *   reported the action produced exactly the expected `onOpenChange` calls: one per real request,
 *            with the reason of its gesture, none for a prop change or a click inside.
 *
 * Depth: VITE_OVERLAY_SEQUENCE_DEPTH (default 1, so it runs in CI). Run deeper after changing
 * useOverlayRoot, useDialogElement, usePopoverElement, useMountedWhileAnimating or changeEvent:
 *   VITE_OVERLAY_SEQUENCE_DEPTH=2 vp test run --project '@var-ui/react (browser)' sequences
 */
import { useState, type ReactNode } from 'react';
import { page, userEvent, type Locator } from 'vite-plus/test/browser';
import { describe, test } from 'vite-plus/test';
import type { OverlayOpenChangeHandler, OverlayOpenChangeReason } from '../overlays';
import { clickBackdrop, finishAll, inTopLayer, parkPointer, raf } from './browser';
import { renderUI } from './render';

// Vite exposes `VITE_*` variables to the browser; this package has no `vite/client` types.
const env = (import.meta as ImportMeta & { env: Record<string, string | undefined> }).env;
const DEPTH = Number(env.VITE_OVERLAY_SEQUENCE_DEPTH ?? 1);

/** An action that has not finished after this long is reported as hung (ms). */
const STEP_TIMEOUT = 5000;

/** How the app around the overlay answers `onOpenChange`. Every run starts with the overlay open. */
export type Policy = {
  name: string;
  controlled: boolean;
  /** `details.cancel()` on every close request. */
  vetoClose: boolean;
  /** Controlled only: the parent copies a close into `open` (otherwise it keeps `open={true}`). */
  followClose: boolean;
  /** The `dismissable` prop, for overlays that have one. */
  dismissable?: boolean;
};

export const policies = {
  uncontrolled: { name: 'uncontrolled', controlled: false, vetoClose: false, followClose: true },
  vetoes: {
    name: 'uncontrolled, vetoes closes',
    controlled: false,
    vetoClose: true,
    followClose: true,
  },
  follows: { name: 'controlled, follows', controlled: true, vetoClose: false, followClose: true },
  keepsOpen: {
    name: 'controlled, keeps open',
    controlled: true,
    vetoClose: false,
    followClose: false,
  },
} satisfies Record<string, Policy>;

export type Report = { next: boolean; reason: OverlayOpenChangeReason };

export type World = {
  policy: Policy;
  log: Report[];
  setParentOpen: (open: boolean) => void;
};

/** What the spec's `render` spreads on the overlay root. */
export type RootProps = (
  | { open: boolean; defaultOpen?: never }
  | { defaultOpen: true; open?: never }
) & {
  onOpenChange: OverlayOpenChangeHandler;
};

/** Allowed `onOpenChange` reports for an action, and the open state the consumer then decides. */
export type Outcome = { reports: Report[][]; open: boolean | 'unchanged' };

export type Action = {
  /** Plain words, used in test names and failure steps. */
  words: string;
  enabled: (open: boolean, p: Policy) => boolean;
  run: (world: World) => unknown;
  expect: (p: Policy) => Outcome;
};

/** What the spec reads after every step. */
export type View = {
  /** The root's own answer (`data-open` on the popup): every other view must match it. */
  open: boolean;
  /** Every other view of the open state, by name. */
  views: Record<string, boolean>;
};

export type OverlaySpec = {
  name: string;
  policies: Policy[];
  actions: Action[];
  /** The overlay, open-state props spread on its root; `dismissable` from the policy if it has one. */
  render: (root: RootProps, policy: Policy) => ReactNode;
  /** The native popup element (`<dialog>` or `[popover]`), open or closed. */
  popup: () => HTMLElement;
  /** The views of the open state other than the native element's. */
  observe: () => Record<string, boolean>;
  /**
   * Known bugs: matching sequences run as `test.fails`, so they stay visible and turn red once the
   * bug is fixed (then delete the entry).
   */
  known?: Array<{ bug: string; when: (policy: Policy, sequence: Action[]) => boolean }>;
};

/** Whether the consumer lets a close request through under `p`. */
export const acceptsClose = (p: Policy) => !p.vetoClose && (!p.controlled || p.followClose);

/** A close request with one of `reasons` (several when the reason depends on timing). */
export const closes =
  (...reasons: OverlayOpenChangeReason[]) =>
  (p: Policy): Outcome => ({
    reports: reasons.map((reason) => [{ next: false, reason }]),
    open: !acceptsClose(p),
  });

export const opens = (reason: OverlayOpenChangeReason) => (): Outcome => ({
  reports: [[{ next: true, reason }]],
  open: true,
});

export const nothing = (): Outcome => ({ reports: [[]], open: 'unchanged' });

const whenOpen = (open: boolean) => open;
const whenClosed = (open: boolean) => !open;

/** Actions most overlays share. Each spec picks the ones it supports. */
export const act = {
  /** A press on the trigger: opens when closed, and closes with `closeReason` if given when open. */
  trigger: (trigger: () => Locator, closeReason?: OverlayOpenChangeReason): Action[] => [
    {
      words: 'user clicks the trigger',
      enabled: whenClosed,
      run: () => userEvent.click(trigger()),
      expect: opens('trigger-press'),
    },
    ...(closeReason
      ? [
          {
            words: 'user clicks the trigger while open',
            enabled: whenOpen,
            run: () => userEvent.click(trigger()),
            expect: closes(closeReason),
          },
        ]
      : []),
  ],
  escape: (): Action => ({
    words: 'user presses Escape',
    enabled: whenOpen,
    run: () => userEvent.keyboard('{Escape}'),
    expect: closes('escape-key'),
  }),
  /**
   * Chromium lets a page cancel Escape once per user activation; past that it fires a
   * non-cancelable `cancel` and closes the dialog itself. Trusted Escapes from the test driver never
   * hit that limit (each arrives cancelable), so this replays the browser's sequence: the keydown
   * (untrusted, so the browser does not act on it), the non-cancelable `cancel`, then the native
   * close.
   */
  escapePastVetoLimit: (dialog: () => HTMLDialogElement): Action => ({
    words: 'user presses Escape past the veto limit (non-cancelable cancel, then native close)',
    enabled: whenOpen,
    run: () => {
      (document.activeElement ?? document.body).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      dialog().dispatchEvent(new Event('cancel', { cancelable: false }));
      dialog().close();
    },
    expect: closes('escape-key'),
  }),
  backdrop: (dialog: () => HTMLDialogElement): Action => ({
    words: 'user clicks the backdrop',
    enabled: whenOpen,
    run: () => clickBackdrop(dialog()),
    expect: (p) => (p.dismissable === false ? nothing() : closes('outside-press')(p)),
  }),
  /** A click on the page's Outside button (the harness renders it next to the overlay). */
  outsidePress: (): Action => ({
    words: 'user clicks a button outside',
    enabled: whenOpen,
    run: () => userEvent.click(page.getByRole('button', { name: 'Outside' })),
    expect: closes('outside-press'),
  }),
  /** A press inside the overlay that closes it (a Close part, a submit, an item). */
  closePress: (
    words: string,
    target: () => Locator,
    ...reasons: OverlayOpenChangeReason[]
  ): Action => ({
    words,
    enabled: whenOpen,
    run: () => userEvent.click(target()),
    expect: closes(...reasons),
  }),
  clickInside: (words: string, target: () => Locator): Action => ({
    words,
    enabled: whenOpen,
    run: () => userEvent.click(target()),
    expect: nothing,
  }),
  /** Page script closes the native element; the reason depends on how recent the last gesture was. */
  script: (words: string, run: () => unknown, ...reasons: OverlayOpenChangeReason[]): Action => ({
    words,
    enabled: whenOpen,
    run,
    expect: closes(...reasons),
  }),
  parent: (): Action[] => [
    {
      words: 'parent sets open={true}',
      enabled: (open, p) => p.controlled && !open,
      run: (w) => w.setParentOpen(true),
      expect: () => ({ reports: [[]], open: true }),
    },
    {
      words: 'parent sets open={false}',
      enabled: (open, p) => p.controlled && open,
      run: (w) => w.setParentOpen(false),
      expect: () => ({ reports: [[]], open: false }),
    },
  ],
};

function withTimeout<T>(work: Promise<T> | T, what: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`hung: ${what} did not finish in ${STEP_TIMEOUT}ms`)),
      STEP_TIMEOUT,
    );
  });
  return Promise.race([Promise.resolve(work), timeout]).finally(() => clearTimeout(timer));
}

function Harness({ spec, world }: { spec: OverlaySpec; world: World }) {
  const { policy } = world;
  const [open, setOpen] = useState(true);
  world.setParentOpen = setOpen;
  const onOpenChange: OverlayOpenChangeHandler = (next, details) => {
    world.log.push({ next, reason: details.reason });
    if (!next && policy.vetoClose) details.cancel();
    if (policy.controlled && (next || policy.followClose)) setOpen(next);
  };
  const root: RootProps = policy.controlled
    ? { open, onOpenChange }
    : { defaultOpen: true, onOpenChange };
  return (
    <>
      <button type="button">Outside</button>
      {spec.render(root, policy)}
    </>
  );
}

/** Let commits, queued native events and re-shows land; skip exit transitions to their end. */
async function settle(spec: OverlaySpec): Promise<void> {
  await raf();
  await finishAll(spec.popup());
  await raf();
}

function read(spec: OverlaySpec): View {
  const popup = spec.popup();
  const native: Record<string, boolean> =
    popup instanceof HTMLDialogElement
      ? { 'native open': popup.open, ':modal': popup.matches(':modal') }
      : { ':popover-open': popup.matches(':popover-open') };
  return {
    open: popup.hasAttribute('data-open'),
    views: { ...native, 'in top layer': inTopLayer(popup), ...spec.observe() },
  };
}

/** The views that disagree with the root, or null. */
function disagreement(view: View): string | null {
  const off = Object.entries(view.views).filter(([, v]) => v !== view.open);
  if (off.length === 0) return null;
  return `root data-open=${view.open}, but ${off.map(([k, v]) => `${k}=${v}`).join(', ')}`;
}

const fmt = (reports: Report[]) =>
  reports.length === 0
    ? 'none'
    : reports.map((r) => `onOpenChange(${r.next}, '${r.reason}')`).join(', ');

/** Every sequence of 1..depth actions the model allows from an open overlay. */
function sequences(spec: OverlaySpec, policy: Policy, depth: number): Action[][] {
  const out: Action[][] = [];
  const walk = (prefix: Action[], open: boolean) => {
    if (prefix.length > 0) out.push(prefix);
    if (prefix.length >= depth) return;
    for (const action of spec.actions) {
      if (!action.enabled(open, policy)) continue;
      const decided = action.expect(policy).open;
      walk([...prefix, action], decided === 'unchanged' ? open : decided);
    }
  };
  walk([], true);
  return out;
}

/** Same user-activation, pointer and focus state for every run, then mount. */
async function mount(spec: OverlaySpec, policy: Policy): Promise<World> {
  await parkPointer();
  // A trusted click first, so every run starts from the same user-activation state (Chromium lets
  // a page cancel Escape once per activation).
  const probe = document.createElement('button');
  probe.textContent = 'reset';
  document.body.append(probe);
  await userEvent.click(probe);
  probe.remove();
  const world: World = { policy, log: [], setParentOpen: () => {} };
  renderUI(<Harness spec={spec} world={world} />);
  await settle(spec);
  return world;
}

async function run(spec: OverlaySpec, policy: Policy, sequence: Action[]): Promise<void> {
  const world = await mount(spec, policy);
  const steps = [`start: ${policy.name}, open`];
  const fail = (check: string, detail: string) =>
    new Error(`${check}: ${detail}\n  ${steps.join('\n  ')}`);

  const initial = disagreement(read(spec));
  if (initial) throw fail('agree', initial);

  for (const action of sequence) {
    const before = read(spec).open;
    const want = action.expect(policy);
    world.log = [];
    try {
      await withTimeout(action.run(world), action.words);
      await withTimeout(settle(spec), `settling after: ${action.words}`);
    } catch (error) {
      steps.push(`${action.words} -> threw`);
      throw fail('hung', String(error));
    }
    const got = world.log;
    const after = read(spec);
    steps.push(`${action.words} -> ${fmt(got)}; now ${after.open ? 'open' : 'closed'}`);
    if (!want.reports.some((w) => fmt(w) === fmt(got))) {
      throw fail('reported', `expected ${want.reports.map(fmt).join(' or ')}`);
    }
    const broken = disagreement(after);
    if (broken) throw fail('agree', broken);
    const decided = want.open === 'unchanged' ? before : want.open;
    if (after.open !== decided) {
      throw fail(
        'decided',
        `consumer decided ${decided ? 'open' : 'closed'}, overlay is ${after.open ? 'open' : 'closed'}`,
      );
    }
  }
}

/** Registers one test per policy and sequence of up to DEPTH actions. */
export function describeOverlaySequences(spec: OverlaySpec): void {
  describe(`${spec.name} open-state sync, every sequence up to ${DEPTH} action(s)`, () => {
    for (const policy of spec.policies) {
      describe(policy.name, () => {
        for (const sequence of sequences(spec, policy, DEPTH)) {
          const name = sequence.map((a) => a.words).join(' → ');
          const known = spec.known?.find((k) => k.when(policy, sequence));
          if (known)
            test.fails(`${name} (known bug: ${known.bug})`, () => run(spec, policy, sequence));
          else test(name, () => run(spec, policy, sequence));
        }
      });
    }
  });
}
