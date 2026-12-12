import { render } from '@testing-library/react';
import { StrictMode, useState, type ReactNode } from 'react';
import {
  Button,
  ComboBox,
  Dialog as RacDialog,
  DialogTrigger,
  Input,
  Label,
  ListBox,
  ListBoxItem,
  Select,
  SelectValue,
} from 'react-aria-components';
import { page, userEvent } from 'vite-plus/test/browser';
import { beforeAll, describe, expect, test, vi } from 'vite-plus/test';
import { animating, finishAll, freezeAt, holdMotion, raf, settled } from '../test/browser';
import { NativePopover, toAnchorPlacement } from './NativePopover';

// Bare positioning (no design system): the contract under test is the adapter, not the recipe.
beforeAll(() => {
  const style = document.createElement('style');
  style.textContent = `
    .np { position: fixed; inset: auto; margin: 0; padding: 0; border: 1px solid; background: Canvas;
      position-area: block-end span-inline-end; position-try-fallbacks: flip-block;
      transition: opacity 120ms, overlay 120ms allow-discrete, display 120ms allow-discrete; opacity: 1; }
    .np[data-placement="top"] { position-area: block-start; }
    @starting-style { .np:popover-open { opacity: 0; } }
    .np:not(:popover-open) { opacity: 0; }
  `;
  document.head.append(style);
});

const pinned = (top: number) =>
  ({ position: 'fixed', top, left: 40, width: 200 }) as React.CSSProperties;

const trigger = () => page.getByRole('button', { name: 'Fruit', exact: false });
const listbox = () => page.getByRole('listbox');
const option = (name: string) => page.getByRole('option', { name, exact: true });
/** The shell under test: the native popover around the listbox. */
const shell = (ref: { current: HTMLDivElement | null }) => ref.current!;
const rect = (el: Element) => el.getBoundingClientRect();

const FruitSelect = ({
  shellRef,
  children,
}: {
  shellRef?: React.Ref<HTMLDivElement>;
  children?: ReactNode;
}) => (
  <Select aria-label="Fruit">
    <Button>
      <SelectValue />
    </Button>
    <NativePopover className="np" ref={shellRef}>
      <ListBox>
        <ListBoxItem id="a">Apple</ListBoxItem>
        <ListBoxItem id="b">Banana</ListBoxItem>
      </ListBox>
    </NativePopover>
    {children}
  </Select>
);

async function open() {
  await userEvent.click(trigger());
  await expect.element(listbox()).toBeVisible();
}

describe('toAnchorPlacement', () => {
  test('maps RAC placements to the platform vocabulary', () => {
    expect(toAnchorPlacement('bottom start')).toBe('bottom start');
    expect(toAnchorPlacement('end top')).toBe('end start');
    expect(toAnchorPlacement('left')).toBe('start');
    expect(toAnchorPlacement('right bottom')).toBe('end end');
    expect(toAnchorPlacement('top')).toBe('top');
    expect(toAnchorPlacement(undefined)).toBe('bottom start');
    expect(toAnchorPlacement('nonsense')).toBe('bottom start');
  });
});

describe('outside a RAC trigger, and RAC hidden collection pass', () => {
  test('renders children unchanged with no RAC context', async () => {
    render(
      <NativePopover className="np">
        <button type="button">kid</button>
      </NativePopover>,
    );
    await expect.element(page.getByRole('button', { name: 'kid' })).toBeVisible();
  });

  test('the collection is built (value text resolves) while the list stays closed', async () => {
    render(
      <Select aria-label="Fruit" defaultValue="b">
        <Button>
          <SelectValue />
        </Button>
        <NativePopover className="np">
          <ListBox>
            <ListBoxItem id="a">Apple</ListBoxItem>
            <ListBoxItem id="b">Banana</ListBoxItem>
          </ListBox>
        </NativePopover>
      </Select>,
    );
    // The selected item's text came from the hidden pass, although nothing is open.
    await expect.element(trigger()).toHaveTextContent('Banana');
    await expect.element(listbox()).not.toBeInTheDocument();
  });
});

describe('shell contract (Select)', () => {
  test('the open shell carries the documented overlay hooks', async () => {
    const ref = { current: null as HTMLDivElement | null };
    render(<FruitSelect shellRef={ref} />);
    await expect.element(shell(ref)).toHaveAttribute('data-closed');
    await open();
    await expect.element(shell(ref)).toHaveAttribute('data-open');
    await expect.element(shell(ref)).toHaveAttribute('data-placement', 'bottom start');
  });

  test('the popup is positioned under the trigger (anchored to RAC triggerRef)', async () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <div style={pinned(60)}>
        <FruitSelect shellRef={ref} />
      </div>,
    );
    await open();
    await settled(shell(ref));
    const t = rect(trigger().element());
    const p = rect(shell(ref));
    expect(Math.round(p.left)).toBe(Math.round(t.left));
    expect(p.top).toBeGreaterThanOrEqual(t.bottom - 1);
  });

  test('flips above near the viewport bottom', async () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <div style={pinned(window.innerHeight - 30)}>
        <FruitSelect shellRef={ref} />
      </div>,
    );
    await open();
    await settled(shell(ref));
    expect(rect(shell(ref)).bottom).toBeLessThanOrEqual(rect(trigger().element()).top + 1);
  });

  test('placement and matchWidth props', async () => {
    const ref = { current: null as HTMLDivElement | null };
    render(
      <div style={pinned(300)}>
        <Select aria-label="Fruit">
          <Button>
            <SelectValue />
          </Button>
          <NativePopover className="np" placement="top" matchWidth ref={ref}>
            <ListBox>
              <ListBoxItem id="a">A</ListBoxItem>
            </ListBox>
          </NativePopover>
        </Select>
      </div>,
    );
    await open();
    await settled(shell(ref));
    await expect.element(shell(ref)).toHaveAttribute('data-placement', 'top');
    const t = rect(trigger().element());
    const p = rect(shell(ref));
    expect(p.bottom).toBeLessThanOrEqual(t.top + 1);
    expect(Math.round(p.width)).toBe(Math.round(t.width));
  });

  test('children mount only while open and through the exit', async () => {
    holdMotion();
    const ref = { current: null as HTMLDivElement | null };
    render(<FruitSelect shellRef={ref} />);
    await expect.element(option('Apple')).not.toBeInTheDocument();
    await userEvent.click(trigger());
    await animating(shell(ref));
    await expect.element(option('Apple')).toBeInTheDocument();
    await finishAll(shell(ref));
    await userEvent.keyboard('{Escape}');
    await animating(shell(ref));
    await expect.element(trigger()).toHaveAttribute('aria-expanded', 'false');
    await expect.element(option('Apple')).toBeInTheDocument(); // still exiting
    expect(freezeAt(shell(ref), 0.5)).toBeGreaterThan(0);
    expect(Number(getComputedStyle(shell(ref)).opacity)).toBeLessThan(1);
    await finishAll(shell(ref));
    await expect.element(option('Apple')).not.toBeInTheDocument();
  });

  test('props pass through: className, style, data-*, ref, onKeyDown', async () => {
    const ref = { current: null as HTMLDivElement | null };
    const onKeyDown = vi.fn();
    render(
      <Select aria-label="Fruit">
        <Button>
          <SelectValue />
        </Button>
        <NativePopover
          className="np extra"
          style={{ minWidth: 123 }}
          ref={ref}
          onKeyDown={onKeyDown}
          data-x="1"
        >
          <ListBox>
            <ListBoxItem id="a">Apple</ListBoxItem>
          </ListBox>
        </NativePopover>
      </Select>,
    );
    await open();
    // The shell is a dialog named by the Select (an aria-label on it loses to RAC's
    // aria-labelledby: https://github.com/phthalo-dev/var-ui/issues/377).
    const choices = page.getByRole('dialog', { name: 'Fruit' });
    await expect.element(choices).toBeVisible();
    expect(ref.current).toBe(choices.element());
    await expect.element(choices).toHaveClass('extra');
    await expect.element(choices).toHaveAttribute('data-x', '1');
    expect(rect(choices.element()).width).toBeGreaterThanOrEqual(123);
    await userEvent.keyboard('{ArrowDown}');
    expect(onKeyDown).toHaveBeenCalled();
  });

  test('the popup state follows RAC state under StrictMode, controlled and uncontrolled', async () => {
    function Controlled() {
      const [isOpen, setOpen] = useState(false);
      return (
        <StrictMode>
          <button type="button" onClick={() => setOpen(true)}>
            ext
          </button>
          <Select aria-label="Fruit" isOpen={isOpen} onOpenChange={setOpen}>
            <Button>
              <SelectValue />
            </Button>
            <NativePopover className="np">
              <ListBox>
                <ListBoxItem id="a">Apple</ListBoxItem>
              </ListBox>
            </NativePopover>
          </Select>
        </StrictMode>
      );
    }
    render(<Controlled />);
    await userEvent.click(page.getByRole('button', { name: 'ext' }));
    await expect.element(listbox()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
  });
});

describe('dismissal', () => {
  test('outside pointerdown closes (and the target still receives the click)', async () => {
    const onClick = vi.fn();
    render(
      <>
        <button type="button" onClick={onClick}>
          out
        </button>
        <FruitSelect />
      </>,
    );
    await open();
    await userEvent.click(page.getByRole('button', { name: 'out' }));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('pressing the trigger again toggles it closed', async () => {
    render(<FruitSelect />);
    await open();
    await userEvent.click(trigger());
    await expect.element(listbox()).not.toBeInTheDocument();
  });

  test('Escape closes and does not leak to an enclosing native dialog', async () => {
    const dialog = document.createElement('dialog');
    dialog.setAttribute('aria-label', 'Host');
    document.body.append(dialog);
    const host = document.createElement('div');
    dialog.append(host);
    render(<FruitSelect />, { container: host });
    dialog.showModal();
    await open();
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(page.getByRole('dialog', { name: 'Host' })).toBeVisible();
  });

  test('focus returns to the trigger after selecting, and is left alone after an outside press on a button', async () => {
    render(
      <>
        <button type="button">out</button>
        <FruitSelect />
      </>,
    );
    await open();
    await userEvent.click(option('Apple'));
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(trigger()).toHaveFocus();

    await open();
    await userEvent.click(page.getByRole('button', { name: 'out' }));
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'out' })).toHaveFocus();
  });
});

// Menus: the var-ui `Menu` provides react-aria's menu contexts itself (no RAC `MenuTrigger`, whose
// press responder would reach the items); its keyboard, focus and dismissal contract is covered in
// `components/Menu.browser.test.tsx`.

describe('ComboBox (non-modal: focus stays in the input)', () => {
  function Combo({ groupRef }: { groupRef?: React.Ref<HTMLDivElement> }) {
    return (
      <ComboBox aria-label="Fruit">
        <Label>Fruit</Label>
        <div ref={groupRef} style={pinned(60)}>
          <Input />
          <Button>v</Button>
        </div>
        <NativePopover className="np">
          <ListBox>
            <ListBoxItem id="a">Apple</ListBoxItem>
            <ListBoxItem id="b">Banana</ListBoxItem>
          </ListBox>
        </NativePopover>
      </ComboBox>
    );
  }
  const input = () => page.getByRole('combobox', { name: 'Fruit', exact: false });

  test('typing opens the list; the input keeps focus; the popup is not a dialog', async () => {
    const group = { current: null as HTMLDivElement | null };
    render(<Combo groupRef={group} />);
    await userEvent.click(input());
    await userEvent.keyboard('a');
    await expect.element(listbox()).toBeVisible();
    await expect.element(input()).toHaveFocus();
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    // Anchored to the group (RAC's triggerRef), not just the input.
    const popup = listbox().element().closest<HTMLElement>('[popover]')!;
    await settled(popup);
    expect(Math.round(rect(popup).left)).toBe(Math.round(rect(group.current!).left));
  });

  test('clicking inside the input while open does not close it; selecting does', async () => {
    render(<Combo />);
    await userEvent.click(input());
    await userEvent.keyboard('a');
    await expect.element(listbox()).toBeVisible();
    await userEvent.click(input());
    await raf();
    await expect.element(listbox()).toBeVisible();
    await userEvent.click(option('Banana'));
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(input()).toHaveValue('Banana');
  });
});

describe('inside a native modal dialog', () => {
  // A Menu inside a modal dialog: `components/Menu.browser.test.tsx` ('Menu inside a modal Dialog').

  test('RAC contexts are cleared for the content (clearContexts): no Button context leak', async () => {
    // Select clears the trigger's Button/Label/Text contexts; a Button inside the popup must be a
    // plain button, not the Select trigger (no aria-haspopup, not pressed state).
    render(
      <Select aria-label="Fruit">
        <Button>
          <SelectValue />
        </Button>
        <NativePopover className="np">
          <Button>inner</Button>
          <ListBox>
            <ListBoxItem id="a">Apple</ListBoxItem>
          </ListBox>
        </NativePopover>
      </Select>,
    );
    await open();
    await expect
      .element(page.getByRole('button', { name: 'inner' }))
      .not.toHaveAttribute('aria-haspopup');
  });

  // `DialogTrigger` only supplies the open state here: the content has nothing pressable.
  test('a RAC DatePicker-style DialogTrigger content keeps its own dialog role', async () => {
    render(
      <DialogTrigger>
        <Button>Open</Button>
        <NativePopover className="np">
          <RacDialog aria-label="Inner">content</RacDialog>
        </NativePopover>
      </DialogTrigger>,
    );
    await userEvent.click(page.getByRole('button', { name: 'Open' }));
    await expect.element(page.getByRole('dialog', { name: 'Inner' })).toBeVisible();
    // The shell is not a second dialog around the content's own dialog.
    expect(page.getByRole('dialog').elements()).toHaveLength(1);
  });
});
