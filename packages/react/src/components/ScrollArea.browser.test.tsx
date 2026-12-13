import { createRef } from 'react';
import { describe, expect, test } from 'vite-plus/test';
import { colorDistance, pixels } from '../test/pixels';
import { renderUI } from '../test/render';
import { ScrollArea } from './ScrollArea';

const RED = [255, 0, 0, 255];

// The area and its scrolling viewport have no accessible identity; reach them through the public
// `ref` and `viewportRef` props.
const areaRef = createRef<HTMLDivElement>();
const viewportRef = createRef<HTMLDivElement>();
const area = () => areaRef.current!;
const scroller = () => viewportRef.current!;

/**
 * Which edges of the area paint a fade over the red content: an edge whose outermost pixels are
 * not the content's red is covered by a fade (the fade starts at the surface colour).
 */
async function fadedEdges(): Promise<string[]> {
  const shot = await pixels(area());
  const { width: w, height: h } = shot;
  const edges = {
    top: shot.at(w / 2, 1),
    bottom: shot.at(w / 2, h - 2),
    left: shot.at(1, h / 2),
    right: shot.at(w - 2, h / 2),
  };
  return Object.entries(edges)
    .filter(([, rgba]) => colorDistance(rgba, RED) > 64)
    .map(([edge]) => edge);
}

/** Red content of a fixed size (it must not shrink in the flex viewport), so a fade over it shows. */
const red = (width: number | string, height: number | string) => (
  <div style={{ width, height, flexShrink: 0, background: 'rgb(255 0 0)' }} />
);

function Vertical({ fade = true, height = 800 }: { fade?: boolean; height?: number }) {
  return (
    <ScrollArea
      ref={areaRef}
      viewportRef={viewportRef}
      fade={fade}
      style={{ height: 200, width: 200 }}
    >
      {red('100%', height)}
    </ScrollArea>
  );
}

describe('ScrollArea fades', () => {
  test('no edge fades when the content fits', async () => {
    renderUI(<Vertical height={200} />);
    await expect.poll(fadedEdges).toEqual([]);
  });

  test('vertical: at the top only the bottom edge fades; at the bottom only the top edge', async () => {
    renderUI(<Vertical />);
    await expect.poll(fadedEdges).toEqual(['bottom']);
    const el = scroller();
    el.scrollTop = el.scrollHeight - el.clientHeight;
    await expect.poll(fadedEdges).toEqual(['top']);
    el.scrollTop = 0;
    await expect.poll(fadedEdges).toEqual(['bottom']);
  });

  test('horizontal: at the start only the end side fades; at the end only the start side', async () => {
    renderUI(
      <ScrollArea
        ref={areaRef}
        viewportRef={viewportRef}
        orientation="horizontal"
        fade
        style={{ height: 120, width: 200 }}
      >
        {red(800, 120)}
      </ScrollArea>,
    );
    await expect.poll(fadedEdges).toEqual(['right']);
    const el = scroller();
    el.scrollLeft = el.scrollWidth - el.clientWidth;
    await expect.poll(fadedEdges).toEqual(['left']);
  });

  test('mid-scroll, the bottom edge still fades while content remains below it', async () => {
    renderUI(<Vertical />);
    // Halfway: 300px of content is still below the bottom edge.
    scroller().scrollTop = 300;
    await expect.poll(fadedEdges, { timeout: 1000 }).toEqual(['top', 'bottom']);
  });

  test('mid-scroll, the end side still fades while content remains past it', async () => {
    renderUI(
      <ScrollArea
        ref={areaRef}
        viewportRef={viewportRef}
        orientation="horizontal"
        fade
        style={{ height: 120, width: 200 }}
      >
        {red(800, 120)}
      </ScrollArea>,
    );
    scroller().scrollLeft = 300;
    await expect.poll(fadedEdges, { timeout: 1000 }).toEqual(['left', 'right']);
  });

  test('without the fade prop, no edge fades', async () => {
    renderUI(<Vertical fade={false} />);
    scroller().scrollTop = 300;
    await expect.poll(fadedEdges).toEqual([]);
  });
});
