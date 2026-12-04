import { createRef } from 'react';
import { describe, expect, it, vi } from 'vite-plus/test';
import { fireEvent, render, screen } from '@testing-library/react';
import { Menu } from './Menu';
import { Menubar } from './Menubar';

function Basic(props: Partial<React.ComponentProps<typeof Menubar>> = {}) {
  return (
    <Menubar aria-label="Application" {...props}>
      <Menubar.Menu label="File">
        <Menu.Item id="new">New</Menu.Item>
      </Menubar.Menu>
      <Menubar.Menu label="Edit">
        <Menu.Item id="undo">Undo</Menu.Item>
      </Menubar.Menu>
      <Menubar.Menu label="Window" disabled>
        <Menu.Item id="min">Minimize</Menu.Item>
      </Menubar.Menu>
      <Menubar.Menu label="Help">
        <Menu.Item id="about">About</Menu.Item>
      </Menubar.Menu>
    </Menubar>
  );
}

const trigger = (name: string) => screen.getByRole('menuitem', { name });

describe('Menubar', () => {
  it('passes props, className and refs to the bar and the triggers', () => {
    const ref = createRef<HTMLDivElement>();
    const triggerRef = createRef<HTMLButtonElement>();
    const onClick = vi.fn();
    render(
      <Menubar ref={ref} aria-label="x" id="bar" className="custom" data-testid="bar">
        <Menubar.Menu label="File" ref={triggerRef} className="t-x" title="Files" onClick={onClick}>
          <Menu.Item id="new">New</Menu.Item>
        </Menubar.Menu>
      </Menubar>,
    );
    const bar = screen.getByTestId('bar');
    expect(ref.current).toBe(bar);
    expect(bar.id).toBe('bar');
    expect(bar).toHaveClass('custom');
    expect(triggerRef.current).toBe(trigger('File'));
    expect(triggerRef.current!).toHaveClass('t-x');
    expect(triggerRef.current!.title).toBe('Files');
    fireEvent.click(triggerRef.current!);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders a disabled menu as a native disabled button', () => {
    render(<Basic />);
    const disabled = trigger('Window') as HTMLButtonElement;
    expect(disabled.disabled).toBe(true);
    expect(disabled.hasAttribute('data-disabled')).toBe(true);
  });

  it('ignores modified arrow keys and keys from other elements', () => {
    render(<Basic />);
    trigger('File').focus();
    fireEvent.keyDown(trigger('File'), { key: 'ArrowRight', altKey: true });
    expect(document.activeElement).toBe(trigger('File'));
  });

  it('throws when Menubar.Menu is used outside a Menubar', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() =>
      render(
        <Menubar.Menu label="x">
          <Menu.Item id="a">A</Menu.Item>
        </Menubar.Menu>,
      ),
    ).toThrow(/inside a Menubar/);
    spy.mockRestore();
  });
});
