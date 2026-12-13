import { page, userEvent } from 'vite-plus/test/browser';
import { act, closes, describeOverlaySequences, opens, policies } from '../test/overlaySequences';
import { CommandPalette } from './CommandPalette';

// Bounded exhaustive open-state check; see src/test/overlaySequences.tsx.
const apple = /Mac|iPhone|iPad/.test(navigator.platform);
const pressModK = () => userEvent.keyboard(apple ? '{Meta>}k{/Meta}' : '{Control>}k{/Control}');
const dialog = () =>
  page
    .getByRole('dialog', { name: 'Commands', includeHidden: true })
    .element() as HTMLDialogElement;
const search = () => page.getByRole('textbox', { name: 'Search…', includeHidden: true });

describeOverlaySequences({
  name: 'CommandPalette',
  policies: [policies.uncontrolled, policies.vetoes, policies.follows, policies.keepsOpen],
  render: (root) => (
    <CommandPalette
      {...root}
      aria-label="Commands"
      items={[
        { id: 'settings', title: 'Open settings' },
        { id: 'profile', title: 'Edit profile' },
      ]}
    />
  ),
  popup: dialog,
  // No trigger: the hotkey and the parent open it.
  observe: () => ({ 'content mounted': search().query() !== null }),
  actions: [
    {
      words: 'user presses the hotkey',
      enabled: (open) => !open,
      run: pressModK,
      expect: opens('imperative'),
    },
    {
      words: 'user presses the hotkey while open',
      enabled: (open) => open,
      run: pressModK,
      expect: closes('imperative'),
    },
    act.escape(),
    act.escapePastVetoLimit(dialog),
    act.backdrop(dialog),
    act.closePress(
      'user chooses a command',
      () => page.getByRole('option', { name: 'Open settings' }),
      'trigger-press',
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
    act.clickInside('user clicks the search field', search),
    ...act.parent(),
  ],
});
