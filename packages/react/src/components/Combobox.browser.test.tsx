import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { animating, finishAll, holdMotion, raf, settled } from '../test/browser';
import { renderUI } from '../test/render';
import { Combobox } from './Combobox';
import { Dialog } from './Dialog';

const OPTIONS = [
  { value: 'apple', label: 'Apple' },
  { value: 'apricot', label: 'Apricot' },
  { value: 'banana', label: 'Banana' },
  { value: 'cherry', label: 'Cherry' },
];

function Box(props: Partial<React.ComponentProps<typeof Combobox.Root>> = {}) {
  return (
    <Combobox.Root aria-label="Fruit" {...props}>
      <Combobox.Input placeholder="Fruit" />
      <Combobox.Popover>
        <Combobox.ListBox items={OPTIONS}>
          {(o) => <Combobox.Item value={o.value}>{o.label}</Combobox.Item>}
        </Combobox.ListBox>
      </Combobox.Popover>
    </Combobox.Root>
  );
}

/** A fixed, 260px wide slot for the field, so the list's geometry can be compared with it. */
function Pinned({ top, rtl = false }: { top: number; rtl?: boolean }) {
  return (
    <div style={{ position: 'fixed', top, width: 260, ...(rtl ? { right: 40 } : { left: 40 }) }}>
      <Box />
    </div>
  );
}

const input = () => page.getByRole('combobox', { name: 'Fruit' });
const listbox = () => page.getByRole('listbox');
const option = (name: string) => page.getByRole('option', { name, exact: true });
/** The list's painted box: the native popover that holds the listbox. */
const box = () => listbox().element().closest<HTMLElement>('[popover]')!;
/** The field's box: the bordered group around the input that the list anchors to. */
const field = () => input().element().parentElement!;
const rect = (el: Element) => el.getBoundingClientRect();

async function typeToOpen(text = 'a') {
  await userEvent.click(input());
  await userEvent.keyboard(text);
  await expect.element(listbox()).toBeVisible();
}

describe('Combobox on a native popover', () => {
  test('typing opens the list; the input keeps focus and the list is not a dialog', async () => {
    renderUI(<Box />);
    await expect.element(listbox()).not.toBeInTheDocument();
    await typeToOpen();
    await expect.element(input()).toHaveFocus();
    await expect.element(input()).toHaveAttribute('aria-expanded', 'true');
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  });

  test('arrows move aria-activedescendant while the input keeps focus; Enter selects and closes', async () => {
    const onValueChange = vi.fn();
    renderUI(<Box onValueChange={onValueChange} />);
    await userEvent.click(input());
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(listbox()).toBeVisible();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(input()).toHaveFocus();
    await vi.waitFor(() => {
      const active = input().element().getAttribute('aria-activedescendant');
      expect(
        page
          .getByRole('option')
          .elements()
          .map((o) => o.id),
      ).toContain(active);
    });
    await userEvent.keyboard('{Enter}');
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onValueChange).toHaveBeenCalledTimes(1);
    await expect.element(input()).toHaveFocus();
  });

  test('clicking an option selects it, sets the input text and keeps focus on the input', async () => {
    const onValueChange = vi.fn();
    renderUI(<Box onValueChange={onValueChange} />);
    await typeToOpen();
    await userEvent.click(option('Apricot'));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onValueChange).toHaveBeenCalledWith('apricot');
    await expect.element(input()).toHaveValue('Apricot');
    await expect.element(input()).toHaveFocus();
  });

  test('clicking inside the input while open does not close it', async () => {
    renderUI(<Box />);
    await typeToOpen();
    await userEvent.click(input());
    await raf();
    await expect.element(listbox()).toBeVisible();
  });

  test('Escape closes the list; focus stays in the input', async () => {
    renderUI(<Box />);
    await typeToOpen();
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(input()).toHaveFocus();
  });

  test('an outside click closes it and the click lands on the target', async () => {
    const onClick = vi.fn();
    renderUI(
      <>
        <button type="button" onClick={onClick}>
          outside
        </button>
        <Box />
      </>,
    );
    await typeToOpen();
    await userEvent.click(page.getByText('outside'));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('Tab moves focus away and closes it', async () => {
    renderUI(
      <>
        <Box />
        <button type="button">next</button>
      </>,
    );
    await typeToOpen();
    await userEvent.tab();
    await expect.element(listbox()).not.toBeInTheDocument();
  });

  test('the list is as wide as the field and sits below it, aligned at the start', async () => {
    renderUI(<Pinned top={40} />);
    await typeToOpen();
    await settled(box());
    const p = rect(box());
    const f = rect(field());
    expect(Math.round(p.width)).toBe(Math.round(f.width));
    expect(p.top).toBeGreaterThanOrEqual(f.bottom - 1);
    expect(Math.round(p.left)).toBe(Math.round(f.left));
  });

  test('flips above the field near the bottom of the viewport', async () => {
    renderUI(<Pinned top={window.innerHeight - 70} />);
    await typeToOpen();
    await settled(box());
    expect(rect(box()).bottom).toBeLessThanOrEqual(rect(field()).top + 1);
  });

  test('RTL: the list aligns to the start (right) edge of the field', async () => {
    renderUI(<Pinned top={40} rtl />, { direction: 'rtl' });
    await typeToOpen();
    await settled(box());
    expect(Math.round(rect(box()).right)).toBe(Math.round(rect(field()).right));
  });

  test('exit keeps the list mounted until the animation ends', async () => {
    holdMotion();
    renderUI(<Box />);
    await typeToOpen();
    const popup = box();
    await animating(popup);
    await finishAll(popup);
    await userEvent.keyboard('{Escape}');
    await animating(popup);
    await expect.element(input()).toHaveAttribute('aria-expanded', 'false');
    await expect.element(listbox()).toBeInTheDocument();
    await finishAll(popup);
    await expect.element(listbox()).not.toBeInTheDocument();
  });

  test('inside a <form> the selected value submits and opening does not submit', async () => {
    const onSubmit = vi.fn((e: React.FormEvent) => e.preventDefault());
    let form: HTMLFormElement | null = null;
    renderUI(
      <form ref={(el) => void (form = el)} onSubmit={onSubmit}>
        <Box name="fruit" />
      </form>,
    );
    await typeToOpen('b');
    expect(onSubmit).not.toHaveBeenCalled();
    await userEvent.click(option('Banana'));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
    expect(new FormData(form!).get('fruit')).toBe('banana');
  });
});

describe('Combobox inside a modal Dialog (no shim)', () => {
  const dialog = () => page.getByRole('dialog', { name: 'Pick' });
  function InDialog({ onValueChange }: { onValueChange?: (value: string | null) => void }) {
    return (
      <Dialog.Root defaultOpen>
        <Dialog.Popup>
          <Dialog.Title>Pick</Dialog.Title>
          <Box onValueChange={onValueChange} />
        </Dialog.Popup>
      </Dialog.Root>
    );
  }

  test('opens inside the dialog, is hit-testable, a trusted click selects, dialog stays open', async () => {
    const onValueChange = vi.fn();
    renderUI(<InDialog onValueChange={onValueChange} />);
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
    await typeToOpen('c');
    // userEvent.click hit-tests: it fails on an inert or covered option.
    await userEvent.click(option('Cherry'));
    await expect.element(listbox()).not.toBeInTheDocument();
    expect(onValueChange).toHaveBeenCalledWith('cherry');
    await expect.element(dialog()).toBeVisible();
  });

  test('Escape closes the list first, the dialog stays open', async () => {
    renderUI(<InDialog />);
    await expect.element(dialog()).toBeVisible();
    await settled(dialog().element());
    await typeToOpen();
    await userEvent.keyboard('{Escape}');
    await expect.element(listbox()).not.toBeInTheDocument();
    await expect.element(dialog()).toBeVisible();
  });
});
