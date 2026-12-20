import { designTokens as t, typestyles } from '@var-ui/core';

const breakpointMdMax = typestyles.breakpoint('md', 'max');

/** Template page: the full-page preview frame, its toolbar, and the source panel. */
export const templatePage = typestyles.recipe({
  name: 'docs-template-page',
  layer: 'components',
  slots: ['root', 'toolbar', 'frame', 'section', 'components'],
  styles: () => ({
    base: {
      root: {
        display: 'flex',
        flexDirection: 'column',
        gap: t.space.lg.var,
        minWidth: 0,
      },
      toolbar: {
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: t.space.sm.var,
      },
      // A desktop-sized viewport for the template, which owns its whole page.
      frame: {
        display: 'block',
        width: '100%',
        height: '40rem',
        border: `${t.borderWidth.thin.var} solid ${t.color.border.default.var}`,
        borderRadius: t.radius.md.var,
        backgroundColor: t.color.background.app.var,
        [breakpointMdMax]: { height: '32rem' },
      },
      section: {
        display: 'flex',
        flexDirection: 'column',
        gap: t.space.sm.var,
        minWidth: 0,
      },
      components: {
        display: 'flex',
        flexWrap: 'wrap',
        columnGap: t.space.md.var,
        rowGap: t.space.xs.var,
        margin: 0,
        padding: 0,
        listStyle: 'none',
      },
    },
  }),
});
