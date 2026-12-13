import { page } from 'vite-plus/test/browser';
import { act, describeOverlaySequences, policies } from '../test/overlaySequences';
import { Drawer } from './Drawer';

// Bounded exhaustive open-state check; see src/test/overlaySequences.tsx.
const trigger = () => page.getByRole('button', { name: 'Filters' });
const dialog = () =>
  page.getByRole('dialog', { name: 'Filters', includeHidden: true }).element() as HTMLDialogElement;
const field = () => page.getByRole('textbox', { name: 'Search', includeHidden: true });

describeOverlaySequences({
  name: 'Drawer',
  policies: [
    policies.uncontrolled,
    policies.vetoes,
    { ...policies.uncontrolled, name: 'uncontrolled, not dismissable', dismissable: false },
    policies.follows,
    policies.keepsOpen,
  ],
  render: (root, policy) => (
    <Drawer.Root {...root} dismissable={policy.dismissable ?? true}>
      <Drawer.Trigger>
        <button type="button">Filters</button>
      </Drawer.Trigger>
      <Drawer.Popup aria-label="Filters">
        <input aria-label="Search" />
        <Drawer.Close>
          <button type="button">Done</button>
        </Drawer.Close>
      </Drawer.Popup>
    </Drawer.Root>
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
      'user clicks Drawer.Close',
      () => page.getByRole('button', { name: 'Done' }),
      'close-press',
    ),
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
    act.clickInside('user clicks the text field inside', field),
    ...act.parent(),
  ],
});
