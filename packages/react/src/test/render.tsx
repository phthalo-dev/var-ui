import { render, type RenderResult } from '@testing-library/react';
import { StrictMode, type ReactNode } from 'react';
import type { ColorMode } from '../colorMode';
import { DesignSystemProvider } from '../DesignSystemProvider';
import type { Direction } from '../direction';
import { IconProvider, type IconRegistry } from '../icons/IconProvider';

export type RenderUIOptions = {
  /** Render inside `<StrictMode>`. @default true */
  strict?: boolean;
  direction?: Direction;
  colorMode?: ColorMode;
  icons?: IconRegistry;
};

/**
 * RTL's `render` inside the providers an app has: `DesignSystemProvider` applied to the document
 * (theme class, `dir`, `data-color-mode` on `<html>`) and an `IconProvider`. The providers are
 * RTL's `wrapper`, so `rerender(ui)` keeps them.
 */
export function renderUI(
  ui: ReactNode,
  { strict = true, direction, colorMode, icons = {} }: RenderUIOptions = {},
): RenderResult {
  function Providers({ children }: { children: ReactNode }) {
    const tree = (
      <DesignSystemProvider applyToDocument direction={direction} colorMode={colorMode}>
        <IconProvider icons={icons}>{children}</IconProvider>
      </DesignSystemProvider>
    );
    return strict ? <StrictMode>{tree}</StrictMode> : tree;
  }
  return render(ui, { wrapper: Providers });
}
