import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { defaultIcons } from '@var-ui/icons';
import { contrast, parkPointer, settled, srgba } from '../test/browser';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Chip, ChipGroup } from './Chip';

const modes = ['light', 'dark'] as const;
const appearances = ['solid', 'subtle', 'outline'] as const;
const tones = ['neutral', 'accent'] as const;

const states = [
  { state: 'selected at rest', selected: true, hover: false },
  { state: 'selected + hover', selected: true, hover: true },
  { state: 'unselected + hover', selected: false, hover: true },
];

/** The colour a fill paints over what is behind it, the page by default (a transparent fill shows it). */
function painted(fill: string, behind = getComputedStyle(document.body).backgroundColor): string {
  const [r, g, b, a] = srgba(fill);
  const [pr, pg, pb] = srgba(behind);
  const mix = (top: number, under: number) => Math.round((top * a! + under * (255 - a!)) / 255);
  return `rgb(${mix(r!, pr!)} ${mix(g!, pg!)} ${mix(b!, pb!)})`;
}

describe.each(modes)('toggle Chip in %s mode (real browser)', (mode) => {
  test.each(appearances.flatMap((appearance) => states.map((state) => ({ appearance, ...state }))))(
    '$appearance, $state keeps a readable label',
    async ({ appearance, selected, hover }) => {
      renderUI(
        <div style={{ padding: 40 }}>
          <Chip tone="accent" appearance={appearance} defaultSelected={selected}>
            React
          </Chip>
        </div>,
        { colorMode: mode },
      );
      expect(getComputedStyle(document.documentElement).colorScheme).toBe(mode);
      const chip = page.getByRole('button', { name: 'React' }).element();
      await (hover ? userEvent.hover(chip) : parkPointer());
      await settled(chip);
      const { color, backgroundColor } = getComputedStyle(chip);
      expect(contrast(color, painted(backgroundColor))).toBeGreaterThanOrEqual(4.5);
    },
  );

  test.each(appearances.flatMap((appearance) => tones.map((tone) => ({ appearance, tone }))))(
    'a selected $tone $appearance chip looks different from an unselected one',
    async ({ appearance, tone }) => {
      renderUI(
        <div style={{ padding: 40, display: 'flex', gap: 8 }}>
          <Chip tone={tone} appearance={appearance} selected onSelectedChange={() => {}}>
            On
          </Chip>
          <Chip tone={tone} appearance={appearance} selected={false} onSelectedChange={() => {}}>
            Off
          </Chip>
        </div>,
        { colorMode: mode },
      );
      expect(getComputedStyle(document.documentElement).colorScheme).toBe(mode);
      const on = page.getByRole('button', { name: 'On' });
      const off = page.getByRole('button', { name: 'Off' });
      await expect.element(on).toHaveAttribute('aria-pressed', 'true');
      await expect.element(off).toHaveAttribute('aria-pressed', 'false');
      await parkPointer();
      await settled(on.element());
      const onStyle = getComputedStyle(on.element());
      const offStyle = getComputedStyle(off.element());
      const onFill = painted(onStyle.backgroundColor);
      const offFill = painted(offStyle.backgroundColor);
      const onEdge = painted(onStyle.borderTopColor);
      const offEdge = painted(offStyle.borderTopColor);
      // The fill or the edge changes enough to tell apart at a glance, not by a rounding step.
      // A solid chip is already filled, so it keeps its fill and rings it with a label-coloured edge.
      const fillChange = contrast(onFill, offFill);
      const edgeChange = Math.min(contrast(onEdge, offEdge), contrast(onEdge, onFill));
      expect(Math.max(fillChange, edgeChange)).toBeGreaterThanOrEqual(1.5);
      expect(contrast(onStyle.color, onFill)).toBeGreaterThanOrEqual(4.5);
    },
  );
});

describe.each(modes)('removable toggle Chip in %s mode (real browser)', (mode) => {
  test.each(
    appearances.flatMap((appearance) =>
      [true, false].flatMap((selected) =>
        [false, true].map((hover) => ({ appearance, selected, hover })),
      ),
    ),
  )(
    'the remove icon stays visible on a $appearance chip (selected: $selected, hover: $hover)',
    async ({ appearance, selected, hover }) => {
      renderUI(
        <div style={{ padding: 40 }}>
          <Chip
            tone="accent"
            appearance={appearance}
            selected={selected}
            onSelectedChange={() => {}}
            onRemove={() => {}}
          >
            React
          </Chip>
        </div>,
        { colorMode: mode, icons: defaultIcons },
      );
      const chip = page.getByRole('button', { name: 'React' }).element();
      const remove = page.getByRole('button', { name: 'Remove' }).element();
      await (hover ? userEvent.hover(remove) : parkPointer());
      await settled(chip);
      const fill = painted(getComputedStyle(chip).backgroundColor);
      const behindIcon = painted(getComputedStyle(remove).backgroundColor, fill);
      const glyph = remove.querySelector('svg')!;
      // A graphic needs 3:1 against what is behind it (WCAG 1.4.11).
      expect(contrast(getComputedStyle(glyph).color, behindIcon)).toBeGreaterThanOrEqual(3);
    },
  );
});

describe('toggle Chip selection (real browser)', () => {
  test('a click toggles aria-pressed and reports the new state', async () => {
    const onSelectedChange = vi.fn();
    renderUI(<Chip onSelectedChange={onSelectedChange}>React</Chip>);
    const chip = page.getByRole('button', { name: 'React' });
    await expect.element(chip).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(chip);
    await expect.element(chip).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(chip);
    await expect.element(chip).toHaveAttribute('aria-pressed', 'false');
    expect(onSelectedChange.mock.calls).toEqual([[true], [false]]);
  });

  test('Space and Enter toggle the focused chip', async () => {
    renderUI(
      <>
        <button type="button">Before</button>
        <Chip defaultSelected={false}>React</Chip>
      </>,
    );
    const chip = page.getByRole('button', { name: 'React' });
    await userEvent.click(page.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    await expect.element(chip).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect.element(chip).toHaveAttribute('aria-pressed', 'true');
    await userEvent.keyboard('{Enter}');
    await expect.element(chip).toHaveAttribute('aria-pressed', 'false');
  });

  test('a controlled chip shows the state it is given', async () => {
    const onSelectedChange = vi.fn();
    renderUI(
      <Chip selected={false} onSelectedChange={onSelectedChange}>
        React
      </Chip>,
    );
    const chip = page.getByRole('button', { name: 'React' });
    await userEvent.click(chip);
    expect(onSelectedChange).toHaveBeenCalledExactlyOnceWith(true);
    await expect.element(chip).toHaveAttribute('aria-pressed', 'false');
  });

  test('a disabled chip does not toggle', async () => {
    const onSelectedChange = vi.fn();
    renderUI(
      <Chip disabled onSelectedChange={onSelectedChange}>
        React
      </Chip>,
    );
    const chip = page.getByRole('button', { name: 'React' });
    await expect.element(chip).toBeDisabled();
    await userEvent.click(chip, { force: true });
    expect(onSelectedChange).not.toHaveBeenCalled();
    await expect.element(chip).toHaveAttribute('aria-pressed', 'false');
  });
});

function Tags({ onRemove }: { onRemove?: (tag: string) => void }) {
  const [tags, setTags] = useState(['React', 'Vue', 'Svelte']);
  return (
    <section aria-label="Tags">
      <button type="button">Before</button>
      {tags.map((tag) => (
        <Chip
          key={tag}
          defaultSelected={false}
          removeLabel={`Remove ${tag}`}
          onRemove={() => {
            onRemove?.(tag);
            setTags((current) => current.filter((t) => t !== tag));
          }}
        >
          {tag}
        </Chip>
      ))}
    </section>
  );
}

describe('removable Chip (real browser)', () => {
  test('the remove button removes the chip without toggling it', async () => {
    const onRemove = vi.fn();
    renderUI(<Tags onRemove={onRemove} />, { icons: defaultIcons });
    await userEvent.click(page.getByRole('button', { name: 'Remove Vue' }));
    expect(onRemove).toHaveBeenCalledExactlyOnceWith('Vue');
    await expect.element(page.getByRole('button', { name: 'Vue' })).not.toBeInTheDocument();
    await expect
      .element(page.getByRole('button', { name: 'React' }))
      .toHaveAttribute('aria-pressed', 'false');
  });

  test.each(['{Delete}', '{Backspace}'])('%s on a focused toggle chip removes it', async (key) => {
    const onRemove = vi.fn();
    renderUI(<Tags onRemove={onRemove} />);
    await userEvent.click(page.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Vue' })).toHaveFocus();
    await userEvent.keyboard(key);
    expect(onRemove).toHaveBeenCalledExactlyOnceWith('Vue');
    await expect.element(page.getByRole('button', { name: 'Vue' })).not.toBeInTheDocument();
  });

  test('removable chips pass axe, target size included', async () => {
    renderUI(<Tags />, { icons: defaultIcons });
    await expectAccessible(page.getByRole('region', { name: 'Tags' }));
  });

  test('every chip control is at least a 24px target', async () => {
    renderUI(
      <div>
        <Tags />
        <Chip onRemove={() => {}}>TypeScript</Chip>
      </div>,
      { icons: defaultIcons },
    );
    const sizes = page
      .getByRole('button')
      .elements()
      .filter((b) => b.textContent !== 'Before')
      .map((b) => {
        const r = b.getBoundingClientRect();
        return [b.getAttribute('aria-label') ?? b.textContent, Math.min(r.width, r.height) >= 24];
      });
    expect(sizes.filter(([, ok]) => !ok)).toEqual([]);
    expect(sizes).toHaveLength(7);
  });

  test('focus moves to the next chip after the focused one is removed', async () => {
    renderUI(<Tags />);
    (page.getByRole('button', { name: 'Vue' }).element() as HTMLElement).focus();
    await userEvent.keyboard('{Delete}');
    await expect.element(page.getByRole('button', { name: 'Vue' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Svelte' })).toHaveFocus();
  });

  test('removing the last chip moves focus to the one before it', async () => {
    renderUI(<Tags />);
    (page.getByRole('button', { name: 'Svelte' }).element() as HTMLElement).focus();
    await userEvent.keyboard('{Backspace}');
    await expect.element(page.getByRole('button', { name: 'Svelte' })).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Vue' })).toHaveFocus();
  });

  test('a chip the app keeps keeps focus', async () => {
    const onRemove = vi.fn();
    renderUI(
      <Chip defaultSelected={false} onRemove={onRemove}>
        React
      </Chip>,
    );
    const chip = page.getByRole('button', { name: 'React' });
    (chip.element() as HTMLElement).focus();
    await userEvent.keyboard('{Delete}');
    expect(onRemove).toHaveBeenCalledOnce();
    await expect.element(chip).toHaveFocus();
  });

  test('removing a static chip from the keyboard moves focus to the next one', async () => {
    function StaticTags() {
      const [tags, setTags] = useState(['TypeScript', 'Rust']);
      return (
        <div>
          {tags.map((tag) => (
            <Chip
              key={tag}
              removeLabel={`Remove ${tag}`}
              onRemove={() => setTags((current) => current.filter((t) => t !== tag))}
            >
              {tag}
            </Chip>
          ))}
        </div>
      );
    }
    renderUI(<StaticTags />, { icons: defaultIcons });
    (page.getByRole('button', { name: 'Remove TypeScript' }).element() as HTMLElement).focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByText('TypeScript')).not.toBeInTheDocument();
    await expect.element(page.getByRole('button', { name: 'Remove Rust' })).toHaveFocus();
  });

  test('the keyboard reaches the remove button of a static chip', async () => {
    const onRemove = vi.fn();
    renderUI(
      <div>
        <button type="button">Before</button>
        <Chip onRemove={onRemove}>TypeScript</Chip>
      </div>,
    );
    await userEvent.click(page.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Remove' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onRemove).toHaveBeenCalledOnce();
  });
});

const frameworks = [
  { value: 'react', label: 'React' },
  { value: 'vue', label: 'Vue' },
  { value: 'svelte', label: 'Svelte' },
];

describe('ChipGroup selection (real browser)', () => {
  test('single (default): a radio group with one tab stop; arrows move, Space selects', async () => {
    const onValueChange = vi.fn();
    renderUI(
      <>
        <button type="button">Before</button>
        {/* Room around the group, so axe's target-size check sees chips, not a flush neighbour (#393). */}
        <div style={{ padding: 16 }}>
          <ChipGroup
            aria-label="Framework"
            defaultValue="react"
            options={frameworks}
            onValueChange={onValueChange}
          />
        </div>
        <button type="button">After</button>
      </>,
    );
    const radio = (name: string) => page.getByRole('radio', { name });
    await expect.element(radio('React')).toBeChecked();
    await userEvent.click(page.getByRole('button', { name: 'Before' }));
    await userEvent.tab();
    await expect.element(radio('React')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(radio('Vue')).toHaveFocus();
    await userEvent.keyboard(' ');
    await expect.element(radio('Vue')).toBeChecked();
    await expect.element(radio('React')).not.toBeChecked();
    expect(onValueChange).toHaveBeenLastCalledWith('vue');
    // One tab stop: Tab leaves the group.
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();

    await userEvent.click(radio('Svelte'));
    await expect.element(radio('Svelte')).toBeChecked();
    await expect.element(radio('Vue')).not.toBeChecked();
    expect(onValueChange).toHaveBeenLastCalledWith('svelte');
    await expectAccessible(page.getByRole('radiogroup', { name: 'Framework' }));
  });

  test('multiple: chips toggle independently and report every selected value', async () => {
    const onValueChange = vi.fn();
    renderUI(
      <ChipGroup
        multiple
        aria-label="Frameworks"
        defaultValue={['react']}
        options={frameworks}
        onValueChange={onValueChange}
      />,
    );
    const chip = (name: string) => page.getByRole('button', { name });
    await expect.element(chip('React')).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(chip('Vue'));
    expect(onValueChange).toHaveBeenLastCalledWith(['react', 'vue']);
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(chip('Svelte')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(onValueChange).toHaveBeenLastCalledWith(['react', 'vue', 'svelte']);
    await userEvent.click(chip('React'));
    expect(onValueChange).toHaveBeenLastCalledWith(['vue', 'svelte']);
    await expect.element(chip('React')).toHaveAttribute('aria-pressed', 'false');
    await expect.element(chip('Vue')).toHaveAttribute('aria-pressed', 'true');
    await expect.element(chip('Svelte')).toHaveAttribute('aria-pressed', 'true');
    // A multi-select group is a toolbar of toggle buttons.
    await expectAccessible(page.getByRole('toolbar', { name: 'Frameworks' }));
  });

  test('controlled: the group shows the value it is given', async () => {
    const onValueChange = vi.fn();
    function Controlled() {
      const [value, setValue] = useState<string | null>('react');
      return (
        <>
          <ChipGroup
            aria-label="Framework"
            value={value}
            options={frameworks}
            onValueChange={onValueChange}
          />
          <button type="button" onClick={() => setValue('svelte')}>
            Pick Svelte
          </button>
        </>
      );
    }
    renderUI(<Controlled />);
    const radio = (name: string) => page.getByRole('radio', { name });
    await userEvent.click(radio('Vue'));
    expect(onValueChange).toHaveBeenLastCalledWith('vue');
    await expect.element(radio('React')).toBeChecked();
    await expect.element(radio('Vue')).not.toBeChecked();
    await userEvent.click(page.getByRole('button', { name: 'Pick Svelte' }));
    await expect.element(radio('Svelte')).toBeChecked();
    await expect.element(radio('React')).not.toBeChecked();
  });

  test('a disabled group selects nothing', async () => {
    const onValueChange = vi.fn();
    renderUI(
      <ChipGroup
        aria-label="Framework"
        disabled
        options={frameworks}
        onValueChange={onValueChange}
      />,
    );
    await expect.element(page.getByRole('radio', { name: 'Vue' })).toBeDisabled();
    await userEvent.click(page.getByRole('radio', { name: 'Vue' }), { force: true });
    expect(onValueChange).not.toHaveBeenCalled();
    await expect.element(page.getByRole('radio', { name: 'Vue' })).not.toBeChecked();
  });
});
