import { designTokens as t, typestyles } from '@var-ui/core';

const breakpointMdMax = typestyles.breakpoint('md', 'max');

/**
 * Template pages: the live preview (an iframe, since templates fill the viewport), the actions
 * above it, and the list of components a template uses.
 */
export const templatePage = typestyles.recipe({
  name: 'docs-template-page',
  layer: 'components',
  slots: ['root', 'actions', 'frame', 'components', 'section', 'sectionHeading'],
  styles: () => ({
    base: {
      root: {
        display: 'flex',
        flexDirection: 'column',
        gap: t.space.xl.var,
        minWidth: 0,
      },
      actions: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: t.space.sm.var,
      },
      frame: {
        display: 'block',
        width: '100%',
        height: '42rem',
        borderWidth: t.borderWidth.default.var,
        borderStyle: 'solid',
        borderColor: t.color.border.default.var,
        borderRadius: t.radius.lg.var,
        backgroundColor: t.color.background.app.var,
        [breakpointMdMax]: { height: '32rem' },
      },
      components: {
        display: 'flex',
        flexWrap: 'wrap',
        gap: t.space.xs.var,
        margin: 0,
        padding: 0,
        listStyle: 'none',
      },
      section: {
        display: 'flex',
        flexDirection: 'column',
        gap: t.space.sm.var,
        minWidth: 0,
      },
      sectionHeading: {
        margin: 0,
        fontFamily: t.fontFamily.display.var,
        fontSize: '1.25rem',
        lineHeight: '1.75rem',
        fontWeight: t.fontWeight.semibold.var,
      },
    },
  }),
});

/** The theme playground's template preview: the same iframe, filling the preview pane. */
export const templatePlaygroundFrame = typestyles.recipe({
  name: 'docs-template-playground-frame',
  layer: 'components',
  slots: ['root'],
  styles: () => ({
    base: {
      root: {
        display: 'block',
        width: '100%',
        height: '100%',
        minHeight: '36rem',
        borderWidth: t.borderWidth.default.var,
        borderStyle: 'solid',
        borderColor: t.color.border.default.var,
        borderRadius: t.radius.lg.var,
        backgroundColor: t.color.background.app.var,
      },
    },
  }),
});
