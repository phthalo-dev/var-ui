import { onTestFinished } from 'vite-plus/test';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { fakeClock, raf } from '../test/browser';
import { renderUI } from '../test/render';
import { CopyButton } from './CopyButton';

const COMMAND = 'pnpm add @var-ui/react';
const button = (name: string) => page.getByRole('button', { name });

/**
 * The test page is an iframe without clipboard permission, so a real `writeText` is refused.
 * Stand in for the system clipboard at its boundary and record what was written.
 */
function clipboard() {
  const writeText = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue(undefined);
  onTestFinished(() => writeText.mockRestore());
  return writeText;
}

describe('CopyButton', () => {
  test('a click writes the value to the clipboard and the button announces "Copied"', async () => {
    const writeText = clipboard();
    const onCopied = vi.fn();
    renderUI(<CopyButton value={COMMAND} onCopied={onCopied} />);
    await userEvent.click(button('Copy'));
    await expect.element(button('Copied')).toBeVisible();
    expect(writeText).toHaveBeenCalledExactlyOnceWith(COMMAND);
    expect(onCopied).toHaveBeenCalledWith(COMMAND);
    await expect.element(button('Copied')).toHaveFocus();
    await expect.element(button('Copied')).toHaveTextContent('Copied');
  });

  test('Enter on the focused button copies too', async () => {
    const writeText = clipboard();
    renderUI(<CopyButton value={COMMAND} />);
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    await expect.element(button('Copied')).toHaveFocus();
    expect(writeText).toHaveBeenCalledWith(COMMAND);
  });

  test('the feedback resets after the timeout', async () => {
    clipboard();
    renderUI(<CopyButton value={COMMAND} timeout={500} />);
    const advance = fakeClock();
    await userEvent.click(button('Copy'));
    await raf();
    expect(button('Copied').query()).not.toBeNull();
    advance(499);
    expect(button('Copied').query()).not.toBeNull();
    advance(1);
    expect(button('Copy').query()).not.toBeNull();
  });

  test('a refused write announces "Copy failed" and reports the error', async () => {
    const onCopied = vi.fn();
    const onCopyError = vi.fn();
    renderUI(<CopyButton value={COMMAND} onCopied={onCopied} onCopyError={onCopyError} />);
    await userEvent.click(button('Copy'));
    await expect.element(button('Copy failed')).toHaveFocus();
    expect(onCopyError).toHaveBeenCalledTimes(1);
    const [error, value] = onCopyError.mock.lastCall!;
    expect(error).toMatchObject({ name: 'NotAllowedError' });
    expect(value).toBe(COMMAND);
    expect(onCopied).not.toHaveBeenCalled();
  });

  test('an onClick that prevents default skips the copy', async () => {
    const writeText = clipboard();
    renderUI(<CopyButton value={COMMAND} onClick={(e) => e.preventDefault()} />);
    await userEvent.click(button('Copy'));
    await raf();
    expect(writeText).not.toHaveBeenCalled();
    await expect.element(button('Copy')).toBeVisible();
  });

  test('the render prop gets copy() and the copied state', async () => {
    const writeText = clipboard();
    renderUI(
      <CopyButton value={COMMAND}>
        {({ copied, copy }) => (
          <button type="button" onClick={copy}>
            {copied ? 'Command copied' : 'Copy command'}
          </button>
        )}
      </CopyButton>,
    );
    await userEvent.click(button('Copy command'));
    await expect.element(button('Command copied')).toBeVisible();
    expect(writeText).toHaveBeenCalledWith(COMMAND);
  });
});

test('CopyButton is accessible in the copied state', async () => {
  clipboard();
  const { container } = renderUI(<CopyButton value={COMMAND} />);
  await userEvent.click(button('Copy'));
  await expect.element(button('Copied')).toBeVisible();
  await expectAccessible(page.elementLocator(container));
});
