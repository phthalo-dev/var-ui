// RFC 0461 proof of concept: what the million-row table promises, checked in Chromium.
// Programmatic scrollTop stands in for dragging the scrollbar (a large move, a "jump");
// scrollBy with a few rows stands in for the wheel (a small move, a "step").
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { renderUI } from '../../test/render';
import { raf } from '../../test/browser';
import { AuditLogDemo } from './AuditLogDemo';
import { createMockAuditApi } from './mockAuditApi';

const ROWS = 1_000_000;

function setup(options: { maxScrollHeight?: number; latency?: number } = {}) {
  const api = createMockAuditApi({ rowCount: ROWS, latency: options.latency ?? 10 });
  renderUI(<AuditLogDemo api={api} height="480px" maxScrollHeight={options.maxScrollHeight} />);
  const region = page.getByRole('region', { name: 'Audit log' });
  return { api, region };
}

function scroller(): HTMLElement {
  return page.getByRole('region', { name: 'Audit log' }).element() as HTMLElement;
}

/** Body rows in the DOM (the spacers are aria-hidden, so they are not rows). */
function bodyRows(): HTMLElement[] {
  return page
    .getByRole('row')
    .elements()
    .filter((row) => Number(row.getAttribute('aria-rowindex')) > 1) as HTMLElement[];
}

/** 0-based index of the first row that shows below the sticky header. */
function firstVisibleIndex(): number {
  const header = page.getByRole('row').first().element().getBoundingClientRect();
  const visible = bodyRows()
    .filter((row) => row.getBoundingClientRect().bottom > header.bottom + 1)
    .sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top)[0];
  return Number(visible?.getAttribute('aria-rowindex')) - 2;
}

function lastVisibleIndex(): number {
  const bottom = scroller().getBoundingClientRect().bottom;
  const visible = bodyRows()
    .filter((row) => row.getBoundingClientRect().top < bottom - 1)
    .sort((a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top)[0];
  return Number(visible?.getAttribute('aria-rowindex')) - 2;
}

async function scrollTo(top: number) {
  scroller().scrollTop = top;
  await raf();
  await raf();
}

/** The checkbox's box covers its input, as for a user; a forced click lands on the box. */
const tick = (name: string) =>
  userEvent.click(page.getByRole('checkbox', { name }), { force: true });

async function loaded() {
  await vi.waitFor(() => {
    const busy = bodyRows().filter((row) => row.getAttribute('aria-busy') === 'true');
    expect(busy).toHaveLength(0);
  });
}

describe('a million rows, loaded on demand', () => {
  test('announces the full row count and shows the first rows', async () => {
    setup();
    await expect.element(page.getByRole('row', { name: /evt-0000001/ })).toBeVisible();
    await expect
      .element(page.getByRole('table', { name: 'Audit log' }))
      .toHaveAttribute('aria-rowcount', String(ROWS + 1));
    expect(bodyRows()[0]).toHaveAttribute('aria-rowindex', '2');
  });

  test('dragging the scrollbar to the middle shows the middle of the list', async () => {
    setup();
    await expect.element(page.getByRole('row', { name: /evt-0000001/ })).toBeVisible();
    const el = scroller();
    await scrollTo((el.scrollHeight - el.clientHeight) / 2);
    const first = firstVisibleIndex();
    expect(Math.abs(first - ROWS / 2)).toBeLessThan(ROWS * 0.01);
    await loaded();
    // Row n shows event n.
    const row = bodyRows().find((r) => r.getAttribute('aria-rowindex') === String(first + 2))!;
    expect(row.textContent).toContain(`evt-${String(first + 1).padStart(7, '0')}`);
  });

  test('dragging the scrollbar to the end shows row 1,000,000', async () => {
    setup();
    await expect.element(page.getByRole('row', { name: /evt-0000001/ })).toBeVisible();
    await scrollTo(scroller().scrollHeight);
    await expect.element(page.getByRole('row', { name: /evt-1000000/ })).toBeVisible();
    expect(lastVisibleIndex()).toBe(ROWS - 1);
  });

  test('a fast drag only loads the rows where it stops', async () => {
    const { api } = setup();
    await expect.element(page.getByRole('row', { name: /evt-0000001/ })).toBeVisible();
    const before = api.log.length;
    const el = scroller();
    const target = (el.scrollHeight - el.clientHeight) * 0.6;
    for (let i = 1; i <= 30; i++) {
      el.scrollTop = (target * i) / 30;
      await raf();
    }
    await loaded();
    const landed = firstVisibleIndex();
    const requests = api.log.slice(before);
    expect(requests.length).toBeGreaterThan(0);
    expect(requests.length).toBeLessThanOrEqual(3);
    for (const r of requests) expect(Math.abs(r.start - landed)).toBeLessThan(500);
  });

  test('small scrolls move one to one, across page boundaries', async () => {
    // A low cap makes pages small (2,000 px), so a few hundred rows cross several of them.
    setup({ maxScrollHeight: 200_000 });
    await expect.element(page.getByRole('row', { name: /evt-0000001/ })).toBeVisible();
    await scrollTo(100_000);
    const rowHeight = bodyRows()[0]!.getBoundingClientRect().height;
    let previous = firstVisibleIndex();
    for (let i = 0; i < 120; i++) {
      scroller().scrollBy(0, rowHeight * 2);
      await raf();
      await raf();
      const now = firstVisibleIndex();
      expect(now - previous).toBe(2);
      previous = now;
    }
  });

  test('End on the focused scroller reaches the last row, Home the first', async () => {
    setup();
    await expect.element(page.getByRole('row', { name: /evt-0000001/ })).toBeVisible();
    scroller().focus();
    await userEvent.keyboard('{End}');
    await expect.element(page.getByRole('row', { name: /evt-1000000/ })).toBeVisible();
    await userEvent.keyboard('{Home}');
    await expect.element(page.getByRole('row', { name: /evt-0000001/ })).toBeVisible();
  });

  test('keeps only a window of rows in the DOM', async () => {
    setup();
    await expect.element(page.getByRole('row', { name: /evt-0000001/ })).toBeVisible();
    await scrollTo(scroller().scrollHeight * 0.3);
    // 480 px of viewport at ~36 px a row, plus 8 rows of overscan on each side.
    expect(bodyRows().length).toBeLessThan(40);
  });

  test('focus stays on a row checkbox while the row is scrolled far away and back', async () => {
    setup();
    const checkbox = page.getByRole('checkbox', { name: 'Select evt-0000003' });
    await tick('Select evt-0000003');
    await expect.element(checkbox).toHaveFocus();
    await scrollTo(scroller().scrollHeight / 2);
    await loaded();
    await expect.element(checkbox).toHaveFocus();
    await scrollTo(0);
    await expect.element(checkbox).toHaveFocus();
    await expect.element(checkbox).toBeChecked();
  });

  test('select all is "all except", so it works for rows never loaded', async () => {
    setup();
    await tick('Select all rows');
    await expect.element(page.getByRole('status')).toHaveTextContent('1,000,000 selected');
    await tick('Select evt-0000002');
    await expect.element(page.getByRole('status')).toHaveTextContent('999,999 selected');
    await scrollTo(scroller().scrollHeight);
    await loaded();
    await expect.element(page.getByRole('checkbox', { name: 'Select evt-1000000' })).toBeChecked();
  });

  test('sorting reloads from the server and returns to the top', async () => {
    const { api } = setup();
    await expect.element(page.getByRole('row', { name: /evt-0000001/ })).toBeVisible();
    await scrollTo(scroller().scrollHeight / 3);
    await userEvent.click(page.getByRole('button', { name: 'Time (UTC)' }));
    await expect.element(page.getByRole('row', { name: /evt-1000000/ })).toBeVisible();
    expect(firstVisibleIndex()).toBe(0);
    expect(api.log[api.log.length - 1]?.sort).toBe('time:ascending');
  });
});
