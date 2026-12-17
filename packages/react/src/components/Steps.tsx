import type { ComponentPropsWithRef, JSX, ReactNode } from 'react';
import { Children, cloneElement, isValidElement } from 'react';
import { steps } from '@var-ui/core/components/steps';
import type { StepStatus, StepsOrientation } from '@var-ui/core/components/steps';
import { visuallyHidden } from '@var-ui/core/components/visuallyHidden';
import { mergeProps } from 'typestyles';

export type { StepStatus, StepsOrientation };

export type StepsProps = ComponentPropsWithRef<'ol'> & {
  /**
   * Index of the step the user is on. `Steps.Item` children before it are done, the one at it is
   * current, and the ones after it are upcoming. An item's own `status` wins.
   */
  current?: number;
  /** @default 'vertical' */
  orientation?: StepsOrientation;
};

export type StepsItemProps = ComponentPropsWithRef<'li'> & {
  /**
   * Where this step stands. `current` also sets `aria-current="step"`; `done` adds `doneLabel` for
   * screen readers. Leave it out for a plain numbered step. `Steps` sets it from `current`.
   */
  status?: StepStatus;
  /** Read before a done step's content by screen readers. @default 'Completed' */
  doneLabel?: string;
  children?: ReactNode;
};

function statusAt(index: number, current: number): StepStatus {
  if (index < current) return 'done';
  return index === current ? 'current' : 'upcoming';
}

/**
 * Numbered steps list (`<ol>`). Children are `Steps.Item` (or plain `<li>` elements).
 *
 * ```tsx
 * <Steps current={1} aria-label="Checkout progress">
 *   <Steps.Item>Choose a plan</Steps.Item>
 *   <Steps.Item>Enter billing details</Steps.Item>
 *   <Steps.Item>Confirm purchase</Steps.Item>
 * </Steps>
 * ```
 */
export function Steps({
  current,
  orientation = 'vertical',
  children,
  className,
  ref,
  ...rest
}: StepsProps): JSX.Element {
  let index = -1;
  const items =
    current == null
      ? children
      : Children.map(children, (child) => {
          if (!isValidElement<StepsItemProps>(child) || child.type !== StepsItem) return child;
          index += 1;
          return child.props.status == null
            ? cloneElement(child, { status: statusAt(index, current) })
            : child;
        });

  return (
    <ol {...rest} {...mergeProps(steps({ orientation }).root, className)} ref={ref}>
      {items}
    </ol>
  );
}

/** One step in `Steps`. */
export function StepsItem({
  status,
  doneLabel = 'Completed',
  children,
  ref,
  ...rest
}: StepsItemProps): JSX.Element {
  return (
    <li
      aria-current={status === 'current' ? 'step' : undefined}
      {...rest}
      data-status={status}
      ref={ref}
    >
      {status === 'done' ? <span {...mergeProps(visuallyHidden())}>{`${doneLabel}: `}</span> : null}
      {children}
    </li>
  );
}

Steps.Item = StepsItem;
