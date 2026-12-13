import { page } from 'vite-plus/test/browser';
import { act, describeOverlaySequences, policies } from '../test/overlaySequences';
import { Dialog } from './Dialog';

// Bounded exhaustive open-state check; see src/test/overlaySequences.tsx.
const trigger = () => page.getByRole('button', { name: 'Open' });
const dialog = () =>
  page.getByRole('dialog', { name: 'Verify', includeHidden: true }).element() as HTMLDialogElement;
const field = () => page.getByRole('textbox', { name: 'Field', includeHidden: true });

describeOverlaySequences({
  name: 'Dialog',
  policies: [
    policies.uncontrolled,
    policies.vetoes,
    { ...policies.uncontrolled, name: 'uncontrolled, not dismissable', dismissable: false },
    policies.follows,
    policies.keepsOpen,
  ],
  render: (root, policy) => (
    <Dialog.Root {...root} dismissable={policy.dismissable ?? true}>
      <Dialog.Trigger>
        <button type="button">Open</button>
      </Dialog.Trigger>
      <Dialog.Popup aria-label="Verify" size="sm">
        <input aria-label="Field" />
        <form method="dialog">
          <button>Submit</button>
        </form>
        <Dialog.Close>
          <button type="button">Close</button>
        </Dialog.Close>
      </Dialog.Popup>
    </Dialog.Root>
  ),
  popup: dialog,
  observe: () => ({
    'trigger aria-expanded': trigger().element().getAttribute('aria-expanded') === 'true',
    'content mounted': field().query() !== null,
  }),
  actions: [
    ...act.trigger(trigger),
    act.escape(),
    act.escapePastVetoLimit(dialog),
    act.backdrop(dialog),
    act.closePress(
      'user clicks Dialog.Close',
      () => page.getByRole('button', { name: 'Close' }),
      'close-press',
    ),
    act.closePress(
      'user submits a <form method="dialog"> inside',
      () => page.getByRole('button', { name: 'Submit' }),
      'close-press',
    ),
    act.script(
      'page script calls dialog.requestClose()',
      () => dialog().requestClose(),
      'imperative',
    ),
    // `close-press` when a click inside the dialog came less than 500ms before (documented).
    act.script(
      'page script calls dialog.close()',
      () => dialog().close(),
      'imperative',
      'close-press',
    ),
    act.clickInside('user clicks the text field inside', field),
    ...act.parent(),
  ],
});
