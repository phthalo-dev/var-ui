import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { NumberInput } from './NumberInput';

describe('NumberInput', () => {
  it('renders the label and description', () => {
    render(<NumberInput label="Quantity" description="In units" />);
    expect(screen.getByText('Quantity')).toBeTruthy();
    expect(screen.getByText('In units')).toBeTruthy();
  });
});
