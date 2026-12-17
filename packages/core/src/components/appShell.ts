import { atProperty, variant, type RecipeVariants, type VariantOptions } from 'typestyles';
import { typestyles } from '../runtime';
import { designTokens as t } from '../tokens';
import { focusRing } from '../internal/focusRing';
import { border } from '../internal/border';
import { forced } from '../internal/forcedColors';
import { transitionOf } from '../internal/motion';
import { atForcedColors } from '../theme/conditions';
import { breakpoint } from '../runtime';

/**
 * CSS twin of the `data-mobile` attribute the AppShell scripts set from `matchMedia`. Keyed on
 * `data-mobile-breakpoint`, so the first paint (before hydration) already hides the side nav and
 * aside below the breakpoint instead of flashing a desktop layout on phones.
 */
const mobileBreakpoints = ['sm', 'md', 'lg'] as const;
function belowMobileBreakpoint(styles: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    mobileBreakpoints.map((name) => [
      `[data-mobile-breakpoint="${name}"] &`,
      { [breakpoint(name, 'max')]: styles },
    ]),
  );
}

const appShellHeight = variant.enum(['fill', 'auto', 'stretch'], { default: 'fill' });
const appShellVariant = variant.enum(['wash', 'surface', 'section', 'elevated'], {
  default: 'wash',
});
const appShellContentPadding = variant.enum(['none', 'xxs', 'xs', 'sm', 'md', 'lg', 'xl', 'xxxl'], {
  default: 'none',
});

/**
 * `true` when the `main` slot is the whole shell (React/Astro `AppShell disabled`): `height` then
 * sizes `main` itself, since there is no root around it.
 */
const appShellStandalone = variant.boolean({ default: false });

/** `appShell` `contentPadding` variant — design-token space steps. */
export type AppShellContentPadding = VariantOptions<typeof appShellContentPadding>;

/**
 * Application chrome shell: optional banner, top nav, side nav, main, and
 * aside content in a CSS grid layout. Pair with the React `AppShell`
 * compound, which sets `data-mobile` on the root below the breakpoint and
 * `data-aside` when aside content is provided.
 *
 * Shell dimensions are CSS vars on the recipe (`contentPadding`, `asideWidth`,
 * `sideNavWidth`) — override via variants or theme `components.appShell`.
 *
 * ```tsx
 * const s = appShell({ height: 'fill', variant: 'surface', contentPadding: 'none' });
 * <div className={s.root} data-mobile={isMobile || undefined} data-aside={hasAside ? '' : undefined}>
 *   …
 * </div>
 * ```
 */
export const appShell = typestyles.recipe({
  name: 'app-shell',
  layer: 'components',
  slots: ['root', 'banner', 'frame', 'topNav', 'sideNav', 'main', 'aside', 'skipLink'],
  variants: {
    height: appShellHeight,
    variant: appShellVariant,
    contentPadding: appShellContentPadding,
    standalone: appShellStandalone,
  },
  vars: {
    background: {
      ...atProperty.color,
      value: t.color.background.app.var,
    },
    border: {
      ...atProperty.color,
      value: t.color.border.default.var,
    },
    contentPadding: {
      ...atProperty.length,
      value: '0rem',
    },
    asideWidth: {
      ...atProperty.length,
      value: '12.5rem',
    },
    sideNavWidth: {
      ...atProperty.union(atProperty.length, { syntax: 'auto' }),
      value: 'auto',
    },
  },
  styles: ({ vars }) => {
    const transition = transitionOf('transform', 'fast');
    return {
      base: {
        root: {
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          minWidth: 0,
          backgroundColor: vars.background.var,
        },
        skipLink: {
          position: 'absolute',
          width: '0.0625rem',
          height: '0.0625rem',
          padding: 0,
          margin: '-0.0625rem',
          overflow: 'hidden',
          clip: 'rect(0, 0, 0, 0)',
          whiteSpace: 'nowrap',
          border: 0,
          '&:focus-visible': {
            position: 'fixed',
            top: t.space.xs.var,
            insetInlineStart: t.space.xs.var,
            zIndex: t.zIndex.max.var,
            width: 'auto',
            height: 'auto',
            margin: 0,
            padding: `${t.space.xs.var} ${t.space.sm.var}`,
            overflow: 'visible',
            clip: 'auto',
            whiteSpace: 'normal',
            borderRadius: t.radius.md.var,
            backgroundColor: t.color.background.surface.var,
            color: t.color.text.primary.var,
            boxShadow: t.shadow.md.var,
            ...focusRing,
            textDecoration: 'none',
            fontSize: t.fontSize.sm.var,
            fontWeight: t.fontWeight.medium.var,
          },
        },
        banner: {
          flexShrink: 0,
        },
        frame: {
          display: 'grid',
          flex: '1 1 auto',
          minHeight: 0,
          minWidth: 0,
          overflow: 'hidden',
          gridTemplateAreas: '"top top" "side main"',
          gridTemplateColumns: 'auto 1fr',
          gridTemplateRows: 'auto 1fr',
          '[data-has-side-nav] &': {
            gridTemplateColumns: `${vars.sideNavWidth.var} 1fr`,
          },
          '[data-aside] &': {
            gridTemplateAreas: '"top top top" "side main aside"',
            gridTemplateColumns: `auto 1fr ${vars.asideWidth.var}`,
          },
          '[data-has-side-nav][data-aside] &': {
            gridTemplateColumns: `${vars.sideNavWidth.var} 1fr ${vars.asideWidth.var}`,
          },
          '[data-aside]:not([data-has-side-nav]) &': {
            gridTemplateAreas: '"top top" "main aside"',
            gridTemplateColumns: `1fr ${vars.asideWidth.var}`,
          },
          '[data-side-nav-collapsed] &': {
            gridTemplateAreas: '"top top" "main main"',
            gridTemplateColumns: '1fr',
          },
          '[data-side-nav-collapsed][data-aside] &': {
            gridTemplateAreas: '"top top top" "main aside"',
            gridTemplateColumns: `1fr ${vars.asideWidth.var}`,
          },
          '[data-side-nav-collapsed][data-aside-collapsed] &': {
            gridTemplateAreas: '"top top" "main main"',
            gridTemplateColumns: '1fr',
          },
          '[data-aside-collapsed] &': {
            gridTemplateAreas: '"top top" "side main"',
            gridTemplateColumns: 'auto 1fr',
          },
          '[data-aside-collapsed][data-has-side-nav] &': {
            gridTemplateColumns: `${vars.sideNavWidth.var} 1fr`,
          },
          '[data-layout="alt"] &': {
            gridTemplateAreas: '"side top" "side main"',
            gridTemplateColumns: `${vars.sideNavWidth.var} 1fr`,
            gridTemplateRows: 'auto 1fr',
          },
          '[data-layout="alt"][data-aside] &': {
            gridTemplateAreas: '"side top top" "side main aside"',
            gridTemplateColumns: `${vars.sideNavWidth.var} 1fr ${vars.asideWidth.var}`,
          },
          '[data-layout="alt"][data-side-nav-collapsed] &': {
            gridTemplateAreas: '"top" "main"',
            gridTemplateColumns: '1fr',
          },
          '[data-layout="alt"][data-side-nav-collapsed][data-aside] &': {
            gridTemplateAreas: '"top top" "main aside"',
            gridTemplateColumns: `1fr ${vars.asideWidth.var}`,
          },
          '[data-layout="alt"][data-side-nav-collapsed][data-aside-collapsed] &': {
            gridTemplateAreas: '"top" "main"',
            gridTemplateColumns: '1fr',
          },
          '[data-layout="alt"][data-aside-collapsed] &': {
            gridTemplateAreas: '"side top" "side main"',
            gridTemplateColumns: `${vars.sideNavWidth.var} 1fr`,
          },
          '[data-header-hidden]:not([data-header-offset]) &': {
            gridTemplateRows: '0fr 1fr',
          },
          '[data-mobile] &': {
            gridTemplateAreas: '"top" "main"',
            gridTemplateColumns: '1fr',
            gridTemplateRows: 'auto 1fr',
          },
          ...belowMobileBreakpoint({
            gridTemplateAreas: '"top" "main"',
            gridTemplateColumns: '1fr',
            gridTemplateRows: 'auto 1fr',
          }),
        },
        topNav: {
          gridArea: 'top',
          minWidth: 0,
          zIndex: t.zIndex.sticky.var,
          flexShrink: 0,
          transition,
          '[data-header-hidden][data-header-offset] &': {
            transform: 'translateY(-100%)',
          },
          '[data-header-hidden]:not([data-header-offset]) &': {
            transform: 'none',
            minHeight: 0,
            height: 0,
            overflow: 'hidden',
            visibility: 'hidden',
          },
        },
        sideNav: {
          gridArea: 'side',
          display: 'flex',
          flexDirection: 'column',
          minHeight: 0,
          minWidth: 0,
          overflow: 'hidden',
          height: '100%',
          alignSelf: 'stretch',
          transition,
          '& > *': {
            flex: '1 1 auto',
            minHeight: 0,
            height: '100%',
          },
          '[data-has-side-nav] &': {
            width: vars.sideNavWidth.var,
          },
          '[data-side-nav-collapsed] &': {
            display: 'none',
          },
          '[data-mobile] &': {
            display: 'none',
          },
          ...belowMobileBreakpoint({ display: 'none' }),
        },
        main: {
          gridArea: 'main',
          minHeight: 0,
          minWidth: 0,
          overflow: 'auto',
          // Containing block for absolutely positioned descendants, so they scroll with it.
          position: 'relative',
          padding: vars.contentPadding.var,
        },
        aside: {
          gridArea: 'aside',
          minHeight: 0,
          minWidth: 0,
          overflow: 'auto',
          position: 'sticky',
          top: 0,
          alignSelf: 'start',
          maxHeight: '100%',
          transition,
          '[data-aside] &': {
            width: vars.asideWidth.var,
          },
          '[data-aside-collapsed] &': {
            display: 'none',
          },
          '[data-mobile] &': {
            display: 'none',
          },
          ...belowMobileBreakpoint({ display: 'none' }),
        },
      },
      variants: {
        height: {
          fill: {
            root: {
              minHeight: '100dvh',
              height: '100dvh',
              maxHeight: '100dvh',
              overflow: 'hidden',
            },
          },
          auto: {
            root: {
              minHeight: 'auto',
              height: 'auto',
            },
          },
          stretch: {
            root: {
              height: '100%',
              minHeight: 0,
              maxHeight: '100%',
              overflow: 'hidden',
            },
          },
        },
        variant: {
          wash: {
            root: { [vars.background.name]: t.color.background.app.var },
          },
          surface: {
            root: { [vars.background.name]: t.color.background.surface.var },
          },
          section: {
            root: {
              [vars.background.name]: t.color.background.surface.var,
              ...border(vars.border.var),
              borderRadius: t.radius.lg.var,
              boxShadow: t.shadow.xs.var,
            },
          },
          elevated: {
            root: {
              [vars.background.name]: t.color.background.elevated.var,
              boxShadow: t.shadow.sm.var,
              ...atForcedColors(forced.boundary),
            },
          },
        },
        // Set on `main` too, so a standalone `main` (no root around it) keeps the padding.
        contentPadding: {
          none: {
            root: { [vars.contentPadding.name]: '0rem' },
            main: { [vars.contentPadding.name]: '0rem' },
          },
          xxs: {
            root: { [vars.contentPadding.name]: t.space.xxs.var },
            main: { [vars.contentPadding.name]: t.space.xxs.var },
          },
          xs: {
            root: { [vars.contentPadding.name]: t.space.xs.var },
            main: { [vars.contentPadding.name]: t.space.xs.var },
          },
          sm: {
            root: { [vars.contentPadding.name]: t.space.sm.var },
            main: { [vars.contentPadding.name]: t.space.sm.var },
          },
          md: {
            root: { [vars.contentPadding.name]: t.space.md.var },
            main: { [vars.contentPadding.name]: t.space.md.var },
          },
          lg: {
            root: { [vars.contentPadding.name]: t.space.lg.var },
            main: { [vars.contentPadding.name]: t.space.lg.var },
          },
          xl: {
            root: { [vars.contentPadding.name]: t.space.xl.var },
            main: { [vars.contentPadding.name]: t.space.xl.var },
          },
          xxxl: {
            root: { [vars.contentPadding.name]: t.space.xxxl.var },
            main: { [vars.contentPadding.name]: t.space.xxxl.var },
          },
        },
        standalone: {
          true: {},
          false: {},
        },
      },
      // A standalone `main` takes the root's height: the viewport (`fill`) or its container
      // (`stretch`), scrolling inside like the shell's `main` does.
      compoundVariants: [
        {
          variants: { standalone: true, height: 'fill' },
          style: {
            main: {
              boxSizing: 'border-box',
              minHeight: '100dvh',
              height: '100dvh',
              maxHeight: '100dvh',
            },
          },
        },
        {
          variants: { standalone: true, height: 'stretch' },
          style: {
            main: {
              boxSizing: 'border-box',
              height: '100%',
              maxHeight: '100%',
            },
          },
        },
      ],
    };
  },
});

/** Visual props derived from the schema. */
export type AppShellVariantProps = RecipeVariants<typeof appShell>;
