import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { Breadcrumbs } from './Breadcrumbs';

describe('Breadcrumbs', () => {
  it('never renders a duplicate item when before/after windows overlap', () => {
    render(
      <Breadcrumbs
        maxItems={3}
        itemsBeforeCollapse={3}
        itemsAfterCollapse={2}
        items={[
          { id: 'a', label: 'A', href: '/a' },
          { id: 'b', label: 'B', href: '/a/b' },
          { id: 'c', label: 'C', href: '/a/b/c' },
          { id: 'd', label: 'D' },
        ]}
      />,
    );
    // 4 unique items + 1 ellipsis marker = 5 rendered listitems, no duplicates.
    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.getAllByText('C')).toHaveLength(1);
  });
});
