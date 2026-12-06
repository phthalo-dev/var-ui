import { page } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Avatar } from './Avatar';

/** A 1x1 PNG that loads. */
const GOOD =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=';
/** Not served: the request fails with a 404. */
const MISSING = '/__missing__/avatar.png';

const avatar = () => page.getByRole('img', { name: 'Ada Lovelace' });

describe('Avatar', () => {
  test('a loading image is the avatar, named by its alt', async () => {
    renderUI(<Avatar src={GOOD} alt="Ada Lovelace" name="Ada Lovelace" />);
    await expect.element(avatar()).toBeVisible();
    await expect.poll(() => (avatar().element() as HTMLImageElement).naturalWidth).toBe(1);
    await expect.element(page.getByText('AL')).not.toBeInTheDocument();
  });

  test('when the image fails to load, the initials show, still named for the person', async () => {
    renderUI(<Avatar src={MISSING} name="Ada Lovelace" />);
    await expect.element(page.getByText('AL')).toBeVisible();
    await expect.element(avatar()).toBeVisible();
    await expect.element(avatar()).toHaveTextContent('AL');
    expect(avatar().element()).not.toBeInstanceOf(HTMLImageElement);
    await expectAccessible(avatar());
  });

  test('alt names the fallback over name', async () => {
    renderUI(<Avatar src={MISSING} alt="Profile photo of Ada" name="Ada Lovelace" />);
    await expect.element(page.getByRole('img', { name: 'Profile photo of Ada' })).toBeVisible();
    await expect.element(page.getByText('AL')).toBeVisible();
  });

  test('without a name the fallback is decorative', async () => {
    renderUI(<Avatar src={MISSING} />);
    await expect.element(page.getByText('?')).toBeVisible();
    await expect.element(page.getByRole('img')).not.toBeInTheDocument();
  });

  test.fails('a new src after a failure gets its own chance to load (#406)', async () => {
    const { rerender } = renderUI(<Avatar src={MISSING} name="Ada Lovelace" />);
    await expect.element(page.getByText('AL')).toBeVisible();
    rerender(<Avatar src={GOOD} name="Ada Lovelace" />);
    await expect
      .poll(() => (avatar().query() as HTMLImageElement | null)?.naturalWidth, {
        timeout: 1000,
      })
      .toBe(1);
  });
});
