import { atProperty, variant, type RecipeVariants } from 'typestyles';
import { typestyles } from '../runtime';
import { designTokens as t } from '../tokens';
import { border } from '../internal/border';
import { transitionOf } from '../internal/motion';
import { atForcedColors } from '../theme/conditions';
import { forced } from '../internal/forcedColors';
import { focusRing } from '../internal/focusRing';
import { controlSizeVariants, controlSurfaceSize } from '../internal/controlSize';
import { controlSize } from '../shared/variantAxes';
import { solidHoverColor } from '../shared/semanticTone';

/** Single toggle button and segmented-control item styling. */
export const toggleButton = typestyles.recipe({
  name: 'toggle-button',
  layer: 'components',
  variants: {
    size: controlSize,
    segmented: variant.boolean({ default: false }),
  },
  vars: {
    border: {
      ...atProperty.color,
      value: t.color.border.default.var,
    },
    background: {
      ...atProperty.color,
      value: t.color.background.surface.var,
    },
    foreground: {
      ...atProperty.color,
      value: t.color.text.primary.var,
    },
    selectedBackground: {
      ...atProperty.color,
      value: t.color.tone.accent.background.var,
    },
    selectedForeground: {
      ...atProperty.color,
      value: t.color.tone.accent.foregroundOnBackground.var,
    },
  },
  styles: ({ vars }) => {
    return {
      base: {
        appearance: 'none',
        ...border(vars.border.var),
        borderRadius: t.radius.md.var,
        backgroundColor: vars.background.var,
        color: vars.foreground.var,
        fontSize: t.fontSize.md.var,
        fontWeight: t.fontWeight.medium.var,
        boxSizing: 'border-box',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: t.space.xs.var,
        transition: t.transition.controlSurface.var,
        // Through the var, not `backgroundColor`: a direct declaration here would beat the
        // selected hover below and pair a light fill with the light selected foreground.
        '&:hover': {
          [vars.background.name]: t.color.background.subtle.var,
        },
        '&:focus-visible': {
          ...focusRing,
        },
        '&[data-selected]': {
          [vars.background.name]: vars.selectedBackground.var,
          [vars.border.name]: vars.selectedBackground.var,
          [vars.foreground.name]: vars.selectedForeground.var,
          // Darken the selected fill, as a solid Button does, so `selectedForeground` stays
          // readable in both modes.
          '&:hover': {
            [vars.background.name]: solidHoverColor(vars.selectedBackground.var),
            [vars.border.name]: solidHoverColor(vars.selectedBackground.var),
          },
          ...atForcedColors(forced.selected),
        },
      },
      variants: {
        size: controlSizeVariants((size) => controlSurfaceSize(size)),
        segmented: {
          // Segment chrome inside a `segmentedControl` track: the track's indicator is the
          // selected surface, so the segment itself stays transparent. Radius matches the
          // indicator (track radius minus its inset) so the focus ring hugs the same shape.
          true: {
            height: '100%',
            minHeight: 0,
            paddingBlock: 0,
            border: 'none',
            borderRadius: `calc(${t.radius.md.var} - ${t.space.xxs.var} / 2)`,
            backgroundColor: 'transparent',
            [vars.foreground.name]: t.color.text.secondary.var,
            fontWeight: t.fontWeight.medium.var,
            boxShadow: 'none',
            transition: transitionOf('color', 'fast'),
            '&:hover': {
              backgroundColor: 'transparent',
              borderColor: 'transparent',
              [vars.foreground.name]: t.color.text.primary.var,
            },
            '&[data-selected], &[aria-pressed="true"]': {
              [vars.background.name]: 'transparent',
              [vars.border.name]: 'transparent',
              [vars.foreground.name]: t.color.text.primary.var,
              boxShadow: 'none',
              '&:hover': {
                [vars.background.name]: 'transparent',
                [vars.border.name]: 'transparent',
              },
            },
          },
          false: {},
        },
      },
    };
  },
});

/** Visual props derived from the schema. */
export type ToggleButtonVariantProps = RecipeVariants<typeof toggleButton>;
