import { onTestFinished } from 'vite-plus/test';
import { cdp, server } from 'vite-plus/test/browser';
import { at } from './pointer';

export type FileChooserOpened = { mode: 'selectSingle' | 'selectMultiple' };

type Session = {
  send: (method: string, params: Record<string, unknown>) => Promise<unknown>;
  on: (event: string, listener: (payload: FileChooserOpened) => void) => unknown;
  off: (event: string, listener: (payload: FileChooserOpened) => void) => unknown;
};

const session = () => cdp() as unknown as Session;

/** Files in `src/test/fixtures`, by name: `resume.txt` (21 B), `cover-letter.txt` (30 B), `portfolio.pdf` (54 B). */
export const fixture = (name: string): string => `${server.config.root}/src/test/fixtures/${name}`;

/**
 * Intercept the browser's native file chooser for the rest of the test and record each time one
 * opens, so a test can prove a click opened the picker (and whether it allows several files)
 * without a real dialog. Hand the picker its files with `userEvent.upload(input, files)`.
 */
export async function interceptFileChooser(): Promise<FileChooserOpened[]> {
  const s = session();
  const opened: FileChooserOpened[] = [];
  const listener = (payload: FileChooserOpened) => opened.push(payload);
  s.on('Page.fileChooserOpened', listener);
  await s.send('Page.enable', {});
  await s.send('Page.setInterceptFileChooserDialog', { enabled: true });
  onTestFinished(async () => {
    s.off('Page.fileChooserOpened', listener);
    await s.send('Page.setInterceptFileChooserDialog', { enabled: false });
  });
  return opened;
}

/** A trusted drag of files from the OS onto the middle of `el`: drag enter, drag over, then drop. */
export async function dropFiles(el: Element, names: string[]): Promise<void> {
  const { x, y } = at(el);
  const data = { items: [], files: names.map(fixture), dragOperationsMask: 1 };
  for (const type of ['dragEnter', 'dragOver', 'drop'])
    await session().send('Input.dispatchDragEvent', { type, x, y, data });
}
