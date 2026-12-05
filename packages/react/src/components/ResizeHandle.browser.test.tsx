import { cdp, page, userEvent } from 'vite-plus/test/browser';
import { beforeEach, describe, expect, test } from 'vite-plus/test';
import { useResizable } from '../hooks/useResizable';
import { expectAccessible } from '../test/a11y';
import { raf } from '../test/browser';
import { renderUI } from '../test/render';
import { ResizeHandle } from './ResizeHandle';

const handle = () => page.getByRole('separator', { name: 'Resize sidebar' });
const sidebar = () => page.getByRole('complementary', { name: 'Sidebar' });
const sidebarWidth = () => Math.round(sidebar().element().getBoundingClientRect().width);
const sidebarHeight = () => Math.round(sidebar().element().getBoundingClientRect().height);

/** A trusted mouse drag (real pointer events) by `dx`, `dy` from the handle's centre. */
async function drag(dx: number, dy = 0) {
  const r = handle().element().getBoundingClientRect();
  const from = { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  const to = { x: from.x + dx, y: from.y + dy };
  // The Playwright provider's CDP session; typed loosely because the augmentation is not in this tsconfig.
  const session = cdp() as unknown as {
    send: (method: string, params: Record<string, unknown>) => Promise<unknown>;
  };
  const send = (type: string, x: number, y: number, buttons: number) =>
    session.send('Input.dispatchMouseEvent', {
      type,
      x,
      y,
      button: 'left',
      buttons,
      clickCount: type === 'mouseMoved' ? 0 : 1,
    });
  await send('mouseMoved', from.x, from.y, 0);
  await send('mousePressed', from.x, from.y, 1);
  await send('mouseMoved', (from.x + to.x) / 2, (from.y + to.y) / 2, 1);
  await send('mouseMoved', to.x, to.y, 1);
  await send('mouseReleased', to.x, to.y, 0);
  // The handle cancels the press (so no text gets selected), which also keeps this test frame from
  // taking focus as a top-level page would already have it: hand it back for the keyboard.
  window.focus();
  await raf();
}

/** A sidebar on the start or end side of the content, sized by `useResizable` (180 to 480px). */
function Page({ side = 'start' }: { side?: 'start' | 'end' }) {
  const { width, handleProps } = useResizable({ defaultWidth: 260 });
  const bar = (
    <aside aria-label="Sidebar" style={{ width, flexShrink: 0 }}>
      Navigation
    </aside>
  );
  const resize = (
    <ResizeHandle {...handleProps} reversed={side === 'end'} aria-label="Resize sidebar" />
  );
  return (
    <div style={{ display: 'flex', width: 900, height: 300 }}>
      {side === 'start' ? bar : null}
      {side === 'start' ? resize : null}
      <main style={{ flex: 1 }}>Content</main>
      {side === 'end' ? resize : null}
      {side === 'end' ? bar : null}
    </div>
  );
}

function VerticalPage() {
  const { width: height, handleProps } = useResizable({ defaultWidth: 200, maxWidth: 260 });
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: 400 }}>
      <aside aria-label="Sidebar" style={{ height, flexShrink: 0 }}>
        Panel
      </aside>
      <ResizeHandle {...handleProps} orientation="vertical" aria-label="Resize sidebar" />
    </div>
  );
}

describe('ResizeHandle', () => {
  // Room for the 900px row.
  beforeEach(() => page.viewport(960, 600));

  test('is a labelled separator that reports the size and its bounds', async () => {
    renderUI(<Page />);
    await expect.element(handle()).toHaveAttribute('aria-valuenow', '260');
    await expect.element(handle()).toHaveAttribute('aria-valuemin', '180');
    await expect.element(handle()).toHaveAttribute('aria-valuemax', '480');
    await expect.element(handle()).toHaveAttribute('aria-orientation', 'horizontal');
    await expectAccessible(page.getByRole('separator'));
  });

  test('dragging the handle resizes the panel by the pointer travel, even off the handle', async () => {
    renderUI(<Page />);
    expect(sidebarWidth()).toBe(260);
    // The pointer leaves the handle (100px down), and the drag still tracks it.
    await drag(80, 100);
    await expect.poll(sidebarWidth).toBe(340);
    await expect.element(handle()).toHaveAttribute('aria-valuenow', '340');
    await drag(-120);
    await expect.poll(sidebarWidth).toBe(220);
  });

  test('a drag past either bound stops at it', async () => {
    renderUI(<Page />);
    await drag(400);
    await expect.poll(sidebarWidth).toBe(480);
    await drag(-400);
    await expect.poll(sidebarWidth).toBe(180);
    await expect.element(handle()).toHaveAttribute('aria-valuenow', '180');
  });

  test('arrow keys nudge the panel by 10px, 50px with Shift; Home and End jump to the bounds', async () => {
    renderUI(<Page />);
    await userEvent.tab();
    await expect.element(handle()).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(sidebarWidth).toBe(270);
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
    await expect.poll(sidebarWidth).toBe(320);
    await userEvent.keyboard('{ArrowLeft}');
    await expect.poll(sidebarWidth).toBe(310);
    await userEvent.keyboard('{End}');
    await expect.poll(sidebarWidth).toBe(480);
    await userEvent.keyboard('{ArrowRight}');
    await expect.poll(sidebarWidth).toBe(480);
    await userEvent.keyboard('{Home}');
    await expect.poll(sidebarWidth).toBe(180);
    await expect.element(handle()).toHaveAttribute('aria-valuenow', '180');
  });

  test('reversed, for an end-side panel: arrowing and dragging toward the start grows it', async () => {
    renderUI(<Page side="end" />);
    await userEvent.tab();
    await expect.element(handle()).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.poll(sidebarWidth).toBe(270);
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await expect.poll(sidebarWidth).toBe(250);
    await drag(-60);
    await expect.poll(sidebarWidth).toBe(310);
  });

  test('vertical: ArrowDown and dragging down grow the panel above', async () => {
    renderUI(<VerticalPage />);
    await expect.element(handle()).toHaveAttribute('aria-orientation', 'vertical');
    expect(sidebarHeight()).toBe(200);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    await expect.poll(sidebarHeight).toBe(210);
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    await expect.poll(sidebarHeight).toBe(190);
    await drag(0, 40);
    await expect.poll(sidebarHeight).toBe(230);
  });
});
