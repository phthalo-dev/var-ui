import { page } from 'vite-plus/test/browser';
import {
  acceptsClose,
  act,
  describeOverlaySequences,
  policies,
  type Action,
  type Policy,
} from '../test/overlaySequences';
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

/**
 * The menu stays open after a declined close, but React Aria's state does not recover from a
 * declined trigger press, or from a declined Escape when the parent keeps `open`.
 */
const desyncs = (policy: Policy, action: Action) =>
  !acceptsClose(policy) &&
  (action === closeFromTrigger || (action === escape && policy.controlled));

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
  known: [
    {
      // The shell reports `outside-press`; when that is declined, React Aria's focus-loss close
      // reports the same pointerdown again as `focus`. Other overlays ask once.
      bug: '#451, a declined outside press is asked again as focus',
      when: (policy, sequence) => {
        if (acceptsClose(policy)) return false;
        const at = sequence.indexOf(outsidePress);
        return at >= 0 && !sequence.slice(0, at).some((a) => desyncs(policy, a));
      },
    },
    {
      bug: '#452, after a declined close, Escape reports nothing and choosing an item reports focus',
      when: (policy, sequence) => {
        const at = sequence.findIndex((a) => desyncs(policy, a));
        return at >= 0 && sequence.slice(at + 1).some((a) => a === escape || a === choose);
      },
    },
  ],
});
