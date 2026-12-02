import { atProperty, type RecipeVariants } from 'typestyles';
import { typestyles } from '../runtime';
import { designTokens as t } from '../tokens';
import { anchored, popupSurface } from '../shared/anchored';
import { border } from '../internal/border';
import { atForcedColors } from '../theme/conditions';
import { forced } from '../internal/forcedColors';
import { focusRing } from '../internal/focusRing';
import { fieldChrome, fieldMinWidth, invalidControl } from '../internal/fieldChrome';
import {
  compactPaddingInline,
  controlSecondaryFontSize,
  controlSizeMetrics,
  controlSizeVariants,
} from '../internal/controlSize';
import { controlSize } from '../shared/variantAxes';

export const tokenizer = typestyles.recipe({
  name: 'tokenizer',
  layer: 'components',
  slots: [
    'root',
    'label',
    'description',
    'error',
    'group',
    'tokenList',
    'token',
    'tokenLabel',
    'tokenRemoveButton',
    'input',
    'popover',
    'item',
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
    inputForeground: {
      ...atProperty.color,
      value: t.color.text.primary.var,
    },
    popoverBackground: {
      ...atProperty.color,
      value: t.color.background.surface.var,
    },
    popoverBorder: {
      ...atProperty.color,
      value: t.color.border.default.var,
    },
    itemFocusedBackground: {
      ...atProperty.color,
      value: t.color.background.subtle.var,
    },
    tokenBackground: {
      ...atProperty.color,
      value: t.color.background.subtle.var,
    },
    tokenForeground: {
      ...atProperty.color,
      value: t.color.text.primary.var,
    },
    tokenRemoveHoverBackground: {
      ...atProperty.color,
      value: t.color.background.elevated.var,
    },
  },
  styles: ({ vars }) => {
    const chrome = fieldChrome({
      label: vars.labelColor.var,
      description: vars.descriptionColor.var,
      error: vars.errorColor.var,
    });
    return {
      base: {
        root: {
          ...chrome.root,
          minWidth: fieldMinWidth,
        },
        label: chrome.label,
        description: chrome.description,
        error: chrome.error,
        group: {
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          gap: t.space.xxs.var,
          ...border(vars.groupBorder.var),
          boxSizing: 'border-box',
          borderRadius: t.radius.md.var,
          paddingBlock: t.space.xxs.var,
          backgroundColor: vars.groupBackground.var,
          '&[data-focus-within]': {
            ...focusRing,
            [vars.groupBorder.name]: t.color.border.focus.var,
          },
          '&[data-disabled]': {
            opacity: t.opacity.muted.var,
            cursor: 'not-allowed',
          },
          ...invalidControl(vars.groupBorder),
        },
        tokenList: {
          display: 'contents',
        },
        token: {
          display: 'inline-flex',
          alignItems: 'center',
          gap: t.space.xxs.var,
          paddingInline: t.space.xs.var,
          borderRadius: t.radius.full.var,
          backgroundColor: vars.tokenBackground.var,
          color: vars.tokenForeground.var,
          ...atForcedColors(forced.boundary),
        },
        tokenLabel: {},
        tokenRemoveButton: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: 'pointer',
          borderRadius: '50%',
          color: 'inherit',
          '&[data-hovered]': {
            backgroundColor: vars.tokenRemoveHoverBackground.var,
          },
        },
        input: {
          border: 'none',
          background: 'transparent',
          outline: 'none',
          flex: 1,
          minWidth: '4rem',
          color: vars.inputForeground.var,
        },
        popover: {
          ...anchored({ matchWidth: 'min' }),
          ...popupSurface({
            background: vars.popoverBackground.var,
            border: vars.popoverBorder.var,
          }),
          padding: t.space.xxs.var,
        },
        item: {
          fontSize: t.fontSize.md.var,
          padding: `${t.space.xs.var} ${t.space.sm.var}`,
          borderRadius: t.radius.sm.var,
          cursor: 'pointer',
          '&[data-focused]': {
            backgroundColor: vars.itemFocusedBackground.var,
            ...atForcedColors(forced.selected),
          },
        },
      },
      variants: {
        // The group wraps, so the control height is a minimum; tokens step one font size down.
        size: controlSizeVariants((size) => ({
          group: {
            minHeight: controlSizeMetrics[size].height,
            paddingInline: compactPaddingInline[size],
          },
          token: {
            fontSize: controlSecondaryFontSize[size],
            paddingBlock: size === 'sm' ? 0 : t.space.xxs.var,
          },
          input: { fontSize: controlSizeMetrics[size].fontSize },
        })),
      },
    };
  },
});

/** Visual props derived from the schema. */
export type TokenizerVariantProps = RecipeVariants<typeof tokenizer>;
