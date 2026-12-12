import { useState, type ReactNode } from 'react';
import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IconProvider } from '../icons';
import { MobileNav, MobileNavProvider } from './MobileNav';

// jsdom has no top layer: API-shape tests only. Escape, backdrop, focus, scroll lock and the
// slide animation are covered in MobileNav.browser.test.tsx.

function wrap(ui: ReactNode) {
  return render(<IconProvider icons={{}}>{ui}</IconProvider>);
}

describe('MobileNav', () => {
  it('renders header content and children together', () => {
    wrap(
      <MobileNav open header="Menu">
        <p>Dashboard link</p>
      </MobileNav>,
    );
    expect(screen.getByText('Menu')).toBeTruthy();
    expect(screen.getByText('Dashboard link')).toBeTruthy();
  });

  describe('MobileNav.Toggle', () => {
    it('calls an explicit onClick handler and reflects open via aria-expanded', async () => {
      function Demo() {
        const [isOpen, setIsOpen] = useState(false);
        return (
          <>
            <MobileNav.Toggle open={isOpen} onClick={() => setIsOpen(true)} />
            <MobileNav open={isOpen} onOpenChange={setIsOpen}>
              <p>Drawer content</p>
            </MobileNav>
          </>
        );
      }
      wrap(<Demo />);
      const toggle = screen.getByRole('button', { name: 'Open navigation' });
      expect(toggle.getAttribute('aria-expanded')).toBe('false');
      expect(screen.queryByText('Drawer content')).toBeNull();

      await userEvent.click(toggle);
      expect(screen.getByText('Drawer content')).toBeTruthy();
    });
  });

  it('MobileNavProvider honors defaultOpen', () => {
    wrap(
      <MobileNavProvider defaultOpen>
        <MobileNav>
          <p>Drawer content</p>
        </MobileNav>
      </MobileNavProvider>,
    );
    expect(screen.getByText('Drawer content')).toBeTruthy();
  });
});
