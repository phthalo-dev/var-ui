import type { ThemePlaygroundState } from './themePlaygroundState';
import type { ShowcaseThemeId } from '@/themes/presets';
import { buildExportTokens, formatTokensLiteral, hasTokenOverrides } from './themePlaygroundTokens';

/** Each showcase preset's exported theme (a `defaultTheme.override` in `docs/src/themes/`). */
const PRESET_EXPORTS: Record<
  Exclude<ShowcaseThemeId, 'default'>,
  { preset: string; name: string }
> = {
  forest: { preset: 'forestTheme', name: 'forest' },
  rose: { preset: 'roseTheme', name: 'rose' },
  amber: { preset: 'amberTheme', name: 'amber' },
  'ai-glow': { preset: 'aiGlowTheme', name: 'ai-glow' },
  'new-wave': { preset: 'newWaveTheme', name: 'new-wave' },
  'windows-95': { preset: 'windows95Theme', name: 'windows-95' },
  'classic-system': { preset: 'classicSystemTheme', name: 'classic-system' },
};

function exportThemeName(presetId: ShowcaseThemeId): string {
  if (presetId === 'default') return 'my-theme';
  return PRESET_EXPORTS[presetId].name;
}

function exportConstName(presetId: ShowcaseThemeId): string {
  if (presetId === 'default') return 'myTheme';
  const camel = PRESET_EXPORTS[presetId].preset.replace(/Theme$/, '');
  return `my${camel[0]!.toUpperCase()}${camel.slice(1)}Theme`;
}

export function generateThemeCode(state: ThemePlaygroundState): {
  code: string;
  language: string;
  filename: string;
} {
  const tokens = buildExportTokens(state);
  const overrides = hasTokenOverrides(state);

  if (state.presetId === 'default' && !overrides) {
    return {
      code: `import { defaultThemeClassName } from '@var-ui/core';

// Default theme is registered when you import '@var-ui/core'.
// Apply to your app root:
export const themeClassName = defaultThemeClassName;`,
      language: 'ts',
      filename: 'theme.ts',
    };
  }

  const themeName = exportThemeName(state.presetId);
  const constName = exportConstName(state.presetId);

  if (state.presetId === 'default') {
    const tokensLiteral = formatTokensLiteral(tokens);
    return {
      code: `import { createDesignTheme } from '@var-ui/core';

export const ${constName} = createDesignTheme({
  name: '${themeName}',
  tokens: ${tokensLiteral},
});`,
      language: 'ts',
      filename: 'theme.ts',
    };
  }

  const entry = PRESET_EXPORTS[state.presetId];
  const importPath = `./themes/${entry.name}`;
  if (!tokens) {
    return {
      code: `// Copy docs/src/themes/${entry.name}.ts from the var-ui repo into ./themes/.
export { ${entry.preset} } from '${importPath}';`,
      language: 'ts',
      filename: 'theme.ts',
    };
  }

  // Fork the preset: its tokens and recipe restyles, plus the playground's edits.
  return {
    code: `import { ${entry.preset} } from '${importPath}';

export const ${constName} = ${entry.preset}.override({
  name: 'my-${themeName}',
  tokens: ${formatTokensLiteral(tokens)},
});`,
    language: 'ts',
    filename: 'theme.ts',
  };
}
