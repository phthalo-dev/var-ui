import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { IconProvider } from '../icons';
import { Popover } from './Popover';

// jsdom has no popover; behaviour that needs the platform lives in Popover.browser.test.tsx.
describe('Popover (API shape)', () => {
  function ui(popup: React.ReactNode, open = true) {
    return render(
      <IconProvider icons={{}}>
        <Popover.Root defaultOpen={open}>
          <Popover.Trigger>
            <button type="button">Filters</button>
          </Popover.Trigger>
          {popup}
        </Popover.Root>
      </IconProvider>,
    );
  }

  it('has no dialog role without a name', () => {
    ui(<Popover.Popup data-testid="popup">Body</Popover.Popup>);
    expect(screen.getByTestId('popup').getAttribute('role')).toBeNull();
  });
});
