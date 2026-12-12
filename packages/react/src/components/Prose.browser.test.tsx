import { page, type Locator } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { Code } from './Code';
import { CodeBlock } from './CodeBlock';
import { Prose } from './Prose';
import { Table } from './Table';

const style = (locator: Locator, pseudo?: string) => getComputedStyle(locator.element(), pseudo);
const rect = (locator: Locator) => locator.element().getBoundingClientRect();
const fontSize = (locator: Locator) => parseFloat(style(locator).fontSize);

/** Space between the bottom of `above` and the top of `below`. */
const gap = (above: Locator, below: Locator) => rect(below).top - rect(above).bottom;

describe('Prose (real browser)', () => {
  test('headings and inline code scale with the inherited font size', async () => {
    renderUI(
      <>
        {[20, 40].map((size) => (
          <div key={size} style={{ fontSize: size }}>
            <Prose density="compact">
              <h2>Heading {size}</h2>
              <p>
                <span>Body {size}</span> <code>npm {size}</code>
              </p>
            </Prose>
          </div>
        ))}
      </>,
    );
    await expect.element(page.getByRole('heading', { name: 'Heading 20' })).toBeVisible();
    for (const size of [20, 40]) {
      const body = fontSize(page.getByText(`Body ${size}`));
      expect(fontSize(page.getByRole('heading', { name: `Heading ${size}` }))).toBeGreaterThan(
        body,
      );
      expect(fontSize(page.getByText(`npm ${size}`))).toBeLessThan(body);
    }
    // Twice the inherited size, twice the heading and code size (em, not rem or px).
    const ratio = (text: string) =>
      fontSize(page.getByText(`${text} 40`)) / fontSize(page.getByText(`${text} 20`));
    expect(ratio('Heading')).toBeCloseTo(2, 1);
    expect(ratio('npm')).toBeCloseTo(2, 1);
  });

  test('a Var UI component inside keeps its own styles (prose rules sit in the base layer)', async () => {
    renderUI(
      <Prose>
        <p>
          <Code>styled</Code> <code>bare</code>
        </p>
      </Prose>,
    );
    await expect.element(page.getByText('styled')).toBeVisible();
    // The Code component has a border; prose's bare `code` rule has none.
    expect(style(page.getByText('styled')).borderTopStyle).toBe('solid');
    expect(style(page.getByText('bare')).borderTopStyle).toBe('none');
  });

  test('density changes the space between blocks', async () => {
    renderUI(
      <>
        <Prose density="compact">
          <p>Compact</p>
          <p>After compact</p>
        </Prose>
        <Prose density="spacious">
          <p>Spacious</p>
          <p>After spacious</p>
        </Prose>
      </>,
    );
    await expect.element(page.getByText('Compact', { exact: true })).toBeVisible();
    const compact = gap(
      page.getByText('Compact', { exact: true }),
      page.getByText('After compact'),
    );
    const spacious = gap(
      page.getByText('Spacious', { exact: true }),
      page.getByText('After spacious'),
    );
    expect(compact).toBeGreaterThan(0);
    expect(spacious).toBeGreaterThan(compact);
  });

  test('component blocks (a mapped CodeBlock) get the same flow as bare elements', async () => {
    renderUI(
      <Prose density="balanced">
        <p>Before</p>
        <CodeBlock role="figure" aria-label="Command" code="vp test run" />
        <p>After</p>
      </Prose>,
    );
    const block = page.getByRole('figure', { name: 'Command' });
    await expect.element(block).toBeVisible();
    const gapAbove = gap(page.getByText('Before'), block);
    expect(gapAbove).toBeGreaterThan(0);
    expect(gap(block, page.getByText('After'))).toBeCloseTo(gapAbove, 0);
  });

  test('data-not-prose opts a subtree out, but the block keeps its place in the flow', async () => {
    renderUI(
      <div style={{ fontSize: '20px' }}>
        <Prose density="balanced">
          <p>
            Before, with a <a href="#y">prose link</a>
          </p>
          <div role="group" aria-label="Demo" data-not-prose>
            <h2>Demo heading</h2>
            <a href="#x">Demo link</a>
            <table aria-label="Demo table">
              <tbody>
                <tr>
                  <td>cell</td>
                </tr>
              </tbody>
            </table>
          </div>
          <ul>
            <li>Item</li>
          </ul>
          <h2>Prose heading</h2>
          <table aria-label="Prose table">
            <tbody>
              <tr>
                <td>prose cell</td>
              </tr>
            </tbody>
          </table>
        </Prose>
      </div>,
    );
    const demo = page.getByRole('group', { name: 'Demo' });
    await expect.element(demo).toBeVisible();
    // Inside the marked block: no prose heading scale, link underline offset or table display.
    expect(fontSize(page.getByRole('heading', { name: 'Demo heading' }))).not.toBe(
      fontSize(page.getByRole('heading', { name: 'Prose heading' })),
    );
    expect(style(page.getByRole('link', { name: 'Demo link' })).textUnderlineOffset).not.toBe(
      style(page.getByRole('link', { name: 'prose link' })).textUnderlineOffset,
    );
    expect(style(page.getByRole('table', { name: 'Demo table' })).display).not.toBe(
      style(page.getByRole('table', { name: 'Prose table' })).display,
    );
    // The marked block itself still gets the space after it.
    expect(gap(demo, page.getByRole('list'))).toBeGreaterThan(0);
    // `::marker` rules survive the scoping (the exclusion goes before the pseudo-element).
    const item = page.getByText('Item');
    expect(style(item, '::marker').color).not.toBe(style(item).color);
  });

  test('a Var UI Table inside keeps display: table (prose makes bare tables scroll blocks)', async () => {
    renderUI(
      <Prose>
        <table aria-label="Bare">
          <tbody>
            <tr>
              <td>a</td>
            </tr>
          </tbody>
        </table>
        <Table
          aria-label="Component"
          columns={[{ key: 'a', header: 'A' }]}
          data={[{ id: '1', a: 'x' }]}
        />
      </Prose>,
    );
    // The label reaching the element with the table role is #145: native attributes land on the
    // <table> itself.
    const component = page.getByRole('table', { name: 'Component' });
    await expect.element(component).toBeVisible();
    expect(style(page.getByRole('table', { name: 'Bare' })).display).toBe('block');
    expect(style(component).display).toBe('table');
  });
});
