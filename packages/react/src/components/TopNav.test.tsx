import type { ReactNode } from 'react';
import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { IconProvider } from '../icons';
import { TopNav } from './TopNav';

function wrap(ui: ReactNode) {
  return render(
    <IconProvider icons={{}}>
      <>{ui}</>
    </IconProvider>,
  );
}

describe('TopNav', () => {
  it('renders a nav landmark labeled "Top navigation" by default, and a custom label when set', () => {
    const { rerender } = wrap(<TopNav>content</TopNav>);
    expect(screen.getByRole('navigation', { name: 'Top navigation' })).toBeTruthy();

    rerender(
      <IconProvider icons={{}}>
        <>
          <TopNav label="Primary">content</TopNav>
        </>
      </IconProvider>,
    );
    expect(screen.getByRole('navigation', { name: 'Primary' })).toBeTruthy();
  });

  it('renders startContent children via the `children` alias', () => {
    wrap(
      <TopNav>
        <TopNav.Item label="Home" href="/" />
      </TopNav>,
    );
    expect(screen.getByRole('link', { name: 'Home' })).toBeTruthy();
  });

  it('exposes an accessible name from `label` for icon-only items', () => {
    wrap(<TopNav.Item label="Search" iconOnly onClick={() => {}} />);
    expect(screen.getByRole('button', { name: 'Search' })).toBeTruthy();
  });
});
