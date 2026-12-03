import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { Code } from './Code';

describe('Code', () => {
  it('renders children inside a code element', () => {
    render(<Code>theme.className</Code>);
    expect(screen.getByText('theme.className').tagName).toBe('CODE');
  });
});
