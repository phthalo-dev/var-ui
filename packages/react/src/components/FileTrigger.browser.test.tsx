import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { fixture, interceptFileChooser } from '../test/files';
import { renderUI } from '../test/render';
import { Button } from './Button';
import { FileTrigger, type FileTriggerProps } from './FileTrigger';

const choose = () => page.getByRole('button', { name: 'Choose images' });
const form = () => page.getByRole('form', { name: 'Upload' }).element() as HTMLFormElement;
const input = () => form().elements.namedItem('images') as HTMLInputElement;
const names = (files: File[]) => files.map((f) => f.name);

function Trigger(props: Partial<FileTriggerProps>) {
  return (
    <form aria-label="Upload">
      <FileTrigger name="images" onSelect={() => {}} {...props}>
        {props.children ?? <Button>Choose images</Button>}
      </FileTrigger>
    </form>
  );
}

describe('FileTrigger', () => {
  test('clicking the button opens the file chooser; the chosen files reach onSelect', async () => {
    const opened = await interceptFileChooser();
    const onSelect = vi.fn<(files: File[]) => void>();
    renderUI(<Trigger multiple onSelect={onSelect} />);
    await userEvent.click(choose());
    await vi.waitFor(() => expect(opened.map((o) => o.mode)).toEqual(['selectMultiple']));
    await userEvent.upload(input(), [fixture('resume.txt'), fixture('portfolio.pdf')]);
    await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
    expect(names(onSelect.mock.lastCall![0])).toEqual(['resume.txt', 'portfolio.pdf']);
  });

  test('Enter on a plain button opens a single-file chooser', async () => {
    const opened = await interceptFileChooser();
    renderUI(
      <Trigger>
        <button type="button">Choose images</button>
      </Trigger>,
    );
    await userEvent.tab();
    await expect.element(choose()).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await vi.waitFor(() => expect(opened.map((o) => o.mode)).toEqual(['selectSingle']));
  });

  test('the hidden file input is not a tab stop', async () => {
    renderUI(
      <>
        <Trigger />
        <button type="button">after</button>
      </>,
    );
    await userEvent.tab();
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'after' })).toHaveFocus();
  });

  test('choosing the same file again calls onSelect again', async () => {
    const onSelect = vi.fn<(files: File[]) => void>();
    renderUI(<Trigger onSelect={onSelect} />);
    await userEvent.upload(input(), fixture('resume.txt'));
    await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1));
    await userEvent.upload(input(), fixture('resume.txt'));
    await vi.waitFor(() => expect(onSelect).toHaveBeenCalledTimes(2));
    expect(names(onSelect.mock.calls[1]![0])).toEqual(['resume.txt']);
  });

  test('disabled: the button is disabled and no chooser opens', async () => {
    const opened = await interceptFileChooser();
    renderUI(
      <>
        <Trigger disabled />
        <FileTrigger multiple onSelect={() => {}}>
          <Button>Choose avatar</Button>
        </FileTrigger>
      </>,
    );
    await expect.element(choose()).toBeDisabled();
    await userEvent.click(choose(), { force: true });
    await userEvent.click(page.getByRole('button', { name: 'Choose avatar' }));
    await vi.waitFor(() => expect(opened[opened.length - 1]?.mode).toBe('selectMultiple'));
    expect(opened).toHaveLength(1);
  });

  test('a child click handler that prevents default stops the chooser', async () => {
    const opened = await interceptFileChooser();
    const onClick = vi.fn((event: React.MouseEvent) => event.preventDefault());
    renderUI(
      <>
        <Trigger>
          <button type="button" onClick={onClick}>
            Choose images
          </button>
        </Trigger>
        <Trigger multiple>
          <button type="button">Choose avatar</button>
        </Trigger>
      </>,
    );
    await userEvent.click(choose());
    expect(onClick).toHaveBeenCalledTimes(1);
    await userEvent.click(page.getByRole('button', { name: 'Choose avatar' }));
    await vi.waitFor(() => expect(opened[opened.length - 1]?.mode).toBe('selectMultiple'));
    expect(opened).toHaveLength(1);
  });
});

test('FileTrigger is accessible', async () => {
  const { container } = renderUI(<Trigger multiple accept="image/*" />);
  await expectAccessible(page.elementLocator(container));
});
