import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { renderUI } from '../test/render';
import { Card } from './Card';

describe('pressable Card (#143)', () => {
  test('a click anywhere on the card presses it; an inner link still works on its own', async () => {
    const onClick = vi.fn();
    const onLink = vi.fn((e: React.MouseEvent) => e.preventDefault());
    renderUI(
      <Card
        title="Memory"
        description="Saved Tuesday"
        onClick={onClick}
        role="article"
        aria-label="Memory card"
        style={{ width: 300 }}
      >
        <a href="#x" onClick={onLink}>
          Source
        </a>
      </Card>,
    );
    const card = page.getByRole('article', { name: 'Memory card' });
    await expect.element(page.getByRole('button', { name: 'Memory' })).toBeVisible();
    const r = card.element().getBoundingClientRect();
    // Bottom-right corner, far from the title text.
    await userEvent.click(card, { position: { x: r.width - 8, y: r.height - 8 } });
    expect(onClick).toHaveBeenCalledTimes(1);
    await userEvent.click(page.getByRole('link', { name: 'Source' }));
    expect(onLink).toHaveBeenCalledTimes(1);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
});
