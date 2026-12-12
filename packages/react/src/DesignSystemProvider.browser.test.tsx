import { render } from '@testing-library/react';
import { page } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { DesignSystemProvider } from './DesignSystemProvider';

describe('DesignSystemProvider (real browser)', () => {
  test('a scoped theme surface gives its content readable text', async () => {
    // Without `applyToDocument` the tokens live only on the provider's element, so `body` cannot
    // resolve them; the surface must restate the text defaults itself. `renderUI` applies the
    // provider to the document, so this test renders the scoped provider directly, on a document
    // without the theme class `setup.browser.ts` puts on `<html>` (it restores it afterwards).
    document.documentElement.removeAttribute('class');
    render(
      <DesignSystemProvider>
        <p>Hello</p>
      </DesignSystemProvider>,
    );
    const text = page.getByText('Hello');
    await expect.element(text).toBeInTheDocument();
    const cs = getComputedStyle(text.element());
    expect(parseFloat(cs.fontSize)).toBeGreaterThan(10);
    expect(parseFloat(cs.lineHeight)).toBeGreaterThan(parseFloat(cs.fontSize));
    expect(cs.color).not.toBe('rgba(0, 0, 0, 0)');
  });
});
