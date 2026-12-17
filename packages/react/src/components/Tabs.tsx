import type { ComponentPropsWithRef, JSX, ReactNode } from 'react';
import { useLayoutEffect, useRef } from 'react';
import {
  Tab,
  TabList,
  TabPanel,
  Tabs as AriaTabs,
  type TabsProps as RACTabsProps,
} from 'react-aria-components';
import {
  tabs as tabsStyles,
  type TabsAppearance,
  type TabsOrientation,
  type TabsSize,
} from '@var-ui/core/components/tabs';
import { observeTabsIndicator } from '@var-ui/core/components/indicators/tabs';
import { mergeProps } from 'typestyles';
import { keyToValue, toRacProps } from '../internal/racProps';

export type TabDefinition = {
  /** Unique value; matches `Tabs` `value`. */
  value: string;
  label: ReactNode;
  /** Panel content shown while this tab is selected. */
  content: ReactNode;
  /** Prevents selecting this tab. */
  disabled?: boolean;
};

/**
 * Props for the panel `Tabs` (the selection callback is `onValueChange`; a native `onChange` is not
 * supported because react-aria owns the tab selection).
 */
export type TabsProps = Omit<
  ComponentPropsWithRef<'div'>,
  'children' | 'onChange' | 'defaultValue'
> & {
  /** Tab definitions with value, label, and panel content. */
  tabs: TabDefinition[];
  /** Controlled selected tab value. */
  value?: string;
  /** Uncontrolled initial selected tab value. @default the first tab */
  defaultValue?: string;
  /** Fires with the newly selected tab value. */
  onValueChange?: (value: string) => void;
  /** Disables every tab. @default false */
  disabled?: boolean;
  /** `vertical` stacks the tabs in a column beside the panel; arrow up/down move between them. @default 'horizontal' */
  orientation?: TabsOrientation;
  /** `automatic` selects a tab on focus; `manual` requires Enter/Space. @default 'automatic' */
  keyboardActivation?: RACTabsProps['keyboardActivation'];
  /** Underline rail or pill buttons. @default 'underline' */
  appearance?: TabsAppearance;
  /** `sm` is a compact row for side panels and toolbars. @default 'md' */
  size?: TabsSize;
};

export function Tabs({
  tabs,
  value,
  defaultValue,
  onValueChange,
  disabled,
  orientation = 'horizontal',
  appearance = 'underline',
  size = 'md',
  className,
  ref,
  ...props
}: TabsProps): JSX.Element {
  const t = tabsStyles({ appearance, size, orientation });
  const listRef = useRef<HTMLDivElement>(null);
  const disabledKeys = tabs.filter((tab) => tab.disabled).map((tab) => tab.value);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list) return;
    return observeTabsIndicator(list);
  }, [tabs]);

  return (
    <AriaTabs
      {...(props as object)}
      {...toRacProps({ disabled })}
      ref={ref}
      orientation={orientation}
      disabledKeys={disabledKeys.length ? disabledKeys : undefined}
      selectedKey={value}
      defaultSelectedKey={defaultValue}
      onSelectionChange={(key) => onValueChange?.(keyToValue(key))}
      {...mergeProps(t.root, className)}
    >
      <TabList ref={listRef} {...mergeProps(t.list)}>
        {tabs.map((tab) => (
          <Tab key={tab.value} id={tab.value} {...mergeProps(t.tab)}>
            {tab.label}
          </Tab>
        ))}
      </TabList>
      {tabs.map((tab) => (
        <TabPanel key={tab.value} id={tab.value} {...mergeProps(t.panel)}>
          {tab.content}
        </TabPanel>
      ))}
    </AriaTabs>
  );
}
