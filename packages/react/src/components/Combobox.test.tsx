import { describe, expect, it, vi } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { IconProvider } from '../icons';
import { Combobox } from './Combobox';
import { stubNativePopover } from '../test/nativeOverlayStubs';

stubNativePopover();

const OPTIONS = [
  { value: 'a', label: 'Alpha' },
  { value: 'b', label: 'Beta' },
];

describe('Combobox', () => {
  it('renders compound parts as a named combobox', () => {
    render(
      <IconProvider icons={{}}>
        <Combobox.Root aria-label="Search">
          <Combobox.Input placeholder="Search…" clearable />
          <Combobox.Popover>
            <Combobox.ListBox items={OPTIONS}>
              {(item) => <Combobox.Item value={item.value}>{item.label}</Combobox.Item>}
            </Combobox.ListBox>
          </Combobox.Popover>
        </Combobox.Root>
      </IconProvider>,
    );

    expect(screen.getByRole('combobox', { name: 'Search' })).toBeTruthy();
  });

  it('calls validate with { inputValue, value } (no selectedKey)', () => {
    const validate = vi.fn(() => null);
    render(
      <IconProvider icons={{}}>
        <Combobox.Root aria-label="Search" defaultValue="b" validate={validate}>
          <Combobox.Input />
          <Combobox.Popover>
            <Combobox.ListBox items={OPTIONS}>
              {(item) => <Combobox.Item value={item.value}>{item.label}</Combobox.Item>}
            </Combobox.ListBox>
          </Combobox.Popover>
        </Combobox.Root>
      </IconProvider>,
    );
    expect(validate).toHaveBeenCalled();
    const arg = (
      validate.mock.calls[validate.mock.calls.length - 1] as unknown as [Record<string, unknown>]
    )[0];
    expect(Object.keys(arg).sort()).toEqual(['inputValue', 'value']);
    expect(arg.value).toBe('b');
  });
});
