import { page } from 'vite-plus/test/browser';
import { act, describeOverlaySequences, policies, type Action } from '../test/overlaySequences';
import { Menu } from './Menu';

// Bounded exhaustive open-state check; see src/test/overlaySequences.tsx.
const trigger = () => page.getByRole('button', { name: 'Actions' });
/** The popover shell around the menu (named by its trigger); it stays in the DOM while closed. */
const shell = () =>
  page.getByRole('dialog', { name: 'Actions', includeHidden: true }).element() as HTMLElement;
const menu = () => page.getByRole('menu', { name: 'Song actions', includeHidden: true });

const [openFromTrigger, closeFromTrigger] = act.trigger(trigger, 'trigger-press') as [
  Action,
  Action,
];
const escape = act.escape();
const outsidePress = act.outsidePress();
// Choosing an item closes with reason `imperative` (CommandPalette says `trigger-press`).
const choose = act.closePress(
  'user chooses an item',
  () => page.getByRole('menuitem', { name: 'Share' }),
  'imperative',
);

describeOverlaySequences({
  name: 'Menu',
  policies: [policies.uncontrolled, policies.vetoes, policies.follows, policies.keepsOpen],
  render: (root) => (
    <Menu.Root {...root}>
      <Menu.Trigger>
        <button type="button">Actions</button>
      </Menu.Trigger>
      <Menu.Popup aria-label="Song actions">
        <Menu.Item id="queue">Add to queue</Menu.Item>
        <Menu.Item id="share">Share</Menu.Item>
      </Menu.Popup>
    </Menu.Root>
  ),
  popup: shell,
  observe: () => ({
    'trigger aria-expanded': trigger().element().getAttribute('aria-expanded') === 'true',
    'menu mounted': menu().query() !== null,
  }),
  actions: [openFromTrigger, closeFromTrigger, escape, outsidePress, choose, ...act.parent()],
});
