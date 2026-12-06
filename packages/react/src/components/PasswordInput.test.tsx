import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { IconProvider } from '../icons';
import { PasswordInput } from './PasswordInput';

describe('PasswordInput', () => {
  it('applies a custom className to the root element', () => {
    render(
      <IconProvider icons={{}}>
        <PasswordInput label="Password" className="custom" />
      </IconProvider>,
    );
    expect(screen.getByLabelText('Password').closest('.custom')).not.toBeNull();
  });
});
