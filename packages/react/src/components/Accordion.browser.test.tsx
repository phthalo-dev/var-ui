import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { defaultIcons } from '@var-ui/icons';
import { settled } from '../test/browser';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Accordion, type AccordionProps } from './Accordion';

function Faq(props: Partial<AccordionProps>) {
  return (
    <section aria-label="FAQ">
      <Accordion {...props}>
        <Accordion.Item id="billing">
          <Accordion.Trigger>Billing</Accordion.Trigger>
          <Accordion.Panel>
            <p>Billing details</p>
          </Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item id="shipping">
          <Accordion.Trigger>Shipping</Accordion.Trigger>
          <Accordion.Panel>
            <p>Shipping details</p>
          </Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item id="returns">
          <Accordion.Trigger>Returns</Accordion.Trigger>
          <Accordion.Panel>
            <p>Returns details</p>
          </Accordion.Panel>
        </Accordion.Item>
      </Accordion>
    </section>
  );
}

const trigger = (name: string) => page.getByRole('button', { name });
const details = (name: string) => page.getByText(`${name} details`);

/** The trigger is expanded and the panel it controls shows its content, or neither. */
async function expectOpen(name: string, open: boolean) {
  await expect.element(trigger(name)).toHaveAttribute('aria-expanded', String(open));
  if (open) await expect.element(details(name)).toBeVisible();
  else await expect.element(details(name)).not.toBeVisible();
}

describe('Accordion (real browser)', () => {
  test('a trigger controls its panel, which is hidden until the trigger opens it', async () => {
    renderUI(<Faq />, { icons: defaultIcons });
    const billing = trigger('Billing');
    await expect.element(billing).toHaveAttribute('aria-expanded', 'false');
    const panel = document.getElementById(billing.element().getAttribute('aria-controls')!);
    expect(panel, 'aria-controls names an element').not.toBeNull();
    expect(panel!.contains(details('Billing').element())).toBe(true);
    await expect.element(details('Billing')).not.toBeVisible();

    await userEvent.click(billing);
    await expectOpen('Billing', true);
    // The panel is announced as a group named by its trigger.
    await expect.element(page.getByRole('group', { name: 'Billing' })).toBeVisible();
    await expectAccessible(page.getByRole('region', { name: 'FAQ' }));

    await userEvent.click(billing);
    await expectOpen('Billing', false);
  });

  test('once open, the panel shows all of its content and takes up room in the flow', async () => {
    renderUI(<Faq />);
    const billingItem = trigger('Billing').element().closest('h3')!.parentElement!;
    const closedHeight = billingItem.getBoundingClientRect().height;
    await userEvent.click(trigger('Billing'));
    const panel = page.getByRole('group', { name: 'Billing' }).element();
    await settled(panel);
    const content = details('Billing').element().getBoundingClientRect();
    const box = panel.getBoundingClientRect();
    expect(content.height).toBeGreaterThan(0);
    expect(box.top).toBeLessThanOrEqual(content.top);
    expect(box.bottom).toBeGreaterThanOrEqual(content.bottom);
    // Nothing paints over the content: a point inside it hits it.
    const hit = document.elementFromPoint(content.left + 2, content.top + content.height / 2);
    expect(details('Billing').element().contains(hit)).toBe(true);
    // The next trigger moves down below the open panel.
    expect(trigger('Shipping').element().getBoundingClientRect().top).toBeGreaterThanOrEqual(
      box.bottom,
    );
    expect(billingItem.getBoundingClientRect().height).toBeGreaterThan(closedHeight);
  });

  test('single (default): opening a panel closes the open one', async () => {
    renderUI(<Faq defaultValue={['billing']} />);
    await expectOpen('Billing', true);
    await userEvent.click(trigger('Shipping'));
    await expectOpen('Shipping', true);
    await expectOpen('Billing', false);
  });

  test('multiple: panels open independently', async () => {
    renderUI(<Faq type="multiple" />);
    await userEvent.click(trigger('Billing'));
    await userEvent.click(trigger('Shipping'));
    await expectOpen('Billing', true);
    await expectOpen('Shipping', true);
    await expectOpen('Returns', false);
  });

  test('collapsible={false} keeps the last open panel open', async () => {
    renderUI(<Faq collapsible={false} defaultValue={['billing']} />);
    await userEvent.click(trigger('Billing'));
    await expectOpen('Billing', true);
  });

  test('uncontrolled: reports the open ids after every toggle', async () => {
    const onValueChange = vi.fn();
    renderUI(<Faq type="multiple" onValueChange={onValueChange} />);
    await userEvent.click(trigger('Billing'));
    await userEvent.click(trigger('Returns'));
    await userEvent.click(trigger('Billing'));
    expect(onValueChange.mock.calls).toEqual([
      [['billing']],
      [['billing', 'returns']],
      [['returns']],
    ]);
    await expectOpen('Returns', true);
  });

  test('controlled: shows the value it is given, not the one a click asks for', async () => {
    const onValueChange = vi.fn();
    function Controlled() {
      const [value, setValue] = useState(['billing']);
      return (
        <>
          <Faq value={value} onValueChange={onValueChange} />
          <button type="button" onClick={() => setValue(['returns'])}>
            Show returns
          </button>
        </>
      );
    }
    renderUI(<Controlled />);
    await expectOpen('Billing', true);
    await userEvent.click(trigger('Shipping'));
    expect(onValueChange).toHaveBeenLastCalledWith(['shipping']);
    await expectOpen('Shipping', false);
    await expectOpen('Billing', true);

    await userEvent.click(page.getByRole('button', { name: 'Show returns' }));
    await expectOpen('Returns', true);
    await expectOpen('Billing', false);
  });

  test('keyboard: Enter and Space toggle; arrows, Home and End move between triggers', async () => {
    renderUI(
      <>
        <button type="button">Before</button>
        <Faq type="multiple" />
      </>,
    );
    await userEvent.click(trigger('Before'));
    await userEvent.tab();
    await expect.element(trigger('Billing')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expectOpen('Billing', true);
    await userEvent.keyboard(' ');
    await expectOpen('Billing', false);

    await userEvent.keyboard('{ArrowDown}');
    await expect.element(trigger('Shipping')).toHaveFocus();
    await userEvent.keyboard(' ');
    await expectOpen('Shipping', true);
    await userEvent.keyboard('{End}');
    await expect.element(trigger('Returns')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(trigger('Shipping')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    await expect.element(trigger('Billing')).toHaveFocus();
  });

  test("a trigger's onKeyDown that prevents a key stops the accordion handling it (#443)", async () => {
    const onKeyDown = vi.fn((event: React.KeyboardEvent) => {
      if (event.key === 'ArrowDown') event.preventDefault();
    });
    renderUI(
      <Accordion>
        <Accordion.Item id="billing">
          <Accordion.Trigger onKeyDown={onKeyDown}>Billing</Accordion.Trigger>
          <Accordion.Panel>Billing details</Accordion.Panel>
        </Accordion.Item>
        <Accordion.Item id="shipping">
          <Accordion.Trigger>Shipping</Accordion.Trigger>
          <Accordion.Panel>Shipping details</Accordion.Panel>
        </Accordion.Item>
      </Accordion>,
    );
    await userEvent.click(trigger('Billing'));
    await expectOpen('Billing', true);

    await userEvent.keyboard('{ArrowDown}');
    expect(onKeyDown).toHaveBeenLastCalledWith(expect.objectContaining({ key: 'ArrowDown' }));
    await expect.element(trigger('Billing')).toHaveFocus();

    // A key the consumer leaves alone is still the accordion's.
    await userEvent.keyboard('{End}');
    await expect.element(trigger('Shipping')).toHaveFocus();
  });

  test('a disabled accordion does not toggle', async () => {
    renderUI(<Faq disabled />);
    await expect.element(trigger('Billing')).toBeDisabled();
    await userEvent.click(trigger('Billing'), { force: true });
    await expectOpen('Billing', false);
  });
});
