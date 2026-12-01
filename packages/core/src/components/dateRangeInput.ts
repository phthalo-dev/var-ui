import { atProperty, type RecipeVariants } from 'typestyles';
import { typestyles } from '../runtime';
import { designTokens as t } from '../tokens';
import { controlSizeVariants } from '../internal/controlSize';
import { controlSize } from '../shared/variantAxes';
import { anchored, popupSurface } from '../shared/anchored';
import {
  calendarGridChrome,
  dateFieldChrome,
  dateFieldSize,
  fieldMinWidth,
} from '../internal/fieldChrome';

/** Calendar trigger square, one control step below the field so it fits inside the group. */
const triggerSize = {
  sm: t.size.control.xs.var,
  md: t.size.control.sm.var,
  lg: t.size.control.md.var,
} as const;

export const dateRangeInput = typestyles.recipe({
  name: 'dateRangeInput',
  layer: 'components',
  slots: [
    'root',
    'label',
    'description',
    'error',
    'group',
    'segment',
    'separator',
    'trigger',
    'popover',
    'calendarHeader',
    'calendarHeading',
    'calendarNavButton',
    'calendarGrid',
    'calendarHeaderCell',
    'calendarCell',
  ],
  variants: { size: controlSize },
  vars: {
    labelColor: {
      ...atProperty.color,
      value: t.color.text.primary.var,
    },
    descriptionColor: {
      ...atProperty.color,
      value: t.color.text.secondary.var,
    },
    errorColor: {
      ...atProperty.color,
      value: t.color.tone.danger.foreground.var,
    },
    groupBackground: {
      ...atProperty.color,
      value: t.color.background.surface.var,
    },
    groupBorder: {
      ...atProperty.color,
      value: t.color.border.default.var,
    },
    segmentColor: {
      ...atProperty.color,
      value: t.color.text.primary.var,
    },
    segmentPlaceholderColor: {
      ...atProperty.color,
      value: t.color.text.secondary.var,
    },
    popoverBackground: {
      ...atProperty.color,
      value: t.color.background.surface.var,
    },
    popoverBorder: {
      ...atProperty.color,
      value: t.color.border.default.var,
    },
    headingColor: {
      ...atProperty.color,
      value: t.color.text.primary.var,
    },
    navButtonColor: {
      ...atProperty.color,
      value: t.color.text.secondary.var,
    },
    navButtonHoverBackground: {
      ...atProperty.color,
      value: t.color.background.subtle.var,
    },
    headerCellColor: {
      ...atProperty.color,
      value: t.color.text.secondary.var,
    },
    cellColor: {
      ...atProperty.color,
      value: t.color.text.primary.var,
    },
    cellHoverBackground: {
      ...atProperty.color,
      value: t.color.background.subtle.var,
    },
    cellSelectedBackground: {
      ...atProperty.color,
      value: t.color.tone.accent.background.var,
    },
    cellSelectedColor: {
      ...atProperty.color,
      value: t.color.background.surface.var,
    },
    cellDisabledColor: {
      ...atProperty.color,
      value: t.color.text.secondary.var,
    },
  },
  styles: ({ vars }) => {
    const fieldChromeSlots = dateFieldChrome({
      label: vars.labelColor.var,
      description: vars.descriptionColor.var,
      error: vars.errorColor.var,
      groupBackground: vars.groupBackground.var,
      groupBorder: vars.groupBorder.var,
      groupFocusBorder: vars.groupBorder.name,
      segmentColor: vars.segmentColor.var,
      segmentPlaceholderColor: vars.segmentPlaceholderColor.var,
    });
    const calendarChromeSlots = calendarGridChrome({
      headingColor: vars.headingColor.var,
      navButtonColor: vars.navButtonColor.var,
      navButtonHoverBackground: vars.navButtonHoverBackground.var,
      headerCellColor: vars.headerCellColor.var,
      cellColor: vars.cellColor.var,
      cellHoverBackground: vars.cellHoverBackground.var,
      cellSelectedBackground: vars.cellSelectedBackground.var,
      cellSelectedColor: vars.cellSelectedColor.var,
      cellDisabledColor: vars.cellDisabledColor.var,
    });
    return {
      base: {
        label: fieldChromeSlots.label,
        description: fieldChromeSlots.description,
        error: fieldChromeSlots.error,
        group: fieldChromeSlots.group,
        segment: fieldChromeSlots.segment,
        root: {
          ...fieldChromeSlots.root,
          minWidth: fieldMinWidth,
        },
        separator: {
          color: vars.descriptionColor.var,
          padding: `0 ${t.space.xxs.var}`,
        },
        trigger: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          borderRadius: t.radius.sm.var,
          color: vars.navButtonColor.var,
          cursor: 'pointer',
          '&[data-hovered]': {
            backgroundColor: vars.navButtonHoverBackground.var,
          },
          '&[data-disabled]': {
            opacity: 0.6,
            cursor: 'not-allowed',
          },
        },
        popover: {
          ...anchored(),
          ...popupSurface({
            background: vars.popoverBackground.var,
            border: vars.popoverBorder.var,
          }),
          padding: t.space.sm.var,
        },
        calendarHeader: calendarChromeSlots.calendarHeader,
        calendarHeading: calendarChromeSlots.calendarHeading,
        calendarNavButton: calendarChromeSlots.calendarNavButton,
        calendarGrid: calendarChromeSlots.calendarGrid,
        calendarHeaderCell: calendarChromeSlots.calendarHeaderCell,
        calendarCell: calendarChromeSlots.calendarCell,
      },
      variants: {
        size: controlSizeVariants((size) => ({
          ...dateFieldSize(size),
          trigger: { width: triggerSize[size], height: triggerSize[size] },
        })),
      },
    };
  },
});

/** Visual props derived from the schema. */
export type DateRangeInputVariantProps = RecipeVariants<typeof dateRangeInput>;
