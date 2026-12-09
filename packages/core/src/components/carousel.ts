import { atProperty } from 'typestyles';
import { typestyles } from '../runtime';
import { designTokens as t } from '../tokens';
import { focusRing } from '../internal/focusRing';
import { border } from '../internal/border';

/**
 * Scroll-snap carousel. CSS does the snapping; the React wrapper only adds
 * prev/next buttons that scroll the neighbouring slide to the inline start, in
 * either writing direction. Keyboard users can scroll the
 * viewport natively (the wrapper makes it focusable). Assign
 * `carousel.vars.itemWidth` to change the snap column size.
 *
 * ```tsx
 * const s = carousel();
 * <div className={s.viewport}>{items.map(i => <div className={s.item}>{i}</div>)}</div>
 * ```
 */
const carouselVarDefinitions = {
  itemWidth: { ...atProperty.length, value: t.size.panel.sm.var },
  controlBackground: {
    ...atProperty.color,
    value: t.color.background.surface.var,
  },
  controlBorder: {
    ...atProperty.color,
    value: t.color.border.default.var,
  },
} as const;

export const carousel = typestyles.recipe({
  name: 'carousel',
  layer: 'components',
  slots: ['root', 'viewport', 'item', 'controls', 'control'],
  vars: carouselVarDefinitions,
  styles: ({ vars }) => {
    return {
      base: {
        root: { display: 'grid', gap: t.space.sm.var },
        viewport: {
          display: 'grid',
          gridAutoFlow: 'column',
          gridAutoColumns: vars.itemWidth.var,
          gap: t.space.sm.var,
          overflowX: 'auto',
          overscrollBehaviorX: 'contain',
          scrollSnapType: 'x mandatory',
          scrollPaddingInline: t.space.xxs.var,
          paddingBlock: t.space.xxs.var,
          '&:focus-visible': {
            ...focusRing,
          },
        },
        item: { scrollSnapAlign: 'start', minWidth: 0 },
        controls: { display: 'flex', gap: t.space.xs.var, justifyContent: 'flex-end' },
        control: {
          appearance: 'none',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: t.size.control.md.var,
          height: t.size.control.md.var,
          borderRadius: t.radius.md.var,
          ...border(vars.controlBorder.var),
          backgroundColor: vars.controlBackground.var,
          cursor: 'pointer',
          '&:hover': { backgroundColor: t.color.background.subtle.var },
          '&:focus-visible': {
            ...focusRing,
          },
        },
      },
    };
  },
});
