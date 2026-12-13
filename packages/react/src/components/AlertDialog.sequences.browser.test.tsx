import { page } from 'vite-plus/test/browser';
import { act, describeOverlaySequences, policies } from '../test/overlaySequences';
import { AlertDialog } from './AlertDialog';

// Bounded exhaustive open-state check; see src/test/overlaySequences.tsx.
const trigger = () => page.getByRole('button', { name: 'Delete' });
const dialog = () =>
  page
    .getByRole('alertdialog', { name: 'Delete file?', includeHidden: true })
    .element() as HTMLDialogElement;
const cancel = () => page.getByRole('button', { name: 'Cancel', includeHidden: true });

describeOverlaySequences({
  name: 'AlertDialog',
  // Not dismissable unless asked: a backdrop press does nothing.
  policies: [
    { ...policies.uncontrolled, dismissable: false },
    { ...policies.vetoes, dismissable: false },
    { ...policies.uncontrolled, name: 'uncontrolled, dismissable', dismissable: true },
    { ...policies.follows, dismissable: false },
    { ...policies.keepsOpen, dismissable: false },
  ],
  render: (root, policy) => (
    <AlertDialog.Root {...root} dismissable={policy.dismissable}>
      <AlertDialog.Trigger>
        <button type="button">Delete</button>
      </AlertDialog.Trigger>
      <AlertDialog.Popup aria-label="Delete file?" size="sm">
        <p>This cannot be undone.</p>
        <AlertDialog.Close>
          <button type="button">Cancel</button>
        </AlertDialog.Close>
      </AlertDialog.Popup>
    </AlertDialog.Root>
  ),
  popup: dialog,
  observe: () => ({
    'trigger aria-expanded': trigger().element().getAttribute('aria-expanded') === 'true',
    'content mounted': cancel().query() !== null,
  }),
  actions: [
    ...act.trigger(trigger),
    act.escape(),
    act.escapePastVetoLimit(dialog),
    act.backdrop(dialog),
    act.closePress('user clicks AlertDialog.Close', cancel, 'close-press'),
    act.script(
      'page script calls dialog.requestClose()',
      () => dialog().requestClose(),
      'imperative',
    ),
    act.script(
      'page script calls dialog.close()',
      () => dialog().close(),
      'imperative',
      'close-press',
    ),
    act.clickInside('user clicks the text inside', () => page.getByText('This cannot be undone.')),
    ...act.parent(),
  ],
});
