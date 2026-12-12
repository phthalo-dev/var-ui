/** VarUI-vocabulary tests for the field-like components (NumberInput, PinInput, ...). */
import { describe, expect, it, vi } from 'vite-plus/test';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IconProvider } from '../icons';
import { Button } from './Button';
import { ColorInput } from './ColorInput';
import { EditableText } from './EditableText';
import { InputGroup, InputGroupInput } from './InputGroup';
import { PasswordInput } from './PasswordInput';
import { SearchInput } from './SearchInput';
import { TextAreaField } from './TextAreaField';

const wrap = (ui: React.ReactElement) => render(<IconProvider icons={{}}>{ui}</IconProvider>);

describe('Button loading', () => {
  it('ignores presses while loading', async () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <Button loading onClick={onClick}>
        Save
      </Button>,
    );
    const button = screen.getByRole('button');
    expect(button.getAttribute('data-pending')).not.toBeNull();
    await userEvent.click(button);
    expect(onClick).not.toHaveBeenCalled();
    rerender(<Button onClick={onClick}>Save</Button>);
    expect(screen.getByRole('button').getAttribute('data-pending')).toBeNull();
    await userEvent.click(screen.getByRole('button'));
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});

describe('PasswordInput and TextAreaField', () => {
  it('PasswordInput: value flags and onValueChange', async () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    const { container } = render(
      <PasswordInput label="Pw" required onValueChange={onValueChange} onChange={onChange} />,
    );
    const input = container.querySelector('input') as HTMLInputElement;
    expect(input.required).toBe(true);
    await userEvent.type(input, 'ab');
    expect(onValueChange).toHaveBeenLastCalledWith('ab');
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('TextAreaField: onValueChange, readOnly, disabled', async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<TextAreaField label="Bio" onValueChange={onValueChange} />);
    await userEvent.type(screen.getByRole('textbox'), 'hi');
    expect(onValueChange).toHaveBeenLastCalledWith('hi');
    rerender(<TextAreaField label="Bio" readOnly disabled />);
    const area = screen.getByRole('textbox') as HTMLTextAreaElement;
    expect(area.readOnly).toBe(true);
    expect(area.disabled).toBe(true);
  });
});

describe('SearchInput', () => {
  it('fires onValueChange with text and the native onChange with the event', async () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    wrap(<SearchInput onValueChange={onValueChange} onChange={onChange} />);
    await userEvent.type(screen.getByRole('searchbox'), 'ab');
    expect(onValueChange).toHaveBeenLastCalledWith('ab');
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange.mock.calls[0][0].target).toBe(screen.getByRole('searchbox'));
  });
});

describe('EditableText', () => {
  it('onValueChange gets the draft; disabled and readOnly block editing', async () => {
    const onValueChange = vi.fn();
    const { rerender } = render(
      <EditableText value="a" onCommit={() => {}} onValueChange={onValueChange} activation="click">
        <span>a</span>
      </EditableText>,
    );
    await userEvent.click(screen.getByText('a'));
    await userEvent.keyboard('b');
    expect(onValueChange).toHaveBeenLastCalledWith('b'); // the existing text is selected when editing starts
    rerender(
      <EditableText value="a" onCommit={() => {}} disabled activation="click">
        <span>a</span>
      </EditableText>,
    );
    expect(screen.queryByRole('textbox')).toBeNull();
    rerender(
      <EditableText value="a" onCommit={() => {}} readOnly activation="click">
        <span>a</span>
      </EditableText>,
    );
    await userEvent.click(screen.getByText('a'));
    expect(screen.queryByRole('textbox')).toBeNull();
  });
});

describe('ColorInput', () => {
  it('onValueChange gets a valid hex; native onChange gets the event; flags reach the input', async () => {
    const onValueChange = vi.fn();
    const onChange = vi.fn();
    const { container } = wrap(
      <ColorInput
        label="Brand"
        defaultValue="#000000"
        onValueChange={onValueChange}
        onChange={onChange}
        required
      />,
    );
    const input = container.querySelector('input') as HTMLInputElement;
    expect(input.required).toBe(true);
    fireEvent.change(input, { target: { value: '#ff0000' } });
    expect(onValueChange).toHaveBeenLastCalledWith('#ff0000');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('disabled disables the input and swatch button', () => {
    const { container } = wrap(<ColorInput label="Brand" disabled />);
    expect((container.querySelector('input') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByRole('button') as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('InputGroup', () => {
  it('disabled maps to aria-disabled', () => {
    render(
      <InputGroup label="Price" disabled>
        <InputGroupInput aria-label="Price" />
      </InputGroup>,
    );
    expect(screen.getByRole('group').getAttribute('aria-disabled')).toBe('true');
  });
});
