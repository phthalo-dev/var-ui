import { page, type Locator } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { Calendar } from './components/Calendar';
import { Prose } from './components/Prose';
import { Table } from './components/Table';
import { renderUI } from './test/render';

const style = (locator: Locator) => getComputedStyle(locator.element());
const rect = (locator: Locator) => locator.element().getBoundingClientRect();
const transparent = (color: string) => color === 'rgba(0, 0, 0, 0)' || color === 'transparent';

/** Space between the bottom of `above` and the top of `below`. */
const gap = (above: Locator, below: Locator) => rect(below).top - rect(above).bottom;

/**
 * The document's base layer sets theme defaults only. Content formatting (block margins, table
 * borders, `th` fills, list and quote chrome) is scoped to `Prose`, so components that render
 * a <table>, a heading or a list never inherit formatting they have to undo (var-ui#170).
 */
describe('element base styles (real browser)', () => {
  test('bare elements outside Prose get no content formatting', async () => {
    renderUI(
      <div>
        <p>Paragraph</p>
        <table aria-label="Bare">
          <tbody>
            <tr>
              <th>Head</th>
              <td>Cell</td>
            </tr>
          </tbody>
        </table>
        <blockquote>Quote</blockquote>
      </div>,
    );
    const table = page.getByRole('table', { name: 'Bare' });
    await expect.element(table).toBeVisible();
    // No block spacing: each block starts where the previous one ends.
    expect(gap(page.getByText('Paragraph'), table)).toBe(0);
    expect(gap(table, page.getByText('Quote'))).toBe(0);
    expect(style(table).borderTopStyle).toBe('none');
    expect(transparent(style(page.getByText('Head')).backgroundColor)).toBe(true);
    expect(style(page.getByText('Cell')).borderBottomStyle).toBe('none');
    expect(style(page.getByText('Quote')).borderLeftStyle).toBe('none');
  });

  test('the same elements inside Prose are formatted', async () => {
    renderUI(
      <Prose>
        <p>Paragraph</p>
        <table aria-label="Formatted">
          <tbody>
            <tr>
              <td>Cell</td>
            </tr>
          </tbody>
        </table>
        <blockquote>Quote</blockquote>
      </Prose>,
    );
    const table = page.getByRole('table', { name: 'Formatted' });
    await expect.element(table).toBeVisible();
    expect(gap(page.getByText('Paragraph'), table)).toBeGreaterThan(0);
    expect(style(page.getByText('Cell')).borderBottomStyle).toBe('solid');
    expect(style(page.getByText('Quote')).borderInlineStartStyle).toBe('solid');
  });

  test('Table body row headers and the Calendar grid carry only their own chrome', async () => {
    renderUI(
      <>
        <Table aria-label="Runs" dividers="none">
          <Table.Body>
            <Table.Row>
              <Table.Cell rowHeader>main</Table.Cell>
              <Table.Cell>42</Table.Cell>
            </Table.Row>
          </Table.Body>
        </Table>
        <Calendar aria-label="Date" />
      </>,
    );
    const rowHeader = page.getByRole('rowheader', { name: 'main' });
    await expect.element(rowHeader).toBeVisible();
    expect(transparent(style(rowHeader).backgroundColor)).toBe(true);
    expect(style(rowHeader).textAlign).toBe('start');

    const grid = page.getByRole('grid');
    expect(style(grid).borderTopStyle).toBe('none');
    expect(style(grid).marginBottom).toBe('0px');
    // The weekday header row is hidden from assistive technology (the days name the cells), so
    // find a weekday by its text: Monday's narrow name in the default en-US locale.
    const weekday = grid.getByText('M', { exact: true });
    expect(transparent(style(weekday).backgroundColor)).toBe(true);
  });
});
