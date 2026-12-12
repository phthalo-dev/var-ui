import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { Switch } from './Switch';

describe('Switch', () => {
  it('applies a caller className to the root label', () => {
    render(<Switch className="custom">Notifications</Switch>);
    const sw = screen.getByRole('switch', { name: 'Notifications' });
    expect(sw.closest('label')).toHaveClass('custom');
  });
});
