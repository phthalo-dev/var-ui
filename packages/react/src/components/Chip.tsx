import type {
  ComponentPropsWithRef,
  CSSProperties,
  JSX,
  KeyboardEvent,
  ReactNode,
  Ref,
} from 'react';
import { createContext, useContext, useLayoutEffect, useRef } from 'react';
import {
  Button as AriaButton,
  ToggleButton as AriaToggleButton,
  ToggleButtonGroup as AriaToggleButtonGroup,
  type Key,
  type ToggleButtonGroupProps,
} from 'react-aria-components';
import { chip } from '@var-ui/core/components/chip';
import { chipGroup } from '@var-ui/core/components/chipGroup';
import type { ChipVariantProps } from '@var-ui/core';
import { Icon } from '../icons';
import { selectionProps, toRacProps, type Option } from '../internal/racProps';
import { pickRacDroppedDomProps, racRenderWithExtras } from '../internal/racDomProps';
import { mergeProps } from 'typestyles';
import { useMergedRef } from '../overlays';

export type { SurfaceAppearance as ChipAppearance } from '@var-ui/core';

type ChipGroupContextValue = ChipVariantProps & {
  disabled?: boolean;
};

const ChipGroupContext = createContext<ChipGroupContextValue | null>(null);

export type ChipGroupOption = Omit<Option, 'label'> & {
  label: ReactNode;
  /** Accessible name when `label` is not plain text. */
  'aria-label'?: string;
};

type ChipGroupSelectionProps =
  | {
      /** Single selection (a `radiogroup` of chips). This is the default. */
      multiple?: false;
      /** Controlled selected value (`null` = controlled, nothing selected). */
      value?: string | null;
      /** Initially selected value when uncontrolled. */
      defaultValue?: string | null;
      /** Called with the selected value. */
      onValueChange?: (value: string | null) => void;
    }
  | {
      /** Allow several chips to be selected at once. */
      multiple: true;
      /** Controlled selected values. */
      value?: string[];
      /** Initially selected values when uncontrolled. */
      defaultValue?: string[];
      /** Called with the selected values. */
      onValueChange?: (value: string[]) => void;
    };

export type ChipGroupProps = Omit<
  ComponentPropsWithRef<'div'>,
  'children' | 'className' | 'style' | 'onChange' | 'defaultValue' | 'ref'
> &
  ChipVariantProps &
  ChipGroupSelectionProps & {
    children?: ReactNode;
    /** Renders chips from data instead of compound children. */
    options?: ChipGroupOption[];
    /** Disables every chip. */
    disabled?: boolean;
    className?: string;
    style?: CSSProperties;
    /** Accessible name for the group. */
    'aria-label'?: string;
    /** Ref to the `role="group"` `<div>` element (a group has no single native control). */
    ref?: Ref<HTMLDivElement>;
  };

export type ChipProps = Omit<
  ComponentPropsWithRef<'span'>,
  'children' | 'className' | 'onChange' | 'ref'
> &
  ChipVariantProps & {
    children: ReactNode;
    className?: string;
    /** Selection value when rendered inside `ChipGroup`. */
    value?: string;
    /** Controlled selected state for standalone filter/toggle chips. */
    selected?: boolean;
    /** Initial selected state for standalone toggle chips when uncontrolled. */
    defaultSelected?: boolean;
    /** Called with the new selected state when a standalone toggle chip is toggled. */
    onSelectedChange?: (selected: boolean) => void;
    /** Shows a dismiss control and calls this handler on press. */
    onRemove?: () => void;
    /** Accessible label for the remove button. @default Remove */
    removeLabel?: string;
    /** Disables a toggle chip and its remove control. */
    disabled?: boolean;
    /** Accessible name when children are not plain text. */
    'aria-label'?: string;
    /**
     * Ref to the root element: a `<button>` for toggle chips, otherwise a `<span>`. Native
     * attributes (`data-*`, `title`, handlers, ...) land on that same element. Inside a
     * `ChipGroup`, `id` is the selection key, so it is set from `value`.
     */
    ref?: Ref<HTMLElement>;
  };

function ChipLabel({ children }: { children: ReactNode }): JSX.Element {
  const c = chip();
  return <span {...mergeProps(c.label)}>{children}</span>;
}

/** The control a chip takes focus on: its toggle button, or a static chip's remove button. */
function chipFocusTarget(chip: Element): HTMLElement | null {
  if (chip instanceof HTMLButtonElement) return chip.disabled ? null : chip;
  return chip.querySelector<HTMLElement>('button:not(:disabled):not([tabindex="-1"])');
}

/** The nearest chip after `chip` in its row that can take focus, else the nearest before it. */
function neighbourChipTarget(chip: Element): HTMLElement | null {
  for (const step of ['nextElementSibling', 'previousElementSibling'] as const) {
    for (let el = chip[step]; el; el = el[step]) {
      // `data-var-ui-chip` marks each chip's outermost element.
      const target = el.hasAttribute('data-var-ui-chip') ? chipFocusTarget(el) : null;
      if (target) return target;
    }
  }
  return null;
}

/**
 * Removal that keeps focus in the row: `remove` calls `onRemove`, and when focus was inside the
 * chip and the app then unmounts it, focus moves to the next chip, or the previous one when it
 * was the last (react-aria `TagGroup` behaviour). A chip the app keeps keeps focus.
 * Put `ref` on the chip's outermost element.
 */
function useChipRemoval(onRemove: (() => void) | undefined) {
  const ref = useRef<HTMLElement>(null);
  const focusOnUnmount = useRef<HTMLElement | null>(null);
  useLayoutEffect(
    () => () => {
      const next = focusOnUnmount.current;
      focusOnUnmount.current = null;
      if (next?.isConnected) next.focus();
    },
    [],
  );
  const remove = () => {
    const chip = ref.current;
    if (chip?.contains(document.activeElement)) focusOnUnmount.current = neighbourChipTarget(chip);
    onRemove?.();
  };
  return { ref, remove };
}

function ChipRemoveButton({
  onRemove,
  removeLabel = 'Remove',
  disabled,
  overlay,
}: {
  onRemove: () => void;
  removeLabel?: string;
  disabled?: boolean;
  /**
   * Positioned over the trailing edge of a sibling toggle button, and out of the tab order: the
   * toggle removes the chip with Delete or Backspace. A static chip's remove button is its only
   * control, so it is a tab stop.
   */
  overlay?: boolean;
}): JSX.Element {
  const c = chip();
  return (
    <AriaButton
      {...mergeProps(c.removeButton)}
      aria-label={removeLabel}
      onPress={onRemove}
      isDisabled={disabled}
      data-overlay={overlay || undefined}
      excludeFromTabOrder={overlay}
    >
      <Icon name="close" size="sm" />
    </AriaButton>
  );
}

type ChipToggleProps = Omit<ChipProps, 'value'> & { id?: string };

function ChipToggle({
  tone,
  appearance,
  children,
  className,
  selected,
  defaultSelected,
  onSelectedChange,
  onRemove,
  removeLabel,
  disabled,
  onKeyDown,
  ref,
  ...rest
}: ChipToggleProps): JSX.Element {
  const c = chip({ tone, appearance });
  const removal = useChipRemoval(onRemove);
  const button = (
    <AriaToggleButton
      {...(rest as object)}
      {...toRacProps({ selected, defaultSelected, onSelectedChange, disabled })}
      {...mergeProps(c.root, className)}
      render={racRenderWithExtras('button', pickRacDroppedDomProps(rest)) as never}
      // The root is a <button> for toggles; the public ref type covers the static <span> too.
      ref={ref as Ref<HTMLButtonElement>}
      data-var-ui-chip={onRemove ? undefined : ''}
      data-interactive
      data-removable={onRemove ? true : undefined}
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
        onKeyDown?.(event as KeyboardEvent<HTMLSpanElement>);
        if (onRemove && (event.key === 'Backspace' || event.key === 'Delete')) {
          event.preventDefault();
          removal.remove();
        }
      }}
    >
      <ChipLabel>{children}</ChipLabel>
    </AriaToggleButton>
  );
  if (!onRemove) return button;
  // The remove control is a sibling of the toggle button (a button inside a
  // button is invalid HTML), overlaid on the pill's trailing edge.
  return (
    <span {...mergeProps(c.wrapper)} data-var-ui-chip="" ref={removal.ref}>
      {button}
      <ChipRemoveButton
        onRemove={removal.remove}
        removeLabel={removeLabel}
        disabled={disabled}
        overlay
      />
    </span>
  );
}

/**
 * Pill-shaped label for filters, tags, and selections. Renders a `<button>` when it is a
 * toggle (`selected`/`onSelectedChange` or inside a `ChipGroup` via `value`), otherwise a `<span>`.
 *
 * ```tsx
 * <Chip selected={active} onSelectedChange={setActive}>React</Chip>
 * <Chip onRemove={() => remove('ts')}>TypeScript</Chip>
 * ```
 */
export function Chip({
  tone: toneProp,
  appearance: appearanceProp,
  children,
  className,
  value,
  selected,
  defaultSelected,
  onSelectedChange,
  onRemove,
  removeLabel,
  disabled: disabledProp,
  ref,
  ...rest
}: ChipProps): JSX.Element {
  const group = useContext(ChipGroupContext);
  const tone = toneProp ?? group?.tone ?? 'neutral';
  const appearance = appearanceProp ?? group?.appearance ?? 'subtle';
  const disabled = disabledProp ?? group?.disabled;

  if (value !== undefined && !group) {
    throw new Error('Chip with `value` must be rendered inside a ChipGroup.');
  }

  if (
    value !== undefined ||
    selected !== undefined ||
    defaultSelected !== undefined ||
    onSelectedChange !== undefined
  ) {
    // In a group the selection state lives on the group, keyed by `id`.
    const standalone = value === undefined;
    return (
      <ChipToggle
        {...rest}
        tone={tone}
        appearance={appearance}
        className={className}
        id={standalone ? rest.id : value}
        selected={standalone ? selected : undefined}
        defaultSelected={standalone ? defaultSelected : undefined}
        onSelectedChange={standalone ? onSelectedChange : undefined}
        ref={ref}
        disabled={disabled}
        onRemove={onRemove}
        removeLabel={removeLabel}
      >
        {children}
      </ChipToggle>
    );
  }

  return (
    <StaticChip
      {...rest}
      tone={tone}
      appearance={appearance}
      className={className}
      onRemove={onRemove}
      removeLabel={removeLabel}
      ref={ref}
    >
      {children}
    </StaticChip>
  );
}

function StaticChip({
  tone,
  appearance,
  children,
  className,
  onRemove,
  removeLabel,
  ref,
  ...rest
}: Omit<ChipProps, 'value' | 'selected' | 'defaultSelected' | 'onSelectedChange' | 'disabled'>) {
  const c = chip({ tone, appearance });
  const removal = useChipRemoval(onRemove);
  const setRoot = useMergedRef<HTMLElement>(ref, removal.ref);
  return (
    <span {...rest} {...mergeProps(c.root, className)} data-var-ui-chip="" ref={setRoot}>
      <ChipLabel>{children}</ChipLabel>
      {onRemove ? <ChipRemoveButton onRemove={removal.remove} removeLabel={removeLabel} /> : null}
    </span>
  );
}

/**
 * Groups filter chips with single- (default) or multi-select (`multiple`) semantics.
 *
 * ```tsx
 * <ChipGroup multiple value={values} onValueChange={setValues}>
 *   <Chip value="react">React</Chip>
 *   <Chip value="vue">Vue</Chip>
 * </ChipGroup>
 * ```
 */
export function ChipGroup({
  tone = 'neutral',
  appearance = 'subtle',
  children,
  options,
  className,
  multiple = false,
  value,
  defaultValue,
  onValueChange,
  disabled,
  ref,
  ...props
}: ChipGroupProps): JSX.Element {
  const g = chipGroup();
  const contextValue: ChipGroupContextValue = { tone, appearance, disabled };
  const toArray = (v: string | string[] | null | undefined) =>
    v === undefined ? undefined : v === null ? [] : Array.isArray(v) ? v : [v];
  const selection = selectionProps({
    value: toArray(value),
    defaultValue: toArray(defaultValue),
    onValueChange: onValueChange
      ? (values) =>
          multiple
            ? (onValueChange as (v: string[]) => void)(values)
            : (onValueChange as (v: string | null) => void)(values[0] ?? null)
      : undefined,
  });

  return (
    <AriaToggleButtonGroup
      {...(props as ToggleButtonGroupProps)}
      {...toRacProps({ disabled })}
      {...(selection as object)}
      selectionMode={multiple ? 'multiple' : 'single'}
      {...mergeProps(g.root, className)}
      ref={ref}
    >
      <ChipGroupContext.Provider value={contextValue}>
        {children ??
          options?.map((option) => (
            <Chip
              key={option.value}
              value={option.value}
              disabled={option.disabled}
              aria-label={option['aria-label']}
            >
              {option.label}
            </Chip>
          ))}
      </ChipGroupContext.Provider>
    </AriaToggleButtonGroup>
  );
}

export type { Key as ChipGroupKey };
