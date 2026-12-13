import { createRef } from 'react';
import { describe, expect, test } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { Bleed } from './Bleed';

describe('Bleed (#199)', () => {
  // Layout boxes with no accessible identity: the test reaches them through refs.
  const frame = createRef<HTMLDivElement>();
  const column = createRef<HTMLDivElement>();
  const band = createRef<HTMLDivElement>();
  const inner = createRef<HTMLDivElement>();

  function Frame({ align }: { align?: 'content' | 'edge' }) {
    return (
      <div
        ref={frame}
        style={{
          containerType: 'inline-size',
          width: 600,
          paddingInline: 24,
          boxSizing: 'content-box',
        }}
      >
        <div ref={column} style={{ maxWidth: 300, marginInline: 'auto' }}>
          <Bleed gutter="24px" align={align} ref={band}>
            <div ref={inner}>band</div>
          </Bleed>
        </div>
      </div>
    );
  }
  const rect = (ref: React.RefObject<HTMLDivElement | null>) =>
    ref.current!.getBoundingClientRect();

  test('spans the frame edge to edge (padding included); content stays on the column', () => {
    renderUI(<Frame />);
    expect(Math.round(rect(band).left)).toBe(Math.round(rect(frame).left));
    expect(Math.round(rect(band).right)).toBe(Math.round(rect(frame).right));
    expect(Math.round(rect(inner).left)).toBe(Math.round(rect(column).left));
    expect(Math.round(rect(inner).right)).toBe(Math.round(rect(column).right));
  });

  test('align="edge" lets the content bleed too', () => {
    renderUI(<Frame align="edge" />);
    expect(Math.round(rect(inner).left)).toBe(Math.round(rect(frame).left));
  });
});
