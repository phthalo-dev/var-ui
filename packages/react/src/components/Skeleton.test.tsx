import { describe, expect, it } from 'vite-plus/test';
import { render } from '@testing-library/react';
import { Skeleton } from './Skeleton';

describe('Skeleton', () => {
  it('renders a decorative placeholder hidden from assistive technology', () => {
    const { container } = render(<Skeleton shape="circle" style={{ width: 40 }} />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });
});
