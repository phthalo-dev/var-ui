import { cdp } from 'vite-plus/test/browser';
import { raf } from './browser';

export type Point = { x: number; y: number };

const send = (type: string, { x, y }: Point, buttons: number) =>
  (
    cdp() as unknown as {
      send: (method: string, params: Record<string, unknown>) => Promise<unknown>;
    }
  ).send('Input.dispatchMouseEvent', {
    type,
    x,
    y,
    button: 'left',
    buttons,
    clickCount: type === 'mouseMoved' ? 0 : 1,
  });

/** The point at `fx`, `fy` (fractions of the width and height) inside `el`'s box. */
export function at(el: Element, fx = 0.5, fy = 0.5): Point {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width * fx, y: r.top + r.height * fy };
}

/**
 * A trusted mouse drag (real pointer events, in viewport coordinates): press at the first point,
 * move through the rest, release at the last. With one point it is a click.
 */
export async function drag(...points: [Point, ...Point[]]): Promise<void> {
  const [first] = points;
  const last = points[points.length - 1]!;
  await send('mouseMoved', first, 0);
  await send('mousePressed', first, 1);
  for (const point of points.slice(1)) await send('mouseMoved', point, 1);
  await send('mouseReleased', last, 0);
  await raf();
}
