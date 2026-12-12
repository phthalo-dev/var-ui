import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { defaultIcons } from '@var-ui/icons';
import { settled } from '../test/browser';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Collapsible, CollapsibleGroup, type CollapsibleGroupProps } from './Collapsible';

const trigger = (name: string) => page.getByRole('button', { name });
const body = (text: string) => page.getByText(text);

async function expectOpen(name: string, text: string, open: boolean) {
  await expect.element(trigger(name)).toHaveAttribute('aria-expanded', String(open));
  if (open) await expect.element(body(text)).toBeVisible();
  else await expect.element(body(text)).not.toBeVisible();
}

describe('Collapsible (real browser)', () => {
  test('the trigger controls a panel that is hidden until it opens', async () => {
    renderUI(
      <section aria-label="Snippet">
        <Collapsible title="Show code" variant="bordered">
          <pre>const x = 1</pre>
        </Collapsible>
      </section>,
      { icons: defaultIcons },
    );
    const button = trigger('Show code');
    await expect.element(button).toHaveAttribute('aria-expanded', 'false');
    const panel = document.getElementById(button.element().getAttribute('aria-controls')!);
    expect(panel?.contains(body('const x = 1').element())).toBe(true);
    await expect.element(body('const x = 1')).not.toBeVisible();

    await userEvent.click(button);
    await expectOpen('Show code', 'const x = 1', true);
    await expect.element(page.getByRole('group', { name: 'Show code' })).toBeVisible();
    await expectAccessible(page.getByRole('region', { name: 'Snippet' }));

    await userEvent.click(button);
    await expectOpen('Show code', 'const x = 1', false);
  });

  test('once open, the panel shows all of its content and pushes what follows down', async () => {
    renderUI(
      <>
        <Collapsible title="Show code">
          <pre>const x = 1</pre>
        </Collapsible>
        <p>After</p>
      </>,
    );
    const afterClosed = body('After').element().getBoundingClientRect().top;
    await userEvent.click(trigger('Show code'));
    const panel = page.getByRole('group', { name: 'Show code' }).element();
    await settled(panel);
    const content = body('const x = 1').element().getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    expect(content.height).toBeGreaterThan(0);
    expect(box.top).toBeLessThanOrEqual(content.top);
    expect(box.bottom).toBeGreaterThanOrEqual(content.bottom);
    const hit = document.elementFromPoint(content.left + 2, content.top + content.height / 2);
    expect(body('const x = 1').element().contains(hit)).toBe(true);
    expect(body('After').element().getBoundingClientRect().top).toBeGreaterThanOrEqual(box.bottom);
    expect(body('After').element().getBoundingClientRect().top).toBeGreaterThan(afterClosed);
  });

  test('keyboard: Enter and Space toggle the focused trigger', async () => {
    renderUI(
      <>
        <button type="button">Before</button>
        <Collapsible title="Show code" headingLevel={false}>
          <pre>const x = 1</pre>
        </Collapsible>
      </>,
    );
    await userEvent.click(trigger('Before'));
    await userEvent.tab();
    await expect.element(trigger('Show code')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expectOpen('Show code', 'const x = 1', true);
    await userEvent.keyboard(' ');
    await expectOpen('Show code', 'const x = 1', false);
  });

  test('controlled: shows the state it is given and reports what a press asks for', async () => {
    const onExpandedChange = vi.fn();
    function Controlled() {
      const [expanded, setExpanded] = useState(false);
      return (
        <>
          <Collapsible title="Show code" expanded={expanded} onExpandedChange={onExpandedChange}>
            <pre>const x = 1</pre>
          </Collapsible>
          <button type="button" onClick={() => setExpanded(true)}>
            Expand from outside
          </button>
        </>
      );
    }
    renderUI(<Controlled />);
    await userEvent.click(trigger('Show code'));
    expect(onExpandedChange).toHaveBeenLastCalledWith(true);
    await expectOpen('Show code', 'const x = 1', false);
    await userEvent.click(trigger('Expand from outside'));
    await expectOpen('Show code', 'const x = 1', true);
  });

  test('uncontrolled: defaultExpanded starts open and reports each toggle', async () => {
    const onExpandedChange = vi.fn();
    renderUI(
      <Collapsible title="Show code" defaultExpanded onExpandedChange={onExpandedChange}>
        <pre>const x = 1</pre>
      </Collapsible>,
    );
    await expectOpen('Show code', 'const x = 1', true);
    await userEvent.click(trigger('Show code'));
    await userEvent.click(trigger('Show code'));
    expect(onExpandedChange.mock.calls).toEqual([[false], [true]]);
    await expectOpen('Show code', 'const x = 1', true);
  });
});

function Group(props: Partial<CollapsibleGroupProps>) {
  return (
    <CollapsibleGroup {...props}>
      <Collapsible id="a" title="Alpha">
        <p>Alpha panel</p>
      </Collapsible>
      <Collapsible id="b" title="Beta">
        <p>Beta panel</p>
      </Collapsible>
    </CollapsibleGroup>
  );
}

describe('CollapsibleGroup (real browser)', () => {
  test('single (default): opening one panel closes the other', async () => {
    renderUI(<Group />);
    await userEvent.click(trigger('Alpha'));
    await expectOpen('Alpha', 'Alpha panel', true);
    await userEvent.click(trigger('Beta'));
    await expectOpen('Beta', 'Beta panel', true);
    await expectOpen('Alpha', 'Alpha panel', false);
  });

  test('multiple: panels stay open together and changes report every open id', async () => {
    const onExpandedChange = vi.fn();
    renderUI(<Group multiple defaultExpanded={['a']} onExpandedChange={onExpandedChange} />);
    await expectOpen('Alpha', 'Alpha panel', true);
    await userEvent.click(trigger('Beta'));
    expect(onExpandedChange).toHaveBeenLastCalledWith(['a', 'b']);
    await expectOpen('Alpha', 'Alpha panel', true);
    await expectOpen('Beta', 'Beta panel', true);
  });

  test('controlled: the group shows the ids it is given', async () => {
    const onExpandedChange = vi.fn();
    function Controlled() {
      const [expanded, setExpanded] = useState(['a']);
      return (
        <>
          <Group expanded={expanded} onExpandedChange={onExpandedChange} />
          <button type="button" onClick={() => setExpanded(['b'])}>
            Show beta
          </button>
        </>
      );
    }
    renderUI(<Controlled />);
    await userEvent.click(trigger('Beta'));
    expect(onExpandedChange).toHaveBeenLastCalledWith(['b']);
    await expectOpen('Alpha', 'Alpha panel', true);
    await expectOpen('Beta', 'Beta panel', false);
    await userEvent.click(trigger('Show beta'));
    await expectOpen('Beta', 'Beta panel', true);
    await expectOpen('Alpha', 'Alpha panel', false);
  });
});
