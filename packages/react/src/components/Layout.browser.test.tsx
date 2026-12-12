import { page, userEvent } from 'vite-plus/test/browser';
import { beforeEach, describe, expect, test, vi } from 'vite-plus/test';
import type { OverlayOpenChangeHandler } from '../overlays';
import {
  animating,
  clickBackdrop,
  edgeInfo,
  finishAll,
  holdMotion,
  settled,
  viewport,
} from '../test/browser';
import { renderUI } from '../test/render';
import { Layout, LayoutContent, LayoutPanel } from './Layout';

const panelDialog = () => page.getByRole('dialog', { name: 'Details' });
const inside = () => page.getByRole('button', { name: 'Inside' });
const reasons = (h: ReturnType<typeof vi.fn<OverlayOpenChangeHandler>>) =>
  h.mock.calls.map(([open, d]) => [open, d.reason]);

function Page({
  open,
  defaultOpen,
  onOpenChange,
  side = 'start',
  mode = 'overlay',
}: {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: OverlayOpenChangeHandler;
  side?: 'start' | 'end';
  mode?: 'overlay' | 'hidden';
}) {
  const panel = (
    <LayoutPanel
      responsive={{ below: 'lg', mode }}
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      label="Details"
    >
      <button type="button">Inside</button>
    </LayoutPanel>
  );
  return (
    <Layout {...(side === 'start' ? { start: panel } : { end: panel })}>
      <LayoutContent>content</LayoutContent>
    </Layout>
  );
}

describe('LayoutPanel overlay mode on a native dialog', () => {
  // Narrower than `lg`, so a `below: 'lg'` panel is in its responsive mode.
  beforeEach(() => page.viewport(414, 800));

  test('open prop drives the modal; the panel body sits inside the dialog; labelled', async () => {
    const { rerender } = renderUI(<Page open={false} />);
    await expect.element(page.getByText('content')).toBeVisible();
    await expect.element(panelDialog()).not.toBeInTheDocument();
    await expect.element(inside()).not.toBeInTheDocument();
    rerender(<Page open />);
    await expect.element(panelDialog()).toBeVisible();
    await expect.poll(() => panelDialog().element().matches(':modal')).toBe(true);
    await expect.element(panelDialog().getByRole('button', { name: 'Inside' })).toBeVisible();
    rerender(<Page open={false} />);
    await expect.element(panelDialog()).not.toBeInTheDocument();
  });

  test('Escape reports escape-key and closes an uncontrolled panel', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>();
    renderUI(<Page defaultOpen onOpenChange={onOpenChange} />);
    await expect.element(panelDialog()).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(panelDialog()).not.toBeInTheDocument();
    expect(reasons(onOpenChange)).toEqual([[false, 'escape-key']]);
  });

  test('backdrop click reports outside-press; cancel() keeps it open', async () => {
    const onOpenChange = vi.fn<OverlayOpenChangeHandler>((_o, d) => d.cancel());
    renderUI(<Page defaultOpen onOpenChange={onOpenChange} />);
    await expect.element(panelDialog()).toBeVisible();
    await clickBackdrop(panelDialog().element() as HTMLElement);
    await vi.waitFor(() => expect(reasons(onOpenChange)).toEqual([[false, 'outside-press']]));
    await expect.element(panelDialog()).toBeVisible();
    expect(panelDialog().element().matches(':modal')).toBe(true);
  });

  test('focus moves in; scroll is locked while open; exit keeps the element until it ends', async () => {
    holdMotion();
    renderUI(<Page defaultOpen />);
    await expect.element(panelDialog()).toBeInTheDocument();
    const dialog = panelDialog().element();
    await animating(dialog);
    await finishAll(dialog);
    await vi.waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    expect(getComputedStyle(document.documentElement).overflow).toBe('hidden');
    await userEvent.keyboard('{Escape}');
    // The exit is running: the panel is still on screen with its content.
    await animating(dialog);
    expect(getComputedStyle(dialog).display).not.toBe('none');
    await expect.element(inside()).toBeInTheDocument();
    await finishAll(dialog);
    await expect.element(inside()).not.toBeInTheDocument();
    expect(getComputedStyle(document.documentElement).overflow).not.toBe('hidden');
  });

  test('the sheet docks to its side; RTL flips it', async () => {
    const docked = async () => {
      await expect.element(panelDialog()).toBeVisible();
      const dialog = panelDialog().element();
      await settled(dialog);
      return dialog;
    };
    const a = renderUI(<Page defaultOpen />);
    let dialog = await docked();
    expect(dialog.getBoundingClientRect().left, edgeInfo(dialog)).toBeCloseTo(viewport().left, 0);
    a.unmount();
    const b = renderUI(<Page defaultOpen />, { direction: 'rtl' });
    dialog = await docked();
    expect(dialog.getBoundingClientRect().right, edgeInfo(dialog)).toBeCloseTo(viewport().right, 0);
    b.unmount();
    renderUI(<Page defaultOpen side="end" />);
    dialog = await docked();
    expect(dialog.getBoundingClientRect().right, edgeInfo(dialog)).toBeCloseTo(viewport().right, 0);
  });

  test("responsive='hidden' is not an overlay: no dialog", async () => {
    renderUI(<Page open mode="hidden" />);
    await expect.element(inside()).toBeInTheDocument();
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
  });
});
