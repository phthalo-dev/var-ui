import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { Checkbox } from './Checkbox';

describe('Checkbox', () => {
  it('applies a caller className to the root label', () => {
    render(<Checkbox className="custom">Accept terms</Checkbox>);
    const box = screen.getByRole('checkbox', { name: 'Accept terms' });
    expect(box.closest('label')).toHaveClass('custom');
  });

  it('renders an indeterminate state distinct from checked', () => {
    render(<Checkbox indeterminate>Some</Checkbox>);
    const input = screen.getByRole('checkbox', { name: 'Some' }) as HTMLInputElement;
    expect(input.indeterminate).toBe(true);
    expect(input.checked).toBe(false);
  });

  it('keeps the indicator glyph out of the accessible name in every state', () => {
    const { rerender } = render(<Checkbox>Pin to top</Checkbox>);
    expect(screen.getByRole('checkbox', { name: 'Pin to top' })).toBeTruthy();
    rerender(<Checkbox checked>Pin to top</Checkbox>);
    expect(screen.getByRole('checkbox', { name: 'Pin to top' })).toBeTruthy();
    rerender(<Checkbox indeterminate>Pin to top</Checkbox>);
    expect(screen.getByRole('checkbox', { name: 'Pin to top' })).toBeTruthy();
    expect(document.querySelector('span[data-indeterminate]')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });
});
