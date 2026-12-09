import type { ComponentPropsWithRef, JSX, ReactNode } from 'react';
import { Children, createContext, useContext, useId, useMemo, useState } from 'react';
import { button } from '@var-ui/core/components/button';
import { descriptionList as descriptionListStyles } from '@var-ui/core/components/descriptionList';
import { recipeVars, styleVars } from '@var-ui/core/components/styleVars';
import { iconNameList } from '@var-ui/core/icons/iconNames';
import type { IconName, DescriptionListVariantProps } from '@var-ui/core';
import { Icon } from '../icons';
import { mergeProps } from 'typestyles';

const descriptionListVars = recipeVars(descriptionListStyles);

export type DescriptionListItemData = {
  id: string;
  label: string;
  value: ReactNode;
  icon?: IconName | Exclude<ReactNode, string>;
};

export type DescriptionListProps = Omit<ComponentPropsWithRef<'dl'>, 'children' | 'title'> & {
  columns?: NonNullable<DescriptionListVariantProps['columns']> | number;
  labelPosition?: NonNullable<DescriptionListVariantProps['labelPosition']>;
  /** Collapse to this many items, with a Show more toggle after the list. */
  maxItems?: number;
  /** Heading shown above the list; it also names the list. */
  title?: ReactNode;
  items?: DescriptionListItemData[];
  children?: ReactNode;
  /** Label of the expand button when `maxItems` truncates. @default 'Show more' */
  showMoreLabel?: ReactNode;
  /** Label of the collapse button. @default 'Show less' */
  showLessLabel?: ReactNode;
};

export type DescriptionListItemProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
  label: string;
  children?: ReactNode;
  icon?: IconName | Exclude<ReactNode, string>;
};

type DescriptionListStyleSlots = ReturnType<typeof descriptionListStyles>;

type DescriptionListContextValue = {
  styles: DescriptionListStyleSlots;
};

const DescriptionListContext = createContext<DescriptionListContextValue | null>(null);

function isIconName(value: unknown): value is IconName {
  return typeof value === 'string' && (iconNameList as readonly string[]).includes(value);
}

function renderDescriptionListIcon(
  icon: IconName | Exclude<ReactNode, string> | undefined,
): ReactNode {
  if (icon == null || icon === false) return null;
  return isIconName(icon) ? <Icon name={icon} size="sm" /> : icon;
}

function useDescriptionListContext(): DescriptionListContextValue {
  const context = useContext(DescriptionListContext);
  if (context == null) {
    throw new Error('DescriptionList.Item must be used within DescriptionList');
  }
  return context;
}

function DescriptionListItemContent({
  label,
  children,
  icon,
  className,
  ref,
  ...rest
}: DescriptionListItemProps): JSX.Element {
  const { styles: s } = useDescriptionListContext();
  const iconNode = renderDescriptionListIcon(icon);

  return (
    <div {...rest} {...mergeProps(s.item, className)} ref={ref}>
      <dt {...mergeProps(s.term)}>
        {iconNode}
        {iconNode != null ? ' ' : null}
        {label}
      </dt>
      <dd {...mergeProps(s.details)}>{children}</dd>
    </div>
  );
}

/**
 * Semantic key/value display using `<dl>` / `<dt>` / `<dd>`.
 * Supports compound `DescriptionList.Item` children or an `items` array.
 * The `<dl>` holds only the items; `title` and the Show more toggle sit beside it.
 * `className`/`style` style the root; `ref` and every other native attribute reach the `<dl>`.
 *
 * ```tsx
 * <DescriptionList columns="single" maxItems={4} title="Details">
 *   <DescriptionList.Item label="Owner">Ada</DescriptionList.Item>
 * </DescriptionList>
 * ```
 */
export function DescriptionList({
  columns = 'single',
  labelPosition,
  maxItems,
  title,
  items,
  children,
  showMoreLabel = 'Show more',
  showLessLabel = 'Show less',
  className,
  style,
  id,
  ref,
  ...rest
}: DescriptionListProps): JSX.Element {
  const [expanded, setExpanded] = useState(false);
  const titleId = useId();
  const generatedListId = useId();
  const listId = id ?? generatedListId;
  const resolvedLabelPosition = labelPosition ?? (columns === 'single' ? 'start' : 'top');
  const recipeColumns = typeof columns === 'number' ? 'multi' : columns;
  const s = descriptionListStyles({
    columns: recipeColumns,
    labelPosition: resolvedLabelPosition,
  });
  const rootStyle =
    typeof columns === 'number' ? styleVars([[descriptionListVars.columns, columns]]) : undefined;

  const itemNodes =
    items?.map((item) => (
      <DescriptionListItemContent key={item.id} label={item.label} icon={item.icon}>
        {item.value}
      </DescriptionListItemContent>
    )) ?? null;

  const allContent = children ?? itemNodes;
  const contentArray = useMemo(() => Children.toArray(allContent), [allContent]);
  const isCollapsible = maxItems != null && contentArray.length > maxItems;
  const visibleContent =
    expanded || !isCollapsible ? contentArray : contentArray.slice(0, maxItems);

  return (
    <DescriptionListContext.Provider value={{ styles: s }}>
      <div
        {...mergeProps(s.root, className)}
        style={rootStyle ? { ...style, ...rootStyle } : style}
      >
        {title != null ? (
          <div id={titleId} {...mergeProps(s.title)}>
            {title}
          </div>
        ) : null}
        <dl
          id={listId}
          aria-labelledby={title != null ? titleId : undefined}
          {...rest}
          {...mergeProps(s.list)}
          ref={ref}
        >
          {visibleContent}
        </dl>
        {isCollapsible ? (
          <button
            type="button"
            {...mergeProps(
              s.toggle,
              button({ tone: 'accent', appearance: 'ghost', size: 'sm' }).className,
            )}
            aria-expanded={expanded}
            aria-controls={listId}
            onClick={() => setExpanded((value) => !value)}
          >
            {expanded ? showLessLabel : showMoreLabel}
          </button>
        ) : null}
      </div>
    </DescriptionListContext.Provider>
  );
}

/** Key/value row within a `DescriptionList`. */
export function DescriptionListItem({
  label,
  children,
  icon,
  className,
  ref,
  ...rest
}: DescriptionListItemProps): JSX.Element {
  return (
    <DescriptionListItemContent {...rest} label={label} icon={icon} className={className} ref={ref}>
      {children}
    </DescriptionListItemContent>
  );
}

DescriptionList.Item = DescriptionListItem;
