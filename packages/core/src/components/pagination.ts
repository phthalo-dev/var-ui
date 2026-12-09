import { typestyles } from '../runtime';
import { designTokens as t } from '../tokens';
import { focusRing } from '../internal/focusRing';
import { forced } from '../internal/forcedColors';
import { atForcedColors } from '../theme/conditions';
import { controlSize } from '../shared/variantAxes';
import { atProperty, type RecipeVariants } from 'typestyles';

/**
 * Pagination chrome. Page-number and prev/next buttons reuse the existing
 * `button`/`IconButton` recipes — this recipe only covers the chrome those
 * don't already provide (ellipsis text, count/compact text, dot indicators,
 * page-size grouping).
 *
 * ```ts
 * const p = pagination({ size: 'sm' });
 * <nav className={p.root}>…</nav>
 * ```
 */
export const pagination = typestyles.recipe({
  name: 'pagination',
  layer: 'components',
  slots: [
    'root',
    'controls',
    'ellipsis',
    'infoText',
    'dotsContainer',
    'dot',
    'dotActive',
    'pageSizeGroup',
  ],
  variants: { size: controlSize },
  vars: {
    textColor: { ...atProperty.color, value: t.color.text.secondary.var },
    dotColor: { ...atProperty.color, value: t.color.border.default.var },
    dotSize: { ...atProperty.length, value: t.space.xs.var },
  },
  styles: ({ vars }) => {
    return {
      base: {
        root: {
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: t.space.md.var,
          flexWrap: 'wrap',
        },
        controls: {
          display: 'flex',
          alignItems: 'center',
          gap: t.space.xxs.var,
        },
        ellipsis: {
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          minWidth: t.size.control.md.var,
          height: t.size.control.md.var,
          color: vars.textColor.var,
          fontSize: t.fontSize.sm.var,
          userSelect: 'none',
        },
        infoText: {
          display: 'flex',
          alignItems: 'center',
          whiteSpace: 'nowrap',
          fontSize: t.fontSize.sm.var,
          color: vars.textColor.var,
        },
        // Adjacent minimum targets: no gap, so each dot's button is the whole spacing (WCAG 2.5.8).
        dotsContainer: {
          display: 'flex',
          alignItems: 'center',
        },
        // The button is the minimum pointer target (WCAG 2.5.8); the dot it paints stays `dotSize`.
        dot: {
          display: 'grid',
          placeItems: 'center',
          width: t.size.target.min.var,
          height: t.size.target.min.var,
          borderWidth: 0,
          padding: 0,
          borderRadius: '50%',
          backgroundColor: 'transparent',
          cursor: 'pointer',
          '&::before': {
            content: '""',
            width: vars.dotSize.var,
            height: vars.dotSize.var,
            borderRadius: '50%',
            backgroundColor: vars.dotColor.var,
            transition: t.transition.surfaceFast.var,
            ...atForcedColors(forced.track),
          },
          '&:focus-visible': {
            ...focusRing,
          },
          '&:disabled': {
            cursor: 'not-allowed',
            opacity: t.opacity.disabled.var,
          },
        },
        dotActive: {
          [vars.dotColor.name]: t.color.tone.accent.background.var,
          '&::before': atForcedColors(forced.fill),
        },
        pageSizeGroup: {
          display: 'flex',
          alignItems: 'center',
          gap: t.space.xs.var,
          fontSize: t.fontSize.sm.var,
          color: vars.textColor.var,
        },
      },
      variants: {
        size: {
          sm: {
            ellipsis: { minWidth: '1.5rem', height: '1.5rem', fontSize: t.fontSize.xs.var },
            dot: { [vars.dotSize.name]: t.space.xxs.var },
          },
          md: {},
          lg: {
            ellipsis: { minWidth: '2.5rem', height: '2.5rem', fontSize: t.fontSize.md.var },
            dot: { [vars.dotSize.name]: t.space.xs.var },
          },
        },
      },
    };
  },
});

/** Visual props derived from the schema. */
export type PaginationVariantProps = RecipeVariants<typeof pagination>;
