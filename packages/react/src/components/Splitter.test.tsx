import { fireEvent, render, screen } from '@testing-library/react';
import { createRef, useCallback, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vite-plus/test';
import { Splitter } from './Splitter';

afterEach(() => window.localStorage.clear());

const separators = () => screen.getAllByRole('separator');
const panelEls = (c: HTMLElement) => [
  ...c.querySelectorAll<HTMLElement>('[data-var-ui-splitter-panel]'),
];

describe('Splitter', () => {
  it('renders a separator between each pair of panels with APG attributes', () => {
    const { container } = render(
      <Splitter defaultSizes={[30, 70]}>
        <Splitter.Panel>A</Splitter.Panel>
        <Splitter.Panel>B</Splitter.Panel>
      </Splitter>,
    );
    const [sep] = separators();
    const [a] = panelEls(container);
    expect(separators()).toHaveLength(1);
    expect(sep!.getAttribute('aria-orientation')).toBe('vertical');
    expect(sep!.getAttribute('aria-valuenow')).toBe('30');
    expect(sep!.getAttribute('aria-valuemin')).toBe('0');
    expect(sep!.getAttribute('aria-valuemax')).toBe('100');
    expect(sep!.getAttribute('aria-controls')).toBe(a!.id);
    expect(sep!.getAttribute('aria-label')).toBe('Resize panels');
  });

  it('merges className, forwards rest and ref, keeps onChange native', () => {
    const ref = createRef<HTMLDivElement>();
    const onChange = vi.fn();
    const { container } = render(
      <Splitter ref={ref} className="mine" data-testid="root" onChange={onChange}>
        <Splitter.Panel className="pane">
          <input aria-label="field" />
        </Splitter.Panel>
        <Splitter.Panel>B</Splitter.Panel>
      </Splitter>,
    );
    expect(ref.current).toBe(screen.getByTestId('root'));
    expect(ref.current!).toHaveClass('mine');
    expect(panelEls(container)[0]!).toHaveClass('pane');
    fireEvent.change(screen.getByLabelText('field'), { target: { value: 'x' } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.calls[0]![0].nativeEvent).toBeInstanceOf(Event);
  });

  it('Panel minSize overrides minSizes', () => {
    render(
      <Splitter defaultSizes={[50, 50]} minSizes={[10, 10]}>
        <Splitter.Panel minSize={40}>A</Splitter.Panel>
        <Splitter.Panel>B</Splitter.Panel>
      </Splitter>,
    );
    expect(separators()[0]!.getAttribute('aria-valuemin')).toBe('40');
  });

  it('Enter does nothing without a collapsible panel', () => {
    render(
      <Splitter defaultSizes={[30, 70]}>
        <Splitter.Panel>A</Splitter.Panel>
        <Splitter.Panel>B</Splitter.Panel>
      </Splitter>,
    );
    fireEvent.keyDown(separators()[0]!, { key: 'Enter' });
    expect(separators()[0]!.getAttribute('aria-valuenow')).toBe('30');
  });

  it('Splitter.Handle customises the divider', () => {
    render(
      <Splitter>
        <Splitter.Panel>A</Splitter.Panel>
        <Splitter.Handle aria-label="Resize sidebar" className="grip" />
        <Splitter.Panel>B</Splitter.Panel>
      </Splitter>,
    );
    expect(screen.getByRole('separator', { name: 'Resize sidebar' })).toHaveClass('grip');
  });

  it('handleLabel renames the dividers', () => {
    render(
      <Splitter handleLabel="Redimensionar">
        <Splitter.Panel>A</Splitter.Panel>
        <Splitter.Panel>B</Splitter.Panel>
      </Splitter>,
    );
    expect(screen.getByRole('separator', { name: 'Redimensionar' })).toBeTruthy();
  });

  it('ignores corrupt stored sizes', () => {
    window.localStorage.setItem('var-ui-splitter:bad', '{nope');
    render(
      <Splitter autoSaveId="bad" defaultSizes={[40, 60]}>
        <Splitter.Panel>A</Splitter.Panel>
        <Splitter.Panel>B</Splitter.Panel>
      </Splitter>,
    );
    expect(separators()[0]!.getAttribute('aria-valuenow')).toBe('40');
  });

  it('does not detach its ref when a resize re-renders', () => {
    const calls: Array<HTMLDivElement | null> = [];
    function Demo() {
      const [sizes, setSizes] = useState([50, 50]);
      const setRef = useCallback((node: HTMLDivElement | null) => {
        calls.push(node);
      }, []);
      return (
        <Splitter ref={setRef} sizes={sizes} onSizesChange={setSizes}>
          <Splitter.Panel>A</Splitter.Panel>
          <Splitter.Panel>B</Splitter.Panel>
        </Splitter>
      );
    }
    render(<Demo />);
    fireEvent.keyDown(separators()[0]!, { key: 'ArrowRight' });
    expect(calls.filter((node) => node === null)).toHaveLength(0);
    expect(calls.filter(Boolean)).toHaveLength(1);
  });

  it('falls back to an equal split when defaultSizes does not match the panels', () => {
    render(
      <Splitter defaultSizes={[10, 20, 70]}>
        <Splitter.Panel>A</Splitter.Panel>
        <Splitter.Panel>B</Splitter.Panel>
      </Splitter>,
    );
    expect(separators()[0]!.getAttribute('aria-valuenow')).toBe('50');
  });
});
