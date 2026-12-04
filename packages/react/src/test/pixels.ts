import { page } from 'vite-plus/test/browser';

/** An sRGBA colour as bytes, 0-255. */
export type Rgba = number[];

export type Pixels = {
  /** CSS pixel width and height of the captured box. */
  width: number;
  height: number;
  /** The colour on screen at (`x`, `y`), in CSS pixels from the box's top-left corner. */
  at(x: number, y: number): Rgba;
};

/**
 * What the screen shows inside `el`: a screenshot of its box, read back as pixels. Use it for a
 * part with no accessible identity (a progress arc, a meter fill, a partly filled star), so the
 * test asserts what is painted instead of reaching for the part's class name or inline style.
 */
export async function pixels(el: Element): Promise<Pixels> {
  const base64 = await page.screenshot({ element: el, save: false });
  const blob = await (await fetch(`data:image/png;base64,${base64}`)).blob();
  const bitmap = await createImageBitmap(blob);
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext('2d')!;
  ctx.drawImage(bitmap, 0, 0);
  const { data } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);
  const { width, height } = el.getBoundingClientRect();
  const scale = bitmap.width / width;
  return {
    width,
    height,
    at(x, y) {
      const px = Math.min(bitmap.width - 1, Math.max(0, Math.round(x * scale)));
      const py = Math.min(bitmap.height - 1, Math.max(0, Math.round(y * scale)));
      const i = (py * bitmap.width + px) * 4;
      return Array.from(data.subarray(i, i + 4));
    },
  };
}

/** The largest per-channel difference between two colours (0 when equal, 255 at most). */
export const colorDistance = (a: Rgba, b: Rgba): number =>
  Math.max(...[0, 1, 2].map((i) => Math.abs(a[i]! - b[i]!)));
