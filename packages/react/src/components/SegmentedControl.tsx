import type { ComponentPropsWithRef, CSSProperties, JSX, ReactNode, Ref } from 'react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  Radio as AriaRadio,
  RadioGroup as AriaRadioGroup,
  ToggleButton as AriaToggleButton,
  type RadioGroupProps as RACRadioGroupProps,
  type ToggleButtonProps as RACToggleButtonProps,
} from 'react-aria-components';
import { segmentedControl } from '@var-ui/core/components/segmentedControl';
import { toggleButton } from '@var-ui/core/components/toggleButton';
import type { ControlSize, IconName } from '@var-ui/core';
import { Icon } from '../icons';
import { observeSegmentedControlIndicator } from '@var-ui/core/components/indicators/segmented-control';
import { mergeProps } from 'typestyles';
import { mergeRefs } from '../internal/mergeRefs';
import { useControlSize } from '../internal/controlSizeContext';
import { toRacProps, type Option } from '../internal/racProps';
import { pickRacDroppedDomProps, racRenderWithExtras } from '../internal/racDomProps';

export type SegmentedControlOption = Omit<Option, 'label'> & {
  label: ReactNode;
  /**
   * Icon before the label: a registry icon name or any node. With `layout="icon"` only the icon
   * shows and a string `label` becomes the segment's accessible name.
   */
  icon?: IconName | Exclude<ReactNode, string>;
  /** Accessible name when `label` is not plain text. Defaults to a string `label` for icon-only segments. */
  'aria-label'?: string;
};

export type SegmentedControlProps = Omit<
  ComponentPropsWithRef<'div'>,
  'children' | 'className' | 'style' | 'onChange' | 'defaultValue' | 'ref'
> & {
  /** Segment definitions, rendered as radios. */
  options: SegmentedControlOption[];
  /** Controlled selected value (`null` = controlled, nothing selected). */
  value?: string | null;
  /** Initially selected value when uncontrolled. Defaults to the first option. */
  defaultValue?: string | null;
  /**
   * Called with the selected value. There is no native `onChange`: the segments are toggle
   * buttons, not form inputs, so use `onValueChange`.
   */
  onValueChange?: (value: string | null) => void;
  /** Disables every segment. */
  disabled?: boolean;
  /** Layout direction of the segments. @default 'horizontal' */
  orientation?: 'horizontal' | 'vertical';
  className?: string;
  style?: CSSProperties;
  /** Control density. Falls back to the surrounding control size, then `md`. */
  size?: ControlSize;
  /** `icon` renders square, icon-only segments (give each option an `aria-label`). @default 'default' */
  layout?: 'default' | 'icon';
  /** Fills the container's width, with equal-width segments. @default false */
  fullWidth?: boolean;
  /**
   * Ref to the `role="radiogroup"` element. A segmented control has no single native control, so
   * this is the nearest real element; each segment is a radio.
   */
  ref?: Ref<HTMLDivElement>;
};

/** Registry names render an `Icon` sized like `IconButton`'s; nodes render as given. */
function renderOptionIcon(
  icon: NonNullable<SegmentedControlOption['icon']>,
  size: ControlSize,
): ReactNode {
  return typeof icon === 'string' ? <Icon name={icon as IconName} size={size} /> : icon;
}

/**
 * Single-select segmented control built on `RadioGroup`.
 *
 * ```tsx
 * <SegmentedControl options={[{ value: 'list', label: 'List' }, { value: 'grid', label: 'Grid' }]} />
 * ```
 */
export function SegmentedControl({
  options,
  className,
  size,
  layout = 'default',
  fullWidth = false,
  value,
  defaultValue,
  onValueChange,
  disabled,
  ref,
  ...props
}: SegmentedControlProps): JSX.Element {
  const contextSize = useControlSize();
  const resolvedSize = size ?? contextSize ?? 'md';
  const s = segmentedControl({ size: resolvedSize, layout, fullWidth });
  const t = toggleButton({ segmented: true });
  const rootRef = useRef<HTMLDivElement>(null);
  const setRoot = useMemo(() => mergeRefs(rootRef, ref), [ref]);
  const isControlled = value !== undefined;
  const resolvedDefaultValue =
    defaultValue !== undefined ? defaultValue : (options[0]?.value ?? null);
  const [uncontrolledValue, setUncontrolledValue] = useState<string | null>(resolvedDefaultValue);
  const activeValue = isControlled ? value : uncontrolledValue;

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return observeSegmentedControlIndicator(root);
  }, [activeValue, options]);

  const selection = toRacProps({
    value: isControlled ? value : undefined,
    defaultValue: isControlled ? undefined : resolvedDefaultValue,
    onValueChange: (next: string | null) => {
      if (!isControlled) setUncontrolledValue(next);
      onValueChange?.(next);
    },
  });

  return (
    <AriaRadioGroup
      orientation="horizontal"
      {...(props as RACRadioGroupProps)}
      {...toRacProps({ disabled })}
      {...selection}
      ref={setRoot}
      {...mergeProps(s.root, className)}
    >
      {options.map((option) => {
        const iconOnly = layout === 'icon' && option.icon != null;
        const name =
          option['aria-label'] ??
          (iconOnly && typeof option.label === 'string' ? option.label : undefined);
        return (
          <AriaRadio
            key={option.value}
            value={option.value}
            aria-label={name}
            isDisabled={option.disabled}
            {...mergeProps(t)}
          >
            {option.icon != null ? renderOptionIcon(option.icon, resolvedSize) : null}
            {iconOnly ? null : option.label}
          </AriaRadio>
        );
      })}
    </AriaRadioGroup>
  );
}

export type ToggleButtonProps = Omit<
  ComponentPropsWithRef<'button'>,
  'children' | 'className' | 'style' | 'onChange' | 'ref'
> & {
  /** Controlled selected state. */
  selected?: boolean;
  /** Initial selected state when uncontrolled. */
  defaultSelected?: boolean;
  /** Called with the new selected state. A button has no native `change` event, so there is no `onChange`. */
  onSelectedChange?: (selected: boolean) => void;
  /** Disables the button. */
  disabled?: boolean;
  children?: ReactNode;
  /** Additional CSS class names merged onto the root element. */
  className?: string;
  style?: CSSProperties;
  size?: ControlSize;
  /** Ref to the underlying `<button>` element. */
  ref?: Ref<HTMLButtonElement>;
};

/** Standalone toggle button for toolbars and filters. */
export function ToggleButton({
  className,
  size = 'md',
  children,
  selected,
  defaultSelected,
  onSelectedChange,
  disabled,
  ref,
  ...props
}: ToggleButtonProps): JSX.Element {
  const t = toggleButton({ size });
  const extras = pickRacDroppedDomProps(props);
  return (
    <AriaToggleButton
      {...(props as RACToggleButtonProps)}
      {...toRacProps({ selected, defaultSelected, onSelectedChange, disabled })}
      {...mergeProps(t, className)}
      render={racRenderWithExtras('button', extras) as never}
      ref={ref}
    >
      {children}
    </AriaToggleButton>
  );
}
