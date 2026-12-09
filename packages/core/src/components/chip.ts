import { atProperty, type RecipeVariants } from 'typestyles';
import { typestyles } from '../runtime';
import { designTokens as t } from '../tokens';
import { focusRing } from '../internal/focusRing';
import { border } from '../internal/border';
import { forced } from '../internal/forcedColors';
import { atForcedColors } from '../theme/conditions';
import {
  mapTone,
  solidHoverColor,
  subtleBackgroundColor,
  subtleBorderColor,
  surfaceAppearance,
  tone,
  toneChannelAssignments,
} from '../shared/semanticTone';

/** The box the chip's spacing reserves for the remove icon. */
const removeBox = '1.25rem';
/** The remove button's target: the minimum pointer target (WCAG 2.5.8), centred on that box. */
const removeTarget = t.size.target.min.var;
/** How far the target reaches past each side of the box; offsets subtract it. */
const removeTargetOverhang = `calc((${removeTarget} - ${removeBox}) / 2)`;

/**
 * Compact pill-shaped label for filters, tags, and removable tokens.
 *
 * ```ts
 * const c = chip({ tone: 'accent', appearance: 'subtle' });
 * <span className={c.root}><span className={c.label}>React</span></span>
 * ```
 */
export const chip = typestyles.recipe({
  name: 'chip',
  layer: 'components',
  slots: ['root', 'label', 'removeButton', 'wrapper'],
  variants: {
    tone,
    appearance: surfaceAppearance,
  },
  vars: {
    semantic: {
      ...atProperty.color,
      value: t.color.text.secondary.var,
    },
    solidBg: {
      ...atProperty.color,
      value: t.color.background.subtle.var,
    },
    solidFg: {
      ...atProperty.color,
      value: t.color.text.secondary.var,
    },
    borderColor: {
      ...atProperty.color,
      value: t.color.border.default.var,
    },
    backgroundColor: {
      ...atProperty.color,
      value: t.color.background.subtle.var,
    },
    textColor: {
      ...atProperty.color,
      value: t.color.text.secondary.var,
    },
    /** Hover fill of an interactive chip; the solid appearance darkens its own fill instead. */
    hoverBackground: {
      ...atProperty.color,
      value: t.color.background.elevated.var,
    },
    /**
     * A selected chip takes the tone's solid fill. A solid chip already has it, so it marks
     * selection with a label-coloured edge (`selectedBorder`) inside a ring of the fill.
     */
    selectedBorder: {
      ...atProperty.color,
      value: t.color.border.default.var,
    },
    selectedRing: {
      ...atProperty.color,
      value: 'transparent',
    },
    removeHoverBackground: {
      ...atProperty.color,
      value: t.color.background.elevated.var,
    },
  },
  styles: ({ vars }) => {
    return {
      base: {
        root: {
          display: 'inline-flex',
          alignItems: 'center',
          gap: t.space.xxs.var,
          maxWidth: '100%',
          fontSize: t.fontSize.sm.var,
          fontWeight: t.fontWeight.medium.var,
          lineHeight: 1,
          padding: `${t.space.xxs.var} ${t.space.xs.var}`,
          borderRadius: t.radius.full.var,
          ...border(vars.borderColor.var),
          backgroundColor: vars.backgroundColor.var,
          color: vars.textColor.var,
          [vars.selectedBorder.name]: vars.solidBg.var,
          '&[data-interactive]': {
            // At least the minimum pointer target (WCAG 2.5.8).
            minHeight: t.size.target.min.var,
            cursor: 'pointer',
            transition: t.transition.chrome.var,
            '&:hover:not([data-disabled])': {
              backgroundColor: vars.hoverBackground.var,
            },
            '&:focus-visible': {
              ...focusRing,
            },
          },
          '&[data-removable]': {
            // Room for the sibling remove button overlaid on the trailing edge.
            paddingInlineEnd: `calc(${t.space.xs.var} + ${t.space.xxs.var} + ${removeBox})`,
          },
          // Paints the properties, not the appearance vars, so it outranks every appearance.
          '&[data-selected]': {
            borderColor: vars.selectedBorder.var,
            backgroundColor: vars.solidBg.var,
            color: vars.solidFg.var,
            boxShadow: `0 0 0 ${t.borderWidth.default.var} ${vars.selectedRing.var}`,
            '&[data-interactive]:hover:not([data-disabled])': {
              backgroundColor: solidHoverColor(vars.solidBg.var),
            },
            ...atForcedColors(forced.selected),
          },
          '&[data-disabled]': {
            opacity: t.opacity.muted.var,
            cursor: 'not-allowed',
            ...atForcedColors(forced.disabled),
          },
        },
        // Holds a removable toggle chip and its overlaid remove button, which inherits the
        // colour of the label it sits beside.
        wrapper: {
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'center',
          maxWidth: '100%',
          color: vars.textColor.var,
          '&:has(> [data-selected])': {
            color: vars.solidFg.var,
          },
        },
        label: {
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        },
        // The minimum pointer target (WCAG 2.5.8) around the icon. In a static chip it overhangs the chip's
        // block padding, so the chip is as tall as the target.
        removeButton: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          inlineSize: removeTarget,
          blockSize: removeTarget,
          appearance: 'none',
          border: 'none',
          background: 'transparent',
          color: 'inherit',
          cursor: 'pointer',
          borderRadius: t.radius.full.var,
          padding: 0,
          marginBlock: `calc(-1 * ${t.space.xxs.var})`,
          marginInlineEnd: `calc(${t.space.xxs.var} * -0.5 - ${removeTargetOverhang})`,
          '&[data-overlay]': {
            position: 'absolute',
            insetInlineEnd: `calc(${t.space.xs.var} - ${removeTargetOverhang})`,
            insetBlockStart: '50%',
            transform: 'translateY(-50%)',
            marginBlock: 0,
            marginInlineEnd: 0,
            // Tints whatever fill it overlays, selected or not.
            '&:hover': {
              backgroundColor: `color-mix(in srgb, currentColor 18%, transparent)`,
            },
          },
          '&[data-disabled]': {
            cursor: 'not-allowed',
          },
          '&:hover': {
            backgroundColor: vars.removeHoverBackground.var,
          },
          '&:focus-visible': {
            ...focusRing,
          },
        },
      },
      variants: {
        tone: mapTone((key) => ({
          root: toneChannelAssignments(vars, key),
          wrapper: toneChannelAssignments(vars, key),
        })),
        appearance: {
          subtle: {
            root: {
              [vars.borderColor.name]: subtleBorderColor(vars.semantic.var),
              [vars.backgroundColor.name]: subtleBackgroundColor(vars.semantic.var),
              [vars.textColor.name]: vars.semantic.var,
            },
            wrapper: { [vars.textColor.name]: vars.semantic.var },
          },
          solid: {
            root: {
              [vars.borderColor.name]: vars.solidBg.var,
              [vars.backgroundColor.name]: vars.solidBg.var,
              [vars.textColor.name]: vars.solidFg.var,
              [vars.hoverBackground.name]: solidHoverColor(vars.solidBg.var),
              [vars.selectedBorder.name]: vars.solidFg.var,
              [vars.selectedRing.name]: vars.solidBg.var,
            },
            wrapper: { [vars.textColor.name]: vars.solidFg.var },
          },
          outline: {
            root: {
              [vars.borderColor.name]: vars.semantic.var,
              [vars.backgroundColor.name]: 'transparent',
              [vars.textColor.name]: vars.semantic.var,
            },
            wrapper: { [vars.textColor.name]: vars.semantic.var },
          },
        },
      },
    };
  },
});

/** Visual props derived from the schema. */
export type ChipVariantProps = RecipeVariants<typeof chip>;
