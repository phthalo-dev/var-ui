import { useState } from 'react';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test, vi } from 'vite-plus/test';
import { expectAccessible } from '../test/a11y';
import { renderUI } from '../test/render';
import { Dialog } from './Dialog';
import { EditableText, type EditableTextProps } from './EditableText';
import { Heading } from './Typography';

function Playlist(props: Partial<EditableTextProps>) {
  const [name, setName] = useState('Road trip');
  return (
    <>
      <EditableText
        value={name}
        aria-label="Playlist name"
        {...props}
        onCommit={(next) => {
          props.onCommit?.(next);
          setName(next);
        }}
      >
        <Heading level={1}>{name}</Heading>
      </EditableText>
      <button type="button">Elsewhere</button>
    </>
  );
}

const root = () => page.getByRole('group', { name: 'Playlist name' });
const input = () => page.getByRole('textbox', { name: 'Playlist name' });
const heading = (name: string) => page.getByRole('heading', { level: 1, name });

/** Focus the root from the keyboard and press Enter to start editing. */
async function startEditing() {
  await userEvent.click(page.getByRole('button', { name: 'Elsewhere' }));
  await userEvent.tab({ shift: true });
  await expect.element(root()).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  await expect.element(input()).toHaveFocus();
}

describe('EditableText (real browser)', () => {
  test('Enter starts editing with the text selected, and Enter commits and returns focus', async () => {
    const onCommit = vi.fn();
    renderUI(<Playlist onCommit={onCommit} />);
    await startEditing();
    const field = input().element() as HTMLInputElement;
    expect([field.selectionStart, field.selectionEnd]).toEqual([0, 'Road trip'.length]);
    await expectAccessible(page.getByRole('heading', { level: 1 }));

    // Typing replaces the selection.
    await userEvent.keyboard('Summer{Enter}');
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('Summer');
    await expect.element(input()).not.toBeInTheDocument();
    await expect.element(heading('Summer')).toBeVisible();
    await expect.element(root()).toHaveFocus();
  });

  test('F2 starts editing too', async () => {
    renderUI(<Playlist />);
    await userEvent.click(page.getByRole('button', { name: 'Elsewhere' }));
    await userEvent.tab({ shift: true });
    await userEvent.keyboard('{F2}');
    await expect.element(input()).toHaveFocus();
  });

  test('Escape discards the draft and returns focus to the root', async () => {
    const onCommit = vi.fn();
    const onCancel = vi.fn();
    renderUI(<Playlist onCommit={onCommit} onCancel={onCancel} />);
    await startEditing();
    await userEvent.keyboard('Summer{Escape}');
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onCommit).not.toHaveBeenCalled();
    await expect.element(input()).not.toBeInTheDocument();
    await expect.element(heading('Road trip')).toBeVisible();
    await expect.element(root()).toHaveFocus();
  });

  test('blur commits and leaves focus where the user put it', async () => {
    const onCommit = vi.fn();
    renderUI(<Playlist onCommit={onCommit} />);
    await startEditing();
    await userEvent.keyboard('Summer');
    await userEvent.click(page.getByRole('button', { name: 'Elsewhere' }));
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('Summer');
    await expect.element(input()).not.toBeInTheDocument();
    await expect.element(heading('Summer')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();
  });

  test('double-click starts editing; Tab away commits once', async () => {
    const onCommit = vi.fn();
    renderUI(<Playlist onCommit={onCommit} />);
    await userEvent.dblClick(heading('Road trip'));
    await expect.element(input()).toHaveFocus();
    await userEvent.keyboard('Summer');
    await userEvent.tab();
    expect(onCommit).toHaveBeenCalledExactlyOnceWith('Summer');
    await expect.element(page.getByRole('button', { name: 'Elsewhere' })).toHaveFocus();
  });

  test('Escape inside a Dialog cancels the edit and leaves the dialog open', async () => {
    const onOpenChange = vi.fn();
    const onCancel = vi.fn();
    renderUI(
      <Dialog.Root defaultOpen onOpenChange={onOpenChange}>
        <Dialog.Popup>
          <Dialog.Title>Rename</Dialog.Title>
          <Playlist onCancel={onCancel} />
        </Dialog.Popup>
      </Dialog.Root>,
    );
    const dialog = page.getByRole('dialog', { name: 'Rename' });
    await expect.element(dialog).toBeVisible();
    await startEditing();
    await userEvent.keyboard('Summer{Escape}');
    expect(onCancel).toHaveBeenCalledOnce();
    await expect.element(input()).not.toBeInTheDocument();
    await expect.element(root()).toHaveFocus();
    expect(onOpenChange).not.toHaveBeenCalled();
    await expect.element(dialog).toBeVisible();

    // The next Escape, with nothing being edited, is the dialog's.
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('dialog')).not.toBeInTheDocument();
    expect(onOpenChange).toHaveBeenCalledOnce();
  });
});
