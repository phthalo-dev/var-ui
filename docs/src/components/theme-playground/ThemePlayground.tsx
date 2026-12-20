'use client';

import { defaultIcons } from '@var-ui/icons';
import {
  Button,
  DesignSystemProvider,
  IconProvider,
  SegmentedControl,
  Select,
  type ColorMode,
  combine,
  mergeProps,
} from '@var-ui/react';
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { ensureDocsThemeStyles } from '@var-ui/docs/theme-client';
import { readStoredColorMode } from '@/lib/storedColorMode';
import { docsThemePresetMeta } from '@/themes/presetMeta';
import { HighlightedCodeBlock } from '../HighlightedCodeBlock';
import { BentoShowcase } from '../homepage/BentoShowcase';
import { themePlaygroundStyles } from '@/styles/themePlayground';
import { templatePlaygroundFrame } from '@/styles/templatePage';
import { templates } from '@var-ui/templates/manifest';
import { generateThemeCode } from './generateThemeCode';
import { buildPreviewOverrideStyle } from './themePlaygroundTokens';
import { useThemePlaygroundState } from './useThemePlaygroundState';
import type { ThemePlaygroundViewport } from './themePlaygroundState';

const STORAGE_KEY = 'theme-mode';

const SHOWCASE = 'showcase';

const PREVIEW_OPTIONS = [
  { value: SHOWCASE, label: 'Showcase' },
  ...templates.map((entry) => ({ value: entry.name, label: `${entry.title} template` })),
];

/** `?template=<name>` previews a page template instead of the showcase. */
function readTemplateParam(): string {
  const name = new URLSearchParams(window.location.search).get('template');
  return templates.some((entry) => entry.name === name) ? (name as string) : SHOWCASE;
}

function writeTemplateParam(name: string): void {
  const url = new URL(window.location.href);
  if (name === SHOWCASE) url.searchParams.delete('template');
  else url.searchParams.set('template', name);
  window.history.replaceState(window.history.state, '', url);
}

const VIEWPORT_OPTIONS = [
  { value: 'desktop' as const, label: 'Desktop' },
  { value: 'mobile' as const, label: 'Mobile' },
];

export default function ThemePlayground({
  toolbarStart,
}: {
  /** Leading toolbar content (the shell's Theme controls drawer below `lg`). */
  toolbarStart?: ReactNode;
} = {}) {
  const { state, patchState } = useThemePlaygroundState();
  const [colorMode, setColorMode] = useState<ColorMode>(
    () => readStoredColorMode(STORAGE_KEY) ?? 'system',
  );
  const [preview, setPreview] = useState(SHOWCASE);
  // Read `?template=` after hydration: the server render has no URL query.
  useEffect(() => setPreview(readTemplateParam()), []);
  const s = themePlaygroundStyles();
  const frame = templatePlaygroundFrame();
  const template = templates.find((entry) => entry.name === preview);

  const syncColorModeFromStorage = useCallback(() => {
    const stored = readStoredColorMode(STORAGE_KEY);
    if (stored !== undefined) setColorMode(stored);
  }, []);

  // Showcase theme CSS is extracted to /themes/<id>.css; load the selected one.
  useEffect(() => {
    ensureDocsThemeStyles(state.presetId, docsThemePresetMeta);
  }, [state.presetId]);

  useEffect(() => {
    syncColorModeFromStorage();
    const observer = new MutationObserver(() => syncColorModeFromStorage());
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-color-mode'],
    });
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY) syncColorModeFromStorage();
    };
    window.addEventListener('storage', onStorage);
    return () => {
      observer.disconnect();
      window.removeEventListener('storage', onStorage);
    };
  }, [syncColorModeFromStorage]);

  const previewStyle = useMemo(() => buildPreviewOverrideStyle(state), [state]);
  const codeOutput = useMemo(() => generateThemeCode(state), [state]);

  const handleExport = async () => {
    await navigator.clipboard.writeText(codeOutput.code);
  };

  return (
    <DesignSystemProvider
      colorMode={colorMode}
      defaultColorMode="system"
      onColorModeChange={(next) => {
        setColorMode(next);
        window.localStorage.setItem(STORAGE_KEY, next);
      }}
      storageKey={STORAGE_KEY}
    >
      <IconProvider icons={defaultIcons}>
        <div {...mergeProps(s.root)} data-theme-playground>
          <div {...mergeProps(s.workspace)}>
            <div {...mergeProps(s.preview)}>
              <div {...mergeProps(s.toolbar)}>
                {toolbarStart}
                <Select
                  aria-label="Preview"
                  size="sm"
                  options={PREVIEW_OPTIONS}
                  value={preview}
                  onValueChange={(next) => {
                    if (typeof next !== 'string') return;
                    setPreview(next);
                    writeTemplateParam(next);
                  }}
                />
                <SegmentedControl
                  aria-label="Preview viewport"
                  options={VIEWPORT_OPTIONS}
                  value={state.viewport}
                  onValueChange={(next) => {
                    if (next) patchState({ viewport: next as ThemePlaygroundViewport });
                  }}
                />
                <Button appearance="outline" size="sm" onClick={handleExport}>
                  Export
                </Button>
              </div>
              <div {...mergeProps(s.previewInner)}>
                <div
                  {...combine(
                    (state.viewport === 'mobile' ? s.previewFrameMobile : s.previewFrame).className,
                  )}
                >
                  {template ? (
                    // Templates fill the viewport, so they render in an iframe; it reads the
                    // draft theme from sessionStorage and repaints on its `storage` events.
                    <iframe
                      {...mergeProps(frame.root)}
                      src={`/templates/${template.name}/preview?playground`}
                      title={`${template.title} template preview`}
                    />
                  ) : (
                    <BentoShowcase themeId={state.presetId} previewStyle={previewStyle} />
                  )}
                </div>
              </div>
            </div>
          </div>
          <div {...mergeProps(s.code)}>
            <HighlightedCodeBlock
              code={codeOutput.code}
              language={codeOutput.language}
              filename={codeOutput.filename}
            />
          </div>
        </div>
      </IconProvider>
    </DesignSystemProvider>
  );
}
