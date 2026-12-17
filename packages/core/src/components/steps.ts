import { atProperty, variant, type RecipeVariants, type VariantOptions } from 'typestyles';
import { typestyles } from '../runtime';
import { designTokens as t } from '../tokens';
import { atForcedColors } from '../theme/conditions';
import { forced } from '../internal/forcedColors';

/** Where a step stands in a flow: finished, the one the user is on, or still ahead. */
export const stepStatus = ['done', 'current', 'upcoming'] as const;

export type StepStatus = (typeof stepStatus)[number];

const stepsOrientation = variant.enum(['vertical', 'horizontal'], { default: 'vertical' });

export type StepsOrientation = VariantOptions<typeof stepsOrientation>;

/**
 * Numbered steps. Each `<li>` takes its state from `data-status="done | current | upcoming"`;
 * `aria-current="step"` alone also marks the current step. A step with no status keeps the plain
 * numbered look.
 *
 * ```html
 * <ol class="var-ui-steps">
 *   <li data-status="done">Choose a plan</li>
 *   <li data-status="current" aria-current="step">Enter billing details</li>
 *   <li data-status="upcoming">Confirm purchase</li>
 * </ol>
 * ```
 */
export const steps = typestyles.recipe({
  name: 'steps',
  layer: 'utilities',
  slots: ['root'],
  variants: {
    orientation: stepsOrientation,
  },
  vars: {
    stepForeground: {
      ...atProperty.color,
      value: t.color.text.primary.var,
    },
    indicatorBackground: {
      ...atProperty.color,
      value: t.color.tone.accent.background.var,
    },
    indicatorForeground: {
      ...atProperty.color,
      value: t.color.tone.accent.foregroundOnBackground.var,
    },
    indicatorBorder: {
      ...atProperty.color,
      value: t.color.tone.accent.background.var,
    },
    connector: {
      ...atProperty.color,
      value: t.color.border.default.var,
    },
  },
  styles: ({ vars }) => {
    const indicatorSize = t.space.lg.var;
    return {
      base: {
        /** Use with `<ol class={steps.root}><li>…</li></ol>` (see `Steps.astro`). */
        root: {
          listStyle: 'none',
          padding: 0,
          margin: `${t.space.md.var} 0`,
          counterReset: 'docs-step',
          '& > li': {
            position: 'relative',
            listStyle: 'none',
            paddingInlineStart: `calc(${indicatorSize} + ${t.space.sm.var})`,
            marginBottom: t.space.lg.var,
            counterIncrement: 'docs-step',
            fontSize: t.fontSize.md.var,
            color: vars.stepForeground.var,
            lineHeight: 1.6,
            '&:last-child': {
              marginBottom: 0,
            },
            '&::before': {
              content: 'counter(docs-step)',
              position: 'absolute',
              insetInlineStart: 0,
              top: 0,
              boxSizing: 'border-box',
              width: indicatorSize,
              height: indicatorSize,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: t.fontSize.sm.var,
              fontWeight: t.fontWeight.semibold.var,
              color: vars.indicatorForeground.var,
              backgroundColor: vars.indicatorBackground.var,
              borderWidth: t.borderWidth.default.var,
              borderStyle: 'solid',
              borderColor: vars.indicatorBorder.var,
              borderRadius: t.radius.full.var,
              lineHeight: 1,
              ...atForcedColors(forced.selected),
            },
            '&[data-status="done"]': {
              [vars.connector.name]: t.color.tone.accent.background.var,
              '&::before': {
                /* Decorative: the component adds a visually hidden "Completed" for screen readers. */
                content: '"\\2713" / ""',
              },
            },
            '&[data-status="current"], &[aria-current="step"]': {
              fontWeight: t.fontWeight.semibold.var,
              '&::before': {
                outline: `${t.borderWidth.thick.var} solid ${vars.indicatorBackground.var}`,
                outlineOffset: t.borderWidth.thick.var,
                ...atForcedColors({ ...forced.selected, outlineColor: 'Highlight' }),
              },
            },
            '&[data-status="upcoming"]': {
              [vars.stepForeground.name]: t.color.text.secondary.var,
              [vars.indicatorBackground.name]: t.color.background.surface.var,
              [vars.indicatorForeground.name]: t.color.text.secondary.var,
              [vars.indicatorBorder.name]: t.color.border.default.var,
              '&::before': {
                ...atForcedColors({
                  backgroundColor: 'Canvas',
                  color: 'CanvasText',
                  borderColor: 'CanvasText',
                }),
              },
            },
            '& :first-child': {
              marginTop: 0,
            },
            '& :last-child': {
              marginBottom: 0,
            },
          },
        },
      },
      variants: {
        orientation: {
          vertical: {},
          horizontal: {
            root: {
              display: 'flex',
              gap: t.space.sm.var,
              '& > li': {
                flex: '1 1 0',
                minWidth: 0,
                marginBottom: 0,
                paddingInlineStart: 0,
                paddingTop: `calc(${indicatorSize} + ${t.space.sm.var})`,
                /* Connector from this step's indicator to the next one's. */
                '&:not(:last-child)::after': {
                  content: '""',
                  position: 'absolute',
                  top: `calc((${indicatorSize} - ${t.borderWidth.thick.var}) / 2)`,
                  insetInlineStart: `calc(${indicatorSize} + ${t.space.xs.var})`,
                  insetInlineEnd: `calc(${t.space.xs.var} - ${t.space.sm.var})`,
                  height: t.borderWidth.thick.var,
                  backgroundColor: vars.connector.var,
                  ...atForcedColors({ backgroundColor: 'CanvasText' }),
                },
              },
            },
          },
        },
      },
    };
  },
});

export type StepsVariantProps = RecipeVariants<typeof steps>;
