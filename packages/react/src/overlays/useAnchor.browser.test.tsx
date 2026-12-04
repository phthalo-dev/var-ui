import { render } from '@testing-library/react';
import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { beforeAll, describe, expect, test } from 'vite-plus/test';
import { raf } from '../test/browser';
import { useAnchor, useVirtualAnchor, type AnchorPlacement } from './useAnchor';
import { useOverlayRoot } from './useOverlayRoot';
import { usePopoverElement } from './usePopoverElement';

// Stand-in for the core `anchored` mixin (which consumes the same hooks): position-area from
// data-placement, margin from the offset variable.
beforeAll(() => {
  const style = document.createElement('style');
  style.textContent = `
    [popover].a{position:fixed;inset:auto;margin:var(--var-ui-popup-offset,0px);width:80px;height:40px;
      padding:0;border:0;background:#ccc;overflow:visible}
    [popover].a[data-placement~="bottom"]{position-area:block-end}
    [popover].a[data-placement~="top"]{position-area:block-start}
    [popover].a[data-placement~="start"]{position-area:inline-start}
    [popover].a[data-placement~="end"]{position-area:inline-end}
  `;
  document.head.append(style);
});

const trigger = (id = 'a') => page.getByRole('button', { name: `trigger ${id}`, exact: true });
const popup = (id = 'a') => page.getByRole('dialog', { name: `popup ${id}`, exact: true });
const rects = (id = 'a') => ({
  trigger: trigger(id).element().getBoundingClientRect(),
  popup: popup(id).element().getBoundingClientRect(),
});

function Anchored({
  placement,
  offset,
  id = 'a',
  top = 200,
  left = 150,
}: {
  placement?: AnchorPlacement;
  offset?: number | string;
  id?: string;
  top?: number;
  left?: number;
}) {
  const root = useOverlayRoot({ defaultOpen: true });
  const pop = usePopoverElement(root, { mode: 'manual' });
  useAnchor(root.triggerEl, root.popupEl, { placement, offset });
  return (
    <>
      <button
        ref={root.setTriggerEl}
        type="button"
        style={{ position: 'absolute', top, left, width: 100, height: 30 }}
      >
        trigger {id}
      </button>
      <div {...pop.props} ref={pop.ref} role="dialog" aria-label={`popup ${id}`} className="a" />
    </>
  );
}

function Toggle() {
  const [on, setOn] = useState(true);
  return (
    <>
      <button type="button" onClick={() => setOn((v) => !v)}>
        toggle
      </button>
      {on ? <Anchored /> : null}
    </>
  );
}

describe('wiring', () => {
  test('every root anchors to its own trigger', async () => {
    render(
      <>
        <Anchored id="a" />
        <Anchored id="b" top={300} left={20} />
      </>,
    );
    await expect.element(popup('b')).toBeVisible();
    await raf();
    for (const id of ['a', 'b']) {
      const r = rects(id);
      expect(r.popup.top, id).toBeCloseTo(r.trigger.bottom, 0);
      expect(r.popup.left + r.popup.width / 2, id).toBeCloseTo(
        r.trigger.left + r.trigger.width / 2,
        0,
      );
    }
  });

  test('data-placement is the requested placement and tracks changes; default is bottom', async () => {
    const { rerender } = render(<Anchored />);
    await expect.element(popup()).toHaveAttribute('data-placement', 'bottom');
    rerender(<Anchored placement="top end" />);
    await expect.element(popup()).toHaveAttribute('data-placement', 'top end');
  });

  test('offset moves the popup away (a number is px, a string is used as is) and resets when unset', async () => {
    const gap = () => rects().popup.top - rects().trigger.bottom;
    const { rerender } = render(<Anchored offset={12} />);
    await expect.element(popup()).toBeVisible();
    await raf();
    expect(gap()).toBeCloseTo(12, 0);
    rerender(<Anchored offset="calc(10px + 10px)" />);
    await raf();
    expect(gap()).toBeCloseTo(20, 0);
    rerender(<Anchored />);
    await raf();
    expect(gap()).toBeCloseTo(0, 0);
  });

  test('unmounting leaves the (still mounted) trigger as it found it', async () => {
    const el = document.createElement('button');
    document.body.append(el);
    function Probe({ on }: { on: boolean }) {
      const [popupEl, setPopup] = useState<HTMLElement | null>(null);
      useAnchor(on ? el : null, on ? popupEl : null, { placement: 'start', offset: 4 });
      return <div ref={setPopup} role="dialog" aria-label="probe" />;
    }
    const { rerender } = render(<Probe on />);
    const probe = page.getByRole('dialog', { name: 'probe' });
    await expect.element(probe).toHaveAttribute('data-placement', 'start');
    rerender(<Probe on={false} />);
    await expect.element(probe).not.toHaveAttribute('data-placement');
    expect(el.getAttribute('style') ?? '').toBe('');
    expect(probe.element().getAttribute('style') ?? '').toBe('');
  });

  test('toggling the whole component mounts and unmounts cleanly', async () => {
    render(<Toggle />);
    await expect.element(popup()).toBeVisible();
    await userEvent.click(page.getByRole('button', { name: 'toggle' }));
    await expect.element(popup()).not.toBeInTheDocument();
    await userEvent.click(page.getByRole('button', { name: 'toggle' }));
    await expect.element(popup()).toBeVisible();
    await raf();
    const r = rects();
    expect(r.popup.top).toBeCloseTo(r.trigger.bottom, 0);
  });
});

describe('positioning with the real engine', () => {
  test('bottom: below the trigger, offset applies', async () => {
    render(<Anchored placement="bottom" offset={10} />);
    await expect.element(popup()).toBeVisible();
    await raf();
    const { trigger: t, popup: p } = rects();
    expect(p.top).toBeCloseTo(t.bottom + 10, 0);
  });

  test('top: above the trigger', async () => {
    render(<Anchored placement="top" />);
    await expect.element(popup()).toBeVisible();
    await raf();
    const { trigger: t, popup: p } = rects();
    expect(p.bottom).toBeCloseTo(t.top, 0);
  });

  test('start/end are logical: they swap in RTL', async () => {
    const { rerender } = render(<Anchored placement="end" />);
    await expect.element(popup()).toBeVisible();
    await raf();
    let r = rects();
    expect(r.popup.left).toBeCloseTo(r.trigger.right, 0);
    document.documentElement.setAttribute('dir', 'rtl');
    rerender(<Anchored placement="end" id="a" />);
    await raf();
    r = rects();
    expect(r.popup.right).toBeCloseTo(r.trigger.left, 0);
  });
});

describe('useVirtualAnchor', () => {
  function Context() {
    const root = useOverlayRoot({ defaultOpen: true });
    const pop = usePopoverElement(root, { mode: 'manual' });
    const point = useVirtualAnchor();
    useAnchor(point.element, root.popupEl, { placement: 'bottom' });
    return (
      <>
        <span {...point.props} />
        <button type="button" onClick={() => point.moveTo(220, 300)}>
          move
        </button>
        <div {...pop.props} ref={pop.ref} role="dialog" aria-label="popup ctx" className="a" />
      </>
    );
  }

  test('a 1px element moved to pointer coordinates anchors the popup there', async () => {
    render(<Context />);
    await expect.element(popup('ctx')).toBeVisible();
    // The open popup covers the button, so press it programmatically.
    (page.getByRole('button', { name: 'move' }).element() as HTMLElement).click();
    await raf();
    const p = popup('ctx').element().getBoundingClientRect();
    // The popup opens down from the point, centred on it.
    expect(p.top).toBeCloseTo(300 + 1, 0);
    expect(p.left + p.width / 2).toBeCloseTo(220 + 0.5, 0);
  });
});
