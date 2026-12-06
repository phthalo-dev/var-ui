import type { ReactElement } from 'react';
import { page, userEvent, type Locator } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { Button } from '../components/Button';
import { DateInput } from '../components/DateInput';
import { Dialog } from '../components/Dialog';
import { Menu } from '../components/Menu';
import { MultiSelector } from '../components/MultiSelector';
import { NumberInput } from '../components/NumberInput';
import { Popover } from '../components/Popover';
import { Select } from '../components/Select';
import { TextField } from '../components/TextField';
import { TimeInput } from '../components/TimeInput';
import { Tokenizer } from '../components/Tokenizer';
import { Text } from '../components/Typography';

type Size = 'sm' | 'md' | 'lg';
const SIZES: Size[] = ['sm', 'md', 'lg'];
const options = [
  { value: 'a', label: 'Apple' },
  { value: 'b', label: 'Banana' },
];
const noop = () => {};

/** The box drawn around a control: the control itself or its nearest ancestor with a border. */
function frameOf(control: Element): HTMLElement {
  for (let el: Element | null = control; el; el = el.parentElement) {
    if (parseFloat(getComputedStyle(el).borderTopWidth) > 0) return el as HTMLElement;
  }
  throw new Error('no bordered box around the control');
}

const textbox = () => page.getByRole('textbox').first();
const button = () => page.getByRole('button').first();
const combobox = () => page.getByRole('combobox').first();
const group = () => page.getByRole('group').first();

const controls: [string, (size: Size) => ReactElement, () => Locator][] = [
  ['TextField', (size) => <TextField label="L" size={size} />, textbox],
  ['NumberInput', (size) => <NumberInput label="L" size={size} />, textbox],
  ['Select', (size) => <Select label="L" size={size} options={options} />, button],
  [
    'MultiSelector',
    (size) => (
      <MultiSelector label="L" size={size} options={options} value={[]} onValueChange={noop} />
    ),
    button,
  ],
  [
    'Tokenizer',
    (size) => <Tokenizer label="L" size={size} options={options} value={[]} onValueChange={noop} />,
    combobox,
  ],
  ['DateInput', (size) => <DateInput label="L" size={size} />, group],
  ['TimeInput', (size) => <TimeInput label="L" size={size} />, group],
  ['Button', (size) => <Button size={size}>L</Button>, button],
];

describe('control sizes', () => {
  test.each(controls)('%s: sm < md < lg', async (_, render, control) => {
    const heights: number[] = [];
    for (const size of SIZES) {
      const { unmount } = renderUI(render(size));
      await expect.element(control()).toBeInTheDocument();
      heights.push(frameOf(control().element()).getBoundingClientRect().height);
      unmount();
    }
    const [sm, md, lg] = heights;
    expect(sm, `heights ${heights.join(' < ')}`).toBeLessThan(md!);
    expect(md, `heights ${heights.join(' < ')}`).toBeLessThan(lg!);
  });
});

describe('overlay stacking', () => {
  /** A sticky app header above everything else on the page, as apps often have. */
  function Header({ children }: { children: ReactElement }) {
    return (
      <header
        style={{
          position: 'fixed',
          inset: '0 0 auto 0',
          height: 400,
          zIndex: 9999,
          background: 'white',
        }}
      >
        {children}
      </header>
    );
  }

  /** The overlay is what a click at its centre lands on, not the header under it. */
  function expectOnTop(overlay: Element) {
    const r = overlay.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    expect(overlay.contains(hit), `hit ${hit?.outerHTML.slice(0, 80)}`).toBe(true);
  }

  test('a menu opened from the header is above it', async () => {
    renderUI(
      <Header>
        <Menu.Root>
          <Menu.Trigger>
            <button type="button">Account</button>
          </Menu.Trigger>
          <Menu.Popup aria-label="Account">
            <Menu.Item id="profile">Profile</Menu.Item>
            <Menu.Item id="out">Sign out</Menu.Item>
          </Menu.Popup>
        </Menu.Root>
      </Header>,
    );
    await userEvent.click(page.getByRole('button', { name: 'Account' }));
    const menu = page.getByRole('menu');
    await expect.element(menu).toBeVisible();
    expectOnTop(menu.element());
  });

  test('a select list opened from the header is above it', async () => {
    renderUI(
      <Header>
        <Select label="Fruit" options={options} />
      </Header>,
    );
    await userEvent.click(page.getByRole('button', { name: 'Fruit', exact: false }));
    const listbox = page.getByRole('listbox');
    await expect.element(listbox).toBeVisible();
    expectOnTop(listbox.element());
  });

  test('a popover opened from the header is above it', async () => {
    renderUI(
      <Header>
        <Popover.Root>
          <Popover.Trigger>
            <button type="button">Details</button>
          </Popover.Trigger>
          <Popover.Popup>
            <Popover.Title>Details</Popover.Title>
            <Popover.Content>Shipping in two days.</Popover.Content>
          </Popover.Popup>
        </Popover.Root>
      </Header>,
    );
    await userEvent.click(page.getByRole('button', { name: 'Details' }));
    const popup = page.getByRole('dialog', { name: 'Details' });
    await expect.element(popup).toBeVisible();
    expectOnTop(popup.element());
  });

  test('a dialog is above the header', async () => {
    renderUI(
      <>
        <Header>
          <span>App</span>
        </Header>
        <Dialog.Root defaultOpen>
          <Dialog.Popup>
            <Dialog.Title>Settings</Dialog.Title>
          </Dialog.Popup>
        </Dialog.Root>
      </>,
    );
    const dialog = page.getByRole('dialog', { name: 'Settings' });
    await expect.element(dialog).toBeVisible();
    expectOnTop(dialog.element());
  });
});

describe('Text', () => {
  const long = 'A sentence that wraps onto several lines in a narrow column of text. '.repeat(6);

  test.each([2, 5])('lineClamp={%i} shows that many lines', async (lines) => {
    renderUI(
      <div style={{ width: 160 }}>
        <Text>One line</Text>
        <Text lineClamp={lines}>{long}</Text>
      </div>,
    );
    const one = page.getByText('One line').element().getBoundingClientRect().height;
    const clamped = page.getByText(long.trim(), { exact: false }).element().getBoundingClientRect();
    expect(clamped.height / one).toBeCloseTo(lines, 0);
  });

  test('size and eyebrow change how much room the text takes', async () => {
    renderUI(
      <div>
        <Text>Sample</Text>
        <Text size="xl">Sample</Text>
        <Text eyebrow>Sample</Text>
      </div>,
    );
    // Three copies of the same word, in render order: plain, xl, eyebrow.
    const glyphs = (index: number) => {
      const range = document.createRange();
      range.selectNodeContents(page.getByText('Sample', { exact: true }).nth(index).element());
      return range.getBoundingClientRect();
    };
    const plain = glyphs(0);
    expect(glyphs(1).height).toBeGreaterThan(plain.height);
    // The eyebrow is uppercase and tracked out.
    expect(glyphs(2).width).toBeGreaterThan(plain.width);
  });

  test('whiteSpace="pre-wrap" keeps line breaks', async () => {
    renderUI(
      <div>
        <Text>{'first\nsecond'}</Text>
        <Text whiteSpace="pre-wrap">{'first\nsecond '}</Text>
      </div>,
    );
    const normal = page.getByText('first second', { exact: false }).first().element();
    const kept = page.getByText(/first\s+second\s$/).element();
    expect(kept.getBoundingClientRect().height).toBeGreaterThan(
      normal.getBoundingClientRect().height * 1.5,
    );
  });
});
