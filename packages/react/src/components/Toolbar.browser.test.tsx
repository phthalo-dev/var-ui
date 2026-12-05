import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Button } from './Button';
import { Toolbar } from './Toolbar';

const button = (name: string) => page.getByRole('button', { name });

describe('Toolbar keyboard', () => {
  // Documented: children keep their natural tab order; there is no roving tabindex yet.
  test('Tab visits the start, center and end controls in order, then leaves', async () => {
    renderUI(
      <>
        <button type="button">Before</button>
        <Toolbar
          label="Document actions"
          startContent={
            <>
              <Button>Bold</Button>
              <Button disabled>Italic</Button>
            </>
          }
          centerContent={<Button>Title</Button>}
          endContent={<Button>Share</Button>}
        />
        <button type="button">After</button>
      </>,
    );
    await expectAccessible(page.getByRole('toolbar', { name: 'Document actions' }));
    await userEvent.click(button('Before'));
    for (const name of ['Bold', 'Title', 'Share', 'After']) {
      await userEvent.tab();
      await expect.element(button(name)).toHaveFocus();
    }
    await userEvent.tab({ shift: true });
    await expect.element(button('Share')).toHaveFocus();
  });
});
