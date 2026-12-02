import { mergeThemeOverrides, type CreateTokenValues, type ThemeOverrides } from 'typestyles';
import { registerFontFace } from '../fonts/register-font-face';
import { typestyles } from '../runtime';
import { designTokens } from '../tokens';
import { defaultTokens } from '../tokens/preset';
import type { ThemeTokenTree, ThemeTokensOf } from './token-tree';
import { REDUCED_MOTION_MODE_ID, reducedMotionMode } from './reduced-motion';
import type { DesignTheme, DesignThemeComponentPatch, DesignThemeCreateConfig } from './types';

type DesignThemeComponents<T extends Record<string, unknown>> = Record<
  string,
  DesignThemeComponentPatch<T>
>;

/** Re-exported from `@var-ui/core`: deep-merge theme token trees (objects recurse, leaves replace). */
export { mergeThemeOverrides };

/**
 * Compile a TypeStyles theme surface (`tokens`, `modes`, optional `components`).
 * `tokens` is a partial patch, deep-merged onto the built-in default tokens, so the theme's class
 * carries the whole token tree and can replace the default theme class (`customTheme`) without
 * leaving spacing, sizes or radii undefined (#301). Light/dark values belong on mode-aware token
 * leaves (`{ light, dark }`); a `{ light }` or `{ dark }` patch keeps the default's other mode.
 * Fork child themes with {@link DesignTheme.override} on a parent theme (e.g. `defaultTheme`).
 */
export function createDesignTheme<const T extends Record<string, unknown> = Record<string, never>>(
  config: DesignThemeCreateConfig & {
    tokens?: T;
    components?: DesignThemeComponents<T>;
  },
): DesignTheme<ThemeTokensOf<T>> {
  const { fonts, name, tokens: tokenOverrides, modes, components, replace } = config;

  for (const face of fonts ?? []) {
    registerFontFace(face);
  }

  const surface = typestyles.tokens.createTheme({
    name,
    replace: replace ?? true,
    tokens: mergeThemeOverrides(
      defaultTokens as unknown as ThemeOverrides,
      tokenOverrides as ThemeOverrides | undefined,
    ),
    // Every theme zeroes durations under prefers-reduced-motion unless it supplies its own mode.
    modes: modes?.some((mode) => mode.id === REDUCED_MOTION_MODE_ID)
      ? modes
      : [reducedMotionMode, ...(modes ?? [])],
    components,
  } as Parameters<typeof typestyles.tokens.createTheme>[0]);

  return surface as unknown as DesignTheme<ThemeTokensOf<T>>;
}

/**
 * Drop a runtime design theme surface (tokens + themed recipe overrides).
 * Avoid theme names where one is a prefix of another (e.g. `dark` and `dark-mode`) — TypeStyles
 * invalidation keys are prefix-based; prefer distinct names until upstream uses boundary-safe matching.
 */
export function disposeDesignTheme(name: string): void {
  typestyles.tokens.disposeTheme(name, { removeLiveCss: true });
}
