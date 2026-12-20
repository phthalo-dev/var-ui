import { atProperty, variant, type RecipeVariants } from 'typestyles';
import { typestyles } from '../runtime';
import { atDarkMode, atForcedColors } from '../theme/conditions';
import { designTokens as t } from '../tokens';
import { focusRing } from '../internal/focusRing';
import { forced } from '../internal/forcedColors';
import { transitionOf } from '../internal/motion';
import { controlSizeMetrics, controlSizeVariants } from '../internal/controlSize';
import { controlSize, type ControlSize } from '../shared/variantAxes';
import { SLIDING_INDICATOR_READY_ATTR } from './indicators/sliding';

const segmentedSegmentPaddingInline: Record<ControlSize, string> = {
  sm: t.space.xs.var,
  md: t.space.sm.var,
  lg: t.space.md.var,
};

/** Gap between the track edge and the indicator / segments. */
const trackPadding = `calc(${t.space.xxs.var} / 2)`;
/** Nested radius: the indicator (and each segment's focus ring) is the track radius minus its inset. */
const segmentRadius = `calc(${t.radius.md.var} - ${trackPadding})`;

/** `default` — text (or icon + text) segments; `icon` — square, icon-only segments. */
const segmentedControlLayout = variant.enum(['default', 'icon'], { default: 'default' });

/** Fills its container's inline size, with equal-width segments (drawers, narrow forms). */
const segmentedControlFullWidth = variant.boolean({ default: false });

/** Track + segment metrics for segmented controls. */
function segmentedControlSize(size: ControlSize) {
  const height = controlSizeMetrics[size].height;
  return {
    root: {
      boxSizing: 'border-box' as const,
      height,
      minHeight: height,
    },
    segment: {
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: t.space.xxs.var,
      height: '100%',
      minHeight: 0,
      paddingInline: segmentedSegmentPaddingInline[size],
      fontSize: controlSizeMetrics[size].fontSize,
      lineHeight: 1,
    },
    segmentMinWidth: `calc(${height} - 2 * ${trackPadding})`,
  };
}

/**
 * Single-choice segmented control: a track with a sliding indicator behind the checked segment.
 *
 * Segments are direct children of `root`. React renders them as radios (`RadioGroup`), Astro as
 * `<label>`s wrapping native radio inputs; `data-selected` marks the checked one and positions
 * the indicator (see `observeSegmentedControlIndicator`).
 */
export const segmentedControl = typestyles.recipe({
  name: 'segmented-control',
  layer: 'components',
  slots: ['root'],
  variants: {
    size: controlSize,
    layout: segmentedControlLayout,
    fullWidth: segmentedControlFullWidth,
  },
  vars: {
    trackBackground: {
      ...atProperty.color,
      value: t.color.background.subtle.var,
    },
    trackBorder: {
      ...atProperty.color,
      value: t.color.border.subtle.var,
    },
    indicatorBackground: {
      ...atProperty.color,
      value: t.color.background.surface.var,
    },
    // Light: a white thumb needs a real hairline (plus `shadow.xs`) to sit above a near-white track.
    indicatorBorder: {
      ...atProperty.color,
      value: t.color.border.default.var,
    },
    /** 1px top edge light on the thumb (dark mode), like a lit key cap. */
    indicatorHighlight: { ...atProperty.color, value: 'transparent' },
    // Unselected segments sit a step below `text.secondary`, so the checked one reads at a glance.
    segmentColor: { ...atProperty.color, value: t.color.text.tertiary.var },
    segmentHoverColor: { ...atProperty.color, value: t.color.text.primary.var },
    segmentSelectedColor: {
      ...atProperty.color,
      value: t.color.text.primary.var,
    },
    indicatorX: { ...atProperty.length, value: '0rem' },
    indicatorWidth: { ...atProperty.length, value: '0rem' },
    indicatorOpacity: { ...atProperty.number, value: '0' },
  },
  styles: ({ vars }) => {
    return {
      base: {
        root: {
          position: 'relative',
          display: 'inline-flex',
          alignItems: 'stretch',
          boxSizing: 'border-box',
          padding: trackPadding,
          gap: 0,
          borderRadius: t.radius.md.var,
          border: 'none',
          backgroundColor: vars.trackBackground.var,
          boxShadow: `inset 0 0 0 0.0625rem ${vars.trackBorder.var}`,
          isolation: 'isolate',
          // Too narrow for every segment at its natural width: the row scrolls sideways rather
          // than squeezing labels into their padding.
          maxWidth: '100%',
          overflowX: 'auto',
          overflowY: 'hidden',
          scrollbarWidth: 'none',
          ...atForcedColors(forced.boundary),
          // Dark mode: the thumb lifts (clearly lighter than the track, with a lit top edge)
          // instead of sinking into it. `elevated` equals the track colour in dark.
          ...atDarkMode({
            [vars.indicatorBackground.name]:
              `color-mix(in oklch, ${t.color.text.primary.var} 13%, ${t.color.background.subtle.var})`,
            [vars.indicatorBorder.name]:
              `color-mix(in oklch, ${t.color.text.primary.var} 9%, transparent)`,
            [vars.indicatorHighlight.name]:
              `color-mix(in oklch, ${t.color.text.primary.var} 10%, transparent)`,
          }),
          '&::after': {
            content: '""',
            position: 'absolute',
            top: trackPadding,
            bottom: trackPadding,
            // Physical `left`, like the `offsetLeft` the indicator script measures `x` from, so the
            // translation starts from the same edge in either writing direction.
            left: 0,
            width: vars.indicatorWidth.var,
            borderRadius: segmentRadius,
            backgroundColor: vars.indicatorBackground.var,
            boxShadow: `inset 0 0.0625rem 0 ${vars.indicatorHighlight.var}, 0 0 0 0.0625rem ${vars.indicatorBorder.var}, ${t.shadow.xs.var}`,
            pointerEvents: 'none',
            opacity: vars.indicatorOpacity.var,
            zIndex: t.zIndex.base.var,
            transform: `translateX(${vars.indicatorX.var})`,
          },
          // Slide only once placed (`observeSegmentedControlIndicator`), never on first paint.
          [`&[${SLIDING_INDICATOR_READY_ATTR}]::after`]: {
            transition: `${transitionOf(['transform', 'width'], 'medium', 'emphasized')}, ${transitionOf('opacity', 'fast')}`,
          },
          '& > *': {
            position: 'relative',
            zIndex: t.zIndex.raised.var,
            // Segments grow to share spare room but never shrink below label + padding.
            flex: '1 0 auto',
            whiteSpace: 'nowrap',
            boxSizing: 'border-box',
            border: 'none',
            borderRadius: segmentRadius,
            backgroundColor: 'transparent',
            color: vars.segmentColor.var,
            fontWeight: t.fontWeight.medium.var,
            boxShadow: 'none',
            cursor: 'pointer',
            userSelect: 'none',
            transition: transitionOf('color', 'fast'),
            '&:hover': {
              backgroundColor: 'transparent',
              borderColor: 'transparent',
              color: vars.segmentHoverColor.var,
            },
            // React Aria marks the radio label; Astro segments are labels around a native radio.
            '&:focus-visible, &[data-focus-visible], &:has(:focus-visible)': {
              ...focusRing,
            },
            '&[data-disabled], &:has(:disabled)': {
              opacity: t.opacity.disabled.var,
              cursor: 'not-allowed',
            },
            '&[data-selected], &[aria-pressed="true"]': {
              color: vars.segmentSelectedColor.var,
              backgroundColor: 'transparent',
              borderColor: 'transparent',
              boxShadow: 'none',
              ...atForcedColors(forced.selected),
              '&:hover': {
                backgroundColor: 'transparent',
                borderColor: 'transparent',
              },
            },
            '& svg': {
              flexShrink: 0,
            },
          },
          // Native radio inside an Astro segment: visually hidden, still focusable and announced.
          '& > * > input[type="radio"]': {
            position: 'absolute',
            inset: 0,
            width: '100%',
            height: '100%',
            margin: 0,
            opacity: 0,
            cursor: 'inherit',
            appearance: 'none',
          },
        },
      },
      variants: {
        size: controlSizeVariants((size) => {
          const metrics = segmentedControlSize(size);
          const segment = { ...metrics.segment, minWidth: metrics.segmentMinWidth };
          return {
            root: {
              ...metrics.root,
              '& > *': segment,
              // Segments usually carry `toggleButton` classes whose size padding would win on
              // order; the attribute lifts the track's metrics above them.
              '& > [class]': segment,
            },
          };
        }),
        layout: {
          default: {},
          icon: {
            root: {
              '& > *, & > [class]': {
                flex: '0 0 auto',
                aspectRatio: '1 / 1',
                paddingInline: 0,
              },
            },
          },
        },
        fullWidth: {
          false: {},
          true: {
            root: {
              display: 'flex',
              width: '100%',
              // Equal shares of the track, whatever each label's length (icon segments too).
              '& > *, & > [class]': {
                flex: '1 1 0',
                minWidth: 0,
                aspectRatio: 'auto',
              },
            },
          },
        },
      },
    };
  },
});

/** Visual props derived from the schema. */
export type SegmentedControlVariantProps = RecipeVariants<typeof segmentedControl>;
