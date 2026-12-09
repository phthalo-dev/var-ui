import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { dropFiles, fixture, interceptFileChooser } from '../test/files';
import { renderUI } from '../test/render';
import { FileInput, type FileInputProps } from './FileInput';

type Selection = File | File[] | null;

function Resume({
  onValueChange,
  ...props
}: Partial<Omit<FileInputProps, 'onValueChange'>> & { onValueChange?: (v: Selection) => void }) {
  const [value, setValue] = useState<Selection>(null);
  return (
    <form aria-label="Application">
      <FileInput
        label="Resume"
        name="resume"
        value={value}
        onValueChange={(next) => {
          setValue(next);
          onValueChange?.(next);
        }}
        {...props}
      />
      <button type="button">after</button>
    </form>
  );
}

/** Named by the label, then its visible text ("Choose file", or the chosen file's name). */
const dropzone = () => page.getByRole('button', { name: /^Resume / });
const clear = () => page.getByRole('button', { name: 'Clear Resume' });
const form = () => page.getByRole('form', { name: 'Application' });
const input = () =>
  (form().element() as HTMLFormElement).elements.namedItem('resume') as HTMLInputElement;
const submitted = () =>
  new FormData(form().element() as HTMLFormElement)
    .getAll('resume')
    .map((f) => (f as File).name)
    .filter(Boolean);
const names = (v: Selection) => (v === null ? null : [v].flat().map((f) => f.name));

describe('FileInput drop', () => {
  test('a dropped file reaches onValueChange, the dropzone and the form', async () => {
    const onValueChange = vi.fn<(v: Selection) => void>();
    renderUI(<Resume onValueChange={onValueChange} />);
    await dropFiles(dropzone().element(), ['resume.txt']);
    await vi.waitFor(() => expect(onValueChange).toHaveBeenCalledTimes(1));
    const file = onValueChange.mock.lastCall![0] as File;
    expect(file.name).toBe('resume.txt');
    expect(await file.text()).toContain('Ada Lovelace');
    await expect.element(dropzone()).toHaveTextContent('resume.txt');
    expect(submitted()).toEqual(['resume.txt']);
  });

  test('multiple: every dropped file is kept, up to maxFiles', async () => {
    const onValueChange = vi.fn<(v: Selection) => void>();
    renderUI(<Resume multiple maxFiles={2} onValueChange={onValueChange} />);
    await dropFiles(dropzone().element(), ['resume.txt', 'cover-letter.txt', 'portfolio.pdf']);
    await vi.waitFor(() => expect(onValueChange).toHaveBeenCalled());
    expect(names(onValueChange.mock.lastCall![0])).toEqual(['resume.txt', 'cover-letter.txt']);
    await expect.element(dropzone()).toHaveTextContent('2 files selected');
    await expect.element(page.getByRole('alert')).toHaveTextContent('Only 2 files allowed.');
    expect(submitted()).toEqual(['resume.txt', 'cover-letter.txt']);
  });

  test('a dropped file of the wrong type is rejected with an alert', async () => {
    const onValueChange = vi.fn<(v: Selection) => void>();
    renderUI(<Resume accept=".pdf" onValueChange={onValueChange} />);
    await dropFiles(dropzone().element(), ['resume.txt']);
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('resume.txt is not an accepted file type.');
    await expect.element(dropzone()).toHaveAttribute('aria-invalid', 'true');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(submitted()).toEqual([]);
  });

  test('disabled: a drop is ignored', async () => {
    const onValueChange = vi.fn<(v: Selection) => void>();
    renderUI(<Resume disabled onValueChange={onValueChange} />);
    await dropFiles(dropzone().element(), ['resume.txt']);
    await expect.element(dropzone()).toHaveTextContent('Choose file');
    expect(onValueChange).not.toHaveBeenCalled();
  });
});

describe('FileInput picker', () => {
  test('clicking the dropzone opens the file chooser; the chosen file is selected', async () => {
    const opened = await interceptFileChooser();
    const onValueChange = vi.fn<(v: Selection) => void>();
    const onChange = vi.fn();
    renderUI(<Resume onValueChange={onValueChange} onChange={onChange} />);
    await userEvent.click(dropzone());
    await vi.waitFor(() => expect(opened.map((o) => o.mode)).toEqual(['selectSingle']));
    await userEvent.upload(input(), fixture('portfolio.pdf'));
    await vi.waitFor(() =>
      expect(names(onValueChange.mock.lastCall?.[0] ?? null)).toEqual(['portfolio.pdf']),
    );
    await expect.element(dropzone()).toHaveTextContent('portfolio.pdf');
    expect(submitted()).toEqual(['portfolio.pdf']);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange.mock.lastCall![0].target).toBe(input());
  });

  test.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
  ])('%s on the focused dropzone opens a multi-file chooser', async (_key, keys) => {
    const opened = await interceptFileChooser();
    renderUI(<Resume multiple />);
    await userEvent.tab();
    await expect.element(dropzone()).toHaveFocus();
    await userEvent.keyboard(keys);
    await vi.waitFor(() => expect(opened.map((o) => o.mode)).toEqual(['selectMultiple']));
  });

  test('a file over maxSize is rejected with an alert and leaves the form empty', async () => {
    const onValueChange = vi.fn<(v: Selection) => void>();
    renderUI(<Resume maxSize={25} onValueChange={onValueChange} />);
    await userEvent.upload(input(), fixture('portfolio.pdf'));
    await expect
      .element(page.getByRole('alert'))
      .toHaveTextContent('portfolio.pdf exceeds the maximum size of 25 B.');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(submitted()).toEqual([]);
  });

  test('the clear button empties the selection and the form without opening the chooser', async () => {
    const opened = await interceptFileChooser();
    const onValueChange = vi.fn<(v: Selection) => void>();
    renderUI(
      <>
        <Resume multiple onValueChange={onValueChange} />
        <FileInput label="Photo" value={null} onValueChange={() => {}} />
      </>,
    );
    await dropFiles(dropzone().element(), ['resume.txt']);
    await userEvent.click(clear());
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    await expect.element(dropzone()).toHaveTextContent('Choose files');
    await expect.element(clear()).not.toBeInTheDocument();
    expect(submitted()).toEqual([]);
    // A single-file chooser from another field: had the clear opened a (multiple) chooser, it came first.
    await userEvent.click(page.getByRole('button', { name: 'Photo Choose file' }));
    await vi.waitFor(() => expect(opened[opened.length - 1]?.mode).toBe('selectSingle'));
    expect(opened).toHaveLength(1);
  });

  test('disabled: out of the tab order, and a click opens nothing', async () => {
    const opened = await interceptFileChooser();
    renderUI(
      <>
        <Resume disabled />
        <FileInput label="Photo" multiple value={null} onValueChange={() => {}} />
      </>,
    );
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'after' })).toHaveFocus();
    await expect.element(dropzone()).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(dropzone(), { force: true });
    await userEvent.click(page.getByRole('button', { name: 'Photo Choose files' }));
    await vi.waitFor(() => expect(opened[opened.length - 1]?.mode).toBe('selectMultiple'));
    expect(opened).toHaveLength(1);
  });
});

test('the dropzone is named by its label and its visible text (Label in Name)', async () => {
  renderUI(<Resume />);
  await expect.element(dropzone()).toHaveAccessibleName('Resume Choose file');
  await dropFiles(dropzone().element(), ['resume.txt']);
  await expect.element(dropzone()).toHaveAccessibleName('Resume resume.txt');
});

test('FileInput is accessible empty', async () => {
  renderUI(<Resume />);
  await expectAccessible(form());
});

test('FileInput is accessible with a file and an error', async () => {
  renderUI(<Resume multiple maxFiles={1} description="PDF or text" />);
  await dropFiles(dropzone().element(), ['resume.txt', 'cover-letter.txt']);
  await expect.element(page.getByRole('alert')).toBeVisible();
  await expectAccessible(form());
});
