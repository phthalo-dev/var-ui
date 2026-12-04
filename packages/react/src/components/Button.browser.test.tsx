import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { defaultIcons } from '@var-ui/icons';
import { renderUI } from '../test/render';
import { Button } from './Button';
import { IconButton } from './IconButton';

const button = (name: string) => page.getByRole('button', { name }).element() as HTMLElement;
const rect = (name: string) => button(name).getBoundingClientRect();
const glyph = (name: string) => button(name).querySelector('svg')!.getBoundingClientRect();

function Fixture({ onClick }: { onClick?: () => void }) {
  return (
    <div style={{ display: 'flex', gap: 8, padding: 40, alignItems: 'center' }}>
      <Button size="xs" onClick={onClick}>
        Edit
      </Button>
      <Button size="sm">Save</Button>
      <IconButton size="xs" icon="close" aria-label="Remove" />
      <IconButton size="sm" icon="close" aria-label="Close" />
    </div>
  );
}

describe('Button size="xs"', () => {
  test('renders a 20px box, smaller than sm', () => {
    renderUI(<Fixture />, { icons: defaultIcons });
    expect(rect('Edit').height).toBeCloseTo(20, 0);
    expect(rect('Edit').height).toBeLessThan(rect('Save').height);
    const icon = rect('Remove');
    expect(icon.width).toBeCloseTo(20, 0);
    expect(icon.height).toBeCloseTo(20, 0);
  });

  test('the IconButton glyph shrinks with the button and stays centered', () => {
    renderUI(<Fixture />, { icons: defaultIcons });
    const [xs, sm, box] = [glyph('Remove'), glyph('Close'), rect('Remove')];
    expect(xs.width).toBeLessThan(sm.width);
    expect(xs.width).toBeLessThan(box.width);
    expect(Math.abs(xs.left + xs.width / 2 - (box.left + box.width / 2))).toBeLessThan(1);
    expect(Math.abs(xs.top + xs.height / 2 - (box.top + box.height / 2))).toBeLessThan(1);
  });

  test('grows the pointer target to 24px without changing layout', async () => {
    const onClick = vi.fn();
    renderUI(<Fixture onClick={onClick} />, { icons: defaultIcons });
    const box = rect('Edit');
    // 1px above the visible box is still inside the 24px target.
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top - 1);
    expect(button('Edit').contains(hit), '1px above the xs button is inside its target').toBe(true);
    // 3px above is outside it.
    const miss = document.elementFromPoint(box.left + box.width / 2, box.top - 3);
    expect(button('Edit').contains(miss), '3px above the xs button is inside its target').toBe(
      false,
    );

    await userEvent.click(button('Edit'), { position: { x: box.width / 2, y: -1 } });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  test('icon-only xs targets are 24px square', () => {
    renderUI(<Fixture />, { icons: defaultIcons });
    const box = rect('Remove');
    const left = document.elementFromPoint(box.left - 1, box.top + box.height / 2);
    expect(
      button('Remove').contains(left),
      '1px left of the xs IconButton is inside its target',
    ).toBe(true);
    const top = document.elementFromPoint(box.left + box.width / 2, box.top - 1);
    expect(button('Remove').contains(top), '1px above the xs IconButton is inside its target').toBe(
      true,
    );
  });
});
