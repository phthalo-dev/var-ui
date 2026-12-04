import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IconProvider } from '../icons';
import { Drawer } from './Drawer';

// jsdom has no top layer: these are API-shape tests. Escape, backdrop, focus, scroll lock and
// the slide animation are covered in Drawer.browser.test.tsx.

function wrap(ui: React.ReactNode) {
  return render(<IconProvider icons={{}}>{ui}</IconProvider>);
}

type FixtureProps = Partial<React.ComponentProps<typeof Drawer>>;

const fixture = (props: FixtureProps = {}) => (
  <Drawer {...props}>
    <Drawer.Trigger>
      <button type="button">Open drawer</button>
    </Drawer.Trigger>
    <Drawer.Popup aria-label="Settings">
      <Drawer.Header>
        <Drawer.Title>Settings</Drawer.Title>
        <Drawer.Close />
      </Drawer.Header>
      <Drawer.Body>Drawer body</Drawer.Body>
    </Drawer.Popup>
  </Drawer>
);

describe('Drawer', () => {
  it('placement defaults to end', () => {
    wrap(fixture({ open: true }));
    expect(document.querySelector('dialog')?.getAttribute('data-placement')).toBe('end');
  });

  it('labels a drawer via aria-label on the Root when the popup has none', () => {
    wrap(
      <Drawer open aria-label="Navigation drawer">
        <Drawer.Popup>
          <Drawer.Body>Navigation links</Drawer.Body>
        </Drawer.Popup>
      </Drawer>,
    );
    expect(screen.getByRole('dialog', { name: 'Navigation drawer' })).toBeTruthy();
  });

  it('the default Close button closes an uncontrolled drawer', async () => {
    wrap(fixture({ defaultOpen: true }));
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(document.querySelector('dialog')?.hasAttribute('open')).toBe(false);
  });
});
