import { describe, expect, it, vi } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IconProvider } from '../icons';
import { Chip } from './Chip';

function wrap(ui: React.ReactNode) {
  return render(<IconProvider icons={{}}>{ui}</IconProvider>);
}

describe('Chip', () => {
  it('renders static label text', () => {
    wrap(<Chip tone="accent">Beta</Chip>);
    expect(screen.getByText('Beta')).toBeTruthy();
  });

  it('calls onRemove from a removable chip', async () => {
    const onRemove = vi.fn();
    wrap(<Chip onRemove={onRemove}>TypeScript</Chip>);
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onRemove).toHaveBeenCalled();
  });
});

describe('ChipGroup', () => {
  it('throws when Chip has value outside ChipGroup', () => {
    expect(() => wrap(<Chip value="solo">Solo</Chip>)).toThrow(/ChipGroup/);
  });
});

describe('Chip nesting', () => {
  it('renders the remove control as a sibling of a toggle chip button', async () => {
    const onRemove = vi.fn();
    const { container } = wrap(
      <Chip selected={false} onSelectedChange={() => {}} onRemove={onRemove}>
        React
      </Chip>,
    );
    for (const button of container.querySelectorAll('button')) {
      expect(button.querySelector('button')).toBeNull();
    }
    await userEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
