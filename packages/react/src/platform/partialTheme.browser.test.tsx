import { render } from '@testing-library/react';
import { createDesignTheme } from '@var-ui/core';
import { page } from 'vite-plus/test/browser';
import { expect, test } from 'vite-plus/test';
import { Button } from '../components/Button';
import { Stack } from '../components/Stack';
import { DesignSystemProvider } from '../DesignSystemProvider';

// Its own file: creating a runtime theme deletes other live CSS rules (typestyles#395).
test.fails('a partial theme keeps the default spacing and sizes (#301, typestyles#395)', async () => {
  const brand = createDesignTheme({
    name: 'c5-partial',
    tokens: { fontFamily: { body: 'Georgia, serif' } },
  });
  // The partial theme alone styles the document, as `customTheme` does in an app.
  document.documentElement.removeAttribute('class');
  render(
    <DesignSystemProvider applyToDocument customTheme={brand}>
      <Stack gap="md">
        <Button>First</Button>
        <Button>Second</Button>
      </Stack>
    </DesignSystemProvider>,
  );
  const first = page.getByRole('button', { name: 'First' });
  await expect.element(first).toBeVisible();

  const a = first.element().getBoundingClientRect();
  const b = page.getByRole('button', { name: 'Second' }).element().getBoundingClientRect();
  expect(b.top - a.bottom, 'the gap between stacked items').toBeGreaterThan(4);
  expect(a.height, 'the control height').toBeGreaterThan(20);
  const text = document.createRange();
  text.selectNodeContents(first.element());
  const label = text.getBoundingClientRect();
  expect(label.left - a.left, 'the button padding').toBeGreaterThan(4);
});
