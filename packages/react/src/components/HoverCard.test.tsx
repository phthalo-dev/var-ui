import { useState } from 'react';
import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { IconProvider } from '../icons';
import { Link } from './Link';
import { HoverCard } from './HoverCard';

// API-shape tests. Hover, focus, Escape, hoverable popup and the top layer are covered in
// HoverCard.browser.test.tsx.

function wrap(ui: React.ReactNode) {
  return render(<IconProvider icons={{}}>{ui}</IconProvider>);
}

const fixture = (props: Omit<React.ComponentProps<typeof HoverCard.Root>, 'children'> = {}) => (
  <HoverCard.Root openDelay={0} closeDelay={0} {...props}>
    <HoverCard.Trigger>
      <Link href="#profile">@user</Link>
    </HoverCard.Trigger>
    <HoverCard.Popup>
      <HoverCard.Title>User</HoverCard.Title>
      <HoverCard.Content>Preview</HoverCard.Content>
    </HoverCard.Popup>
  </HoverCard.Root>
);

describe('HoverCard', () => {
  it('supports controlled open', () => {
    function Controlled() {
      const [open] = useState(true);
      return fixture({ open });
    }
    wrap(<Controlled />);
    expect(screen.getByText('Preview')).toBeTruthy();
  });
});
