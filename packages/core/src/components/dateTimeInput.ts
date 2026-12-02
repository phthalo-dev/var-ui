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

export const dateTimeInput = typestyles.recipe({
  name: 'dateTimeInput',
  layer: 'components',
  slots: [
    'root',
    'label',
    'description',
    'error',
    'group',
    'segment',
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
      value: t.color.tone.accent.foregroundOnBackground.var,
    },
    cellDisabledColor: {
      ...atProperty.color,
      value: t.color.text.secondary.var,
    },
  },
  styles: ({ vars }) => {
    const field = dateFieldChrome({
      label: vars.labelColor.var,
      description: vars.descriptionColor.var,
      error: vars.errorColor.var,
      groupBackground: vars.groupBackground.var,
      groupBorder: vars.groupBorder.var,
      groupFocusBorder: vars.groupBorder.name,
      segmentColor: vars.segmentColor.var,
      segmentPlaceholderColor: vars.segmentPlaceholderColor.var,
    });
    const grid = calendarGridChrome({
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
        root: {
          ...field.root,
          minWidth: fieldMinWidth,
        },
        label: field.label,
        description: field.description,
        error: field.error,
        group: field.group,
        segment: field.segment,
        trigger: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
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
          width: t.size.panel.sm.var,
        },
        calendarHeader: grid.calendarHeader,
        calendarHeading: grid.calendarHeading,
        calendarNavButton: grid.calendarNavButton,
        calendarGrid: grid.calendarGrid,
        calendarHeaderCell: grid.calendarHeaderCell,
        calendarCell: grid.calendarCell,
      },
      variants: {
        size: controlSizeVariants(dateFieldSize),
      },
    };
  },
});

/** Visual props derived from the schema. */
export type DateTimeInputVariantProps = RecipeVariants<typeof dateTimeInput>;
