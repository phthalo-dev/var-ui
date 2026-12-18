import { page } from 'vite-plus/test/browser';
import {
  act,
  describeOverlaySequences,
  opens,
  policies,
  type Action,
} from '../test/overlaySequences';
import { Popover } from './Popover';

// Bounded exhaustive open-state check; see src/test/overlaySequences.tsx.
const trigger = () => page.getByRole('button', { name: 'Details' });
const popup = () =>
  page.getByRole('dialog', { name: 'Details', includeHidden: true }).element() as HTMLElement;
const field = () => page.getByRole('textbox', { name: 'Name', includeHidden: true });

const closePress = act.closePress(
  'user clicks Popover.Close',
  () => page.getByRole('button', { name: 'Done' }),
  'close-press',
);
const clickInside = act.clickInside('user clicks the text field inside', field);
const hide = act.script(
  'page script calls hidePopover()',
  () => popup().hidePopover(),
  'imperative',
);
const show: Action = {
  words: 'page script calls showPopover()',
  enabled: (open: boolean) => !open,
  run: () => popup().showPopover(),
  expect: opens('imperative'),
};

describeOverlaySequences({
  name: 'Popover',
  policies: [policies.uncontrolled, policies.vetoes, policies.follows, policies.keepsOpen],
  render: (root) => (
    <Popover.Root {...root}>
      <Popover.Trigger>
        <button type="button">Details</button>
      </Popover.Trigger>
      <Popover.Popup aria-label="Details">
        <Popover.Content>
          <input aria-label="Name" />
          <Popover.Close>
            <button type="button">Done</button>
          </Popover.Close>
        </Popover.Content>
      </Popover.Popup>
    </Popover.Root>
  ),
  popup,
  observe: () => ({
    'trigger aria-expanded': trigger().element().getAttribute('aria-expanded') === 'true',
    'content mounted': field().query() !== null,
  }),
  actions: [
    ...act.trigger(trigger, 'trigger-press'),
    act.escape(),
    act.outsidePress(),
    closePress,
    hide,
    show,
    clickInside,
    ...act.parent(),
  ],
});
