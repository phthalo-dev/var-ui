'use client';

import { defaultIcons } from '@var-ui/icons';
import { DesignSystemProvider, IconProvider, type ColorMode } from '@var-ui/react';
import { lazy, Suspense, useEffect, useState, type ComponentType } from 'react';
import { ensureDocsThemeStyles } from '@var-ui/docs/theme-client';
import { readStoredColorMode } from '@/lib/storedColorMode';
import { docsThemePresetMeta } from '@/themes/presetMeta';
import {
  readStoredThemePlaygroundState,
  THEME_PLAYGROUND_STORAGE_KEY,
} from '../theme-playground/themePlaygroundStore';
import { buildPreviewOverrideStyle } from '../theme-playground/themePlaygroundTokens';

const COLOR_MODE_KEY = 'theme-mode';

const loaders = import.meta.glob<{ default: ComponentType }>(
  '../../../../packages/templates/src/react/*.tsx',
);

const pages = new Map<string, ComponentType>();

function templatePage(name: string): ComponentType | undefined {
  const load = Object.entries(loaders).find(([file]) => file.endsWith(`/${name}.tsx`))?.[1];
  if (!load) return undefined;
  let page = pages.get(name);
  if (!page) {
    page = lazy(load);
    pages.set(name, page);
  }
  return page;
}

/**
 * Paints the page with the theme playground's draft theme (from sessionStorage, shared with the
 * playground that embeds this page in an iframe), and repaints when the playground changes it.
 */
function usePlaygroundTheme(enabled: boolean): void {
  useEffect(() => {
    if (!enabled) return;
    const body = document.body;
    let applied: { className?: string; vars: string[] } = { vars: [] };

    const apply = () => {
      const state = readStoredThemePlaygroundState();
      ensureDocsThemeStyles(state.presetId, docsThemePresetMeta);
      const theme =
        docsThemePresetMeta.find((entry) => entry.id === state.presetId) ?? docsThemePresetMeta[0];
      if (applied.className) body.classList.remove(applied.className);
      for (const name of applied.vars) body.style.removeProperty(name);
      const vars = buildPreviewOverrideStyle(state);
      for (const [name, value] of Object.entries(vars)) body.style.setProperty(name, value);
      if (theme?.className) body.classList.add(theme.className);
      applied = { className: theme?.className, vars: Object.keys(vars) };
    };

    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === THEME_PLAYGROUND_STORAGE_KEY) apply();
    };

    apply();
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [enabled]);
}

/** One React page template, full page, for the iframe on its docs page and in the playground. */
export default function TemplatePreview({
  name,
  playground = false,
}: {
  name: string;
  /** Use the theme playground's draft theme. */
  playground?: boolean;
}) {
  const [colorMode, setColorMode] = useState<ColorMode>(
    () => readStoredColorMode(COLOR_MODE_KEY) ?? 'system',
  );
  usePlaygroundTheme(playground);

  // Follow the docs site's color mode when it changes in another tab or in the parent page.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === COLOR_MODE_KEY)
        setColorMode(readStoredColorMode(COLOR_MODE_KEY) ?? 'system');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const Page = templatePage(name);
  if (!Page) return null;

  return (
    // On the document, with no wrapper: the page is the template, and the playground's theme on
    // `<body>` would lose to a wrapper's default theme class.
    <DesignSystemProvider
      applyToDocument
      colorMode={colorMode}
      defaultColorMode="system"
      onColorModeChange={setColorMode}
      storageKey={COLOR_MODE_KEY}
    >
      <IconProvider icons={defaultIcons}>
        <Suspense fallback={null}>
          <Page />
        </Suspense>
      </IconProvider>
    </DesignSystemProvider>
  );
}
