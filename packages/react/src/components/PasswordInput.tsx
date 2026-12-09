import type { ComponentPropsWithRef, JSX } from 'react';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Input, TextField as AriaTextField } from 'react-aria-components';
import { passwordField } from '@var-ui/core/components/passwordField';
import type { ControlSize } from '@var-ui/core';
import { Icon } from '../icons';
import { RacFieldFrame, racInvalid } from './FieldFrame';
import type { BaseTextFieldProps, RacTextFieldReplacedKeys } from './TextField';
import { mergeProps } from 'typestyles';
import { mergeRacClassName } from '../internal/racClassName';
import { mergeRefs } from '../internal/mergeRefs';
import { useControlSize } from '../internal/controlSizeContext';
import { splitRacFieldProps } from '../internal/racFieldProps';
import { uncontrolledDomRender } from '../internal/uncontrolledDom';

export type PasswordInputProps = Omit<
  ComponentPropsWithRef<'input'>,
  RacTextFieldReplacedKeys | 'type'
> &
  BaseTextFieldProps & {
    /** Control density. Falls back to the surrounding control size, then `md`. */
    size?: ControlSize;
    /**
     * Accessible name of the visibility toggle while the password is hidden.
     * @default 'Show password'
     */
    showPasswordLabel?: string;
    /**
     * Accessible name of the visibility toggle while the password is shown.
     * @default 'Hide password'
     */
    hidePasswordLabel?: string;
  };

/**
 * Password field with show/hide visibility toggle. Mantine `PasswordInput`
 * equivalent built on the `passwordField` recipe. `className`/`style` style
 * the root; `ref` and every other native attribute reach the `<input>`.
 */
export function PasswordInput({
  label,
  description,
  errorMessage,
  size,
  showPasswordLabel = 'Show password',
  hidePasswordLabel = 'Hide password',
  className,
  style,
  ref,
  ...props
}: PasswordInputProps): JSX.Element {
  const contextSize = useControlSize();
  const pf = passwordField({ size: size ?? contextSize ?? 'md' });
  const [visible, setVisible] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const setInput = useMemo(() => mergeRefs(inputRef, ref), [ref]);
  // Changing an input's `type` moves the caret to the start. A toggle pressed while typing
  // carries the selection across the change, so the next keystroke lands where the caret was.
  const selectionToRestore = useRef<[number | null, number | null]>(null);

  useLayoutEffect(() => {
    const input = inputRef.current;
    const selection = selectionToRestore.current;
    if (!input || !selection) return;
    selectionToRestore.current = null;
    // Chromium rebuilds the field's editor, caret at 0, at the first layout after a `type`
    // change. Lay out now, so the restored selection lands on the new editor.
    input.getBoundingClientRect();
    input.setSelectionRange(...selection);
  }, [visible]);

  const toggleVisible = () => {
    const input = inputRef.current;
    if (input && input === document.activeElement) {
      selectionToRestore.current = [input.selectionStart, input.selectionEnd];
    }
    setVisible((v) => !v);
  };
  const [rootProps, inputProps] = splitRacFieldProps(props);
  const isDisabled = rootProps.isDisabled;

  return (
    <AriaTextField
      {...rootProps}
      isInvalid={racInvalid(rootProps.isInvalid, errorMessage)}
      className={mergeRacClassName(pf.root, className)}
      style={style}
    >
      <RacFieldFrame slots={pf} label={label} description={description} errorMessage={errorMessage}>
        <div {...mergeProps(pf.inputWrapper)} data-disabled={isDisabled || undefined}>
          <Input
            {...inputProps}
            ref={setInput}
            {...mergeProps(pf.input)}
            type={visible ? 'text' : 'password'}
            render={
              uncontrolledDomRender('input', props.value !== undefined, props.defaultValue) as never
            }
          />
          <button
            type="button"
            {...mergeProps(pf.visibilityToggle)}
            // A pointer press leaves focus, and the caret, in the field; Tab still reaches the
            // toggle for keyboard users.
            onMouseDown={(event) => event.preventDefault()}
            onClick={toggleVisible}
            disabled={isDisabled}
            aria-label={visible ? hidePasswordLabel : showPasswordLabel}
            aria-pressed={visible}
          >
            <Icon name={visible ? 'eyeOff' : 'eye'} size="sm" />
          </button>
        </div>
      </RacFieldFrame>
    </AriaTextField>
  );
}
