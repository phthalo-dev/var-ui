/**
 * Bounded exhaustive check of the `<Dialog>` open-state sync.
 *
 * Every sequence of up to DEPTH user/page actions, for every consumer policy, is run against the
 * real `Dialog` component (useOverlayRoot + useDialogElement + useMountedWhileAnimating) in real
 * headless Chromium, with trusted input. After every action it checks:
 *
 *   agree    the native `<dialog>` (open, :modal), the root (`data-open`, trigger
 *            `aria-expanded`) and the mounted body all say the same thing;
 *   decided  that shared state is what the consumer decided (accepted, vetoed, ignored);
 *   reported the action produced exactly the expected `onOpenChange` calls: one per real request,
 *            with the reason of its gesture, none for a prop change or a click inside.
 *
 * Depth: VITE_DIALOG_SYNC_DEPTH (default 1, about 15s, so it runs in CI); VITE_DIALOG_SYNC_TRACE=1
 * logs every sequence. A failure prints the shortest counterexamples as steps. Run deeper after
 * changing useDialogElement, useOverlayRoot, useMountedWhileAnimating or changeEvent (depth 2 is
 * about 100s, depth 3 about 10 minutes):
 *   VITE_DIALOG_SYNC_DEPTH=2 vp test run --project '@var-ui/react (browser)' Dialog.sequences
 */
import { cleanup, render } from '@testing-library/react';
import { useState } from 'react';
import { userEvent } from 'vite-plus/test/browser';
import { expect, test } from 'vite-plus/test';
import '../../../core/src/theme/base-styles';
import '../../../core/src/theme/register-default';
import { Dialog } from './Dialog';
import { DesignSystemProvider } from '../DesignSystemProvider';
import { IconProvider } from '../icons';
import type { OverlayOpenChangeHandler, OverlayOpenChangeReason } from '../overlays';
import { clickBackdrop, finishAll, parkPointer, raf } from '../test/browser';

// Vite exposes `VITE_*` variables to the browser; this package has no `vite/client` types.
const env = (import.meta as ImportMeta & { env: Record<string, string | undefined> }).env;
const DEPTH = Number(env.VITE_DIALOG_SYNC_DEPTH ?? 1);
const TRACE = Boolean(env.VITE_DIALOG_SYNC_TRACE);

/** Budget for one policy's whole exploration (ms); depth 2 takes about 30s for the largest. */
const SEQUENCE_TIMEOUT = 5 * 60 * 1000 * Math.max(1, DEPTH - 1);

/** An action that has not finished after this long is reported as hung (ms). */
const STEP_TIMEOUT = 5000;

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

/** How the app around the dialog answers `onOpenChange`. Every policy starts with the dialog open. */
type Policy = {
  name: string;
  controlled: boolean;
  /** `details.cancel()` on every close request. */
  vetoClose: boolean;
  /** Controlled only: the parent copies a close into `open` (otherwise it keeps `open={true}`). */
  followClose: boolean;
  dismissable: boolean;
};

const POLICIES: Policy[] = [
  {
    name: 'uncontrolled',
    controlled: false,
    vetoClose: false,
    followClose: true,
    dismissable: true,
  },
  {
    name: 'uncontrolled, vetoes closes',
    controlled: false,
    vetoClose: true,
    followClose: true,
    dismissable: true,
  },
  {
    name: 'uncontrolled, not dismissable',
    controlled: false,
    vetoClose: false,
    followClose: true,
    dismissable: false,
  },
  {
    name: 'controlled, follows',
    controlled: true,
    vetoClose: false,
    followClose: true,
    dismissable: true,
  },
  {
    name: 'controlled, keeps open',
    controlled: true,
    vetoClose: false,
    followClose: false,
    dismissable: true,
  },
];

type Report = { next: boolean; reason: OverlayOpenChangeReason };

type World = {
  policy: Policy;
  log: Report[];
  setParentOpen: (open: boolean) => void;
};

function Harness({ world }: { world: World }) {
  const { policy } = world;
  const [open, setOpen] = useState(true);
  world.setParentOpen = setOpen;
  const onOpenChange: OverlayOpenChangeHandler = (next, details) => {
    world.log.push({ next, reason: details.reason });
    if (!next && policy.vetoClose) details.cancel();
    if (policy.controlled && (next || policy.followClose)) setOpen(next);
  };
  const state = policy.controlled ? { open } : { defaultOpen: true };
  // Same theme setup as packages/react/src/components/Dialog.browser.test.tsx.
  return (
    <DesignSystemProvider applyToDocument>
      <IconProvider icons={{}}>
        <Dialog.Root {...state} onOpenChange={onOpenChange} dismissable={policy.dismissable}>
          <Dialog.Trigger>
            <button type="button" data-testid="trigger">
              open
            </button>
          </Dialog.Trigger>
          <Dialog.Popup data-testid="dialog" aria-label="Verify" size="sm">
            <input data-testid="body" aria-label="field" />
            <form method="dialog">
              <button data-testid="submit">submit</button>
            </form>
            <Dialog.Close>
              <button type="button" data-testid="close">
                close
              </button>
            </Dialog.Close>
          </Dialog.Popup>
        </Dialog.Root>
      </IconProvider>
    </DesignSystemProvider>
  );
}

const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
const dialogEl = () => q('dialog') as HTMLDialogElement;

/** What the consumer does with a close request under `policy`. */
const acceptsClose = (p: Policy) => !p.vetoClose && (!p.controlled || p.followClose);

type Action = {
  name: string;
  /** Plain words for counterexamples. */
  words: string;
  enabled: (open: boolean, p: Policy) => boolean;
  run: (world: World) => Promise<void> | void;
  /** Allowed `onOpenChange` reports for this action, and the state the consumer then decides. */
  expect: (p: Policy) => { reports: Report[][]; open: boolean | 'unchanged' };
};

const close =
  (reason: OverlayOpenChangeReason, ...more: OverlayOpenChangeReason[]) =>
  (p: Policy) => ({
    reports: [reason, ...more].map((r) => [{ next: false, reason: r }]),
    open: !acceptsClose(p),
  });

const ACTIONS: Action[] = [
  {
    name: 'trigger',
    words: 'user clicks the Dialog.Trigger button',
    enabled: (open) => !open,
    run: () => userEvent.click(q('trigger')!),
    expect: () => ({ reports: [[{ next: true, reason: 'trigger-press' }]], open: true }),
  },
  {
    name: 'escape',
    words: 'user presses Escape',
    enabled: (open) => open,
    run: () => userEvent.keyboard('{Escape}'),
    expect: close('escape-key'),
  },
  {
    // Chromium lets a page cancel Escape once per user activation; past that it fires a
    // non-cancelable `cancel` and closes the dialog itself. Trusted Escapes from the test driver
    // never hit that limit here (each one arrives cancelable), so this replays the browser's
    // sequence: the keydown (untrusted, so the browser does not act on it), the non-cancelable
    // `cancel`, then the native close.
    name: 'escapePastVetoLimit',
    words: 'user presses Escape past the veto limit (non-cancelable cancel, then native close)',
    enabled: (open) => open,
    run: () => {
      const dialog = dialogEl();
      (document.activeElement ?? document.body).dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
      );
      dialog.dispatchEvent(new Event('cancel', { cancelable: false }));
      dialog.close();
    },
    expect: close('escape-key'),
  },
  {
    name: 'backdrop',
    words: 'user clicks the backdrop',
    enabled: (open) => open,
    run: () => clickBackdrop(dialogEl()),
    expect: (p) =>
      p.dismissable ? close('outside-press')(p) : { reports: [[]], open: 'unchanged' },
  },
  {
    name: 'closeButton',
    words: 'user clicks Dialog.Close',
    enabled: (open) => open,
    run: () => userEvent.click(q('close')!),
    expect: close('close-press'),
  },
  {
    name: 'formSubmit',
    words: 'user submits a <form method="dialog"> inside the dialog',
    enabled: (open) => open,
    run: () => userEvent.click(q('submit')!),
    expect: close('close-press'),
  },
  {
    name: 'requestClose',
    words: 'page script calls dialog.requestClose()',
    enabled: (open) => open,
    run: () => dialogEl().requestClose(),
    expect: close('imperative'),
  },
  {
    name: 'nativeClose',
    words: 'page script calls dialog.close()',
    enabled: (open) => open,
    run: () => dialogEl().close(),
    // `close-press` when a click inside the dialog came less than 500ms before (documented).
    expect: close('imperative', 'close-press'),
  },
  {
    name: 'clickInside',
    words: 'user clicks the text field inside the dialog',
    enabled: (open) => open,
    run: () => userEvent.click(q('body')!),
    expect: () => ({ reports: [[]], open: 'unchanged' }),
  },
  {
    name: 'parentOpen',
    words: 'parent sets open={true}',
    enabled: (open, p) => p.controlled && !open,
    run: (w) => w.setParentOpen(true),
    expect: () => ({ reports: [[]], open: true }),
  },
  {
    name: 'parentClose',
    words: 'parent sets open={false}',
    enabled: (open, p) => p.controlled && open,
    run: (w) => w.setParentOpen(false),
    expect: () => ({ reports: [[]], open: false }),
  },
];

/** Let commits, queued `close` events and re-shows land; skip exit transitions to their end. */
async function settle(): Promise<void> {
  await raf();
  const dialog = dialogEl();
  if (dialog) await finishAll(dialog);
  await raf();
}

function observe() {
  const dialog = dialogEl();
  return {
    nativeOpen: dialog.open,
    modal: dialog.matches(':modal'),
    rootOpen: dialog.hasAttribute('data-open'),
    expanded: q('trigger')?.getAttribute('aria-expanded') === 'true',
    mounted: q('body') !== null,
    modals: document.querySelectorAll('dialog:modal').length,
  };
}

/** The first property this state breaks, or null. */
function agreement(): string | null {
  const s = observe();
  const values = [s.nativeOpen, s.modal, s.rootOpen, s.expanded, s.mounted];
  if (values.some((v) => v !== s.rootOpen) || s.modals > 1) {
    return `native open=${s.nativeOpen}, :modal=${s.modal}, root open=${s.rootOpen}, trigger aria-expanded=${s.expanded}, body mounted=${s.mounted}, modal dialogs=${s.modals}`;
  }
  return null;
}

const fmt = (reports: Report[]) =>
  reports.length === 0
    ? 'none'
    : reports.map((r) => `onOpenChange(${r.next}, '${r.reason}')`).join(', ');

type Check = 'agree' | 'decided' | 'reported' | 'hung';

type Failure = { policy: string; steps: string[]; check: Check; detail: string };

/** Reset what leaks between runs in one page (activation, focus, pointer) and mount. */
async function mount(policy: Policy): Promise<World> {
  cleanup();
  document.body.innerHTML = '';
  await parkPointer();
  // A trusted click first, so every run starts from the same user-activation state (Chromium lets
  // a page cancel Escape once per activation).
  const probe = document.createElement('button');
  probe.textContent = 'reset';
  document.body.append(probe);
  await userEvent.click(probe);
  probe.remove();
  const world: World = { policy, log: [], setParentOpen: () => {} };
  render(<Harness world={world} />);
  await settle();
  return world;
}

/** Runs `prefix`, checking after every step. Returns the failure, or the actions enabled at the end. */
async function runSequence(
  policy: Policy,
  prefix: Action[],
): Promise<{ failure: Failure } | { enabled: Action[] }> {
  const world = await mount(policy);
  const steps: string[] = [`start: ${policy.name}, dialog open`];
  const fail = (check: Check, detail: string) => ({
    failure: { policy: policy.name, steps, check, detail },
  });
  const initial = agreement();
  if (initial) return fail('agree', initial);

  for (const action of prefix) {
    const before = observe().rootOpen;
    const want = action.expect(policy);
    world.log = [];
    if (TRACE)
      console.info(
        `[dialog sync] ${policy.name}: ${[...steps.slice(1).map((x) => x.split(' -> ')[0]), action.words].join(' / ')}`,
      );
    try {
      await withTimeout(action.run(world), action.words);
      await withTimeout(settle(), `settling after: ${action.words}`);
    } catch (error) {
      steps.push(`${action.words} -> threw`);
      return fail('hung', String(error));
    }
    const got = world.log;
    const after = observe();
    steps.push(`${action.words} -> ${fmt(got)}; now ${after.rootOpen ? 'open' : 'closed'}`);
    if (!want.reports.some((w) => fmt(w) === fmt(got))) {
      return fail('reported', `expected ${want.reports.map(fmt).join(' or ')}`);
    }
    const broken = agreement();
    if (broken) return fail('agree', broken);
    const decided = want.open === 'unchanged' ? before : want.open;
    if (after.rootOpen !== decided) {
      return fail(
        'decided',
        `consumer decided ${decided ? 'open' : 'closed'}, dialog is ${after.rootOpen ? 'open' : 'closed'}`,
      );
    }
  }
  const open = observe().rootOpen;
  return { enabled: ACTIONS.filter((a) => a.enabled(open, policy)) };
}

/** Depth-first over every enabled sequence up to DEPTH; a failing prefix is not extended. */
async function explore(
  policy: Policy,
  prefix: Action[],
  failures: Failure[],
  stats: { runs: number },
) {
  stats.runs += 1;
  const result = await runSequence(policy, prefix);
  if ('failure' in result) {
    failures.push(result.failure);
    return;
  }
  if (prefix.length >= DEPTH) return;
  for (const action of result.enabled) await explore(policy, [...prefix, action], failures, stats);
}

const describeFailure = (f: Failure) =>
  `\n  ${f.check}: ${f.detail}\n    ${f.steps.join('\n    ')}`;

for (const policy of POLICIES) {
  test(
    `dialog sync, every sequence up to ${DEPTH} actions: ${policy.name}`,
    async () => {
      const failures: Failure[] = [];
      const stats = { runs: 0 };
      await explore(policy, [], failures, stats);
      cleanup();
      failures.sort((a, b) => a.steps.length - b.steps.length);
      console.info(
        `[dialog sync] ${policy.name}: ${stats.runs} runs, ${failures.length} counterexample(s)`,
      );
      const report = failures.slice(0, 5).map(describeFailure).join('\n');
      expect(
        failures.length,
        `${failures.length} counterexample(s), shortest first:${report}`,
      ).toBe(0);
    },
    SEQUENCE_TIMEOUT,
  );
}
