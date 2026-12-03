import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { Button } from './Button';
import { AlertDialog } from './AlertDialog';

// Focus, Escape, backdrop, confirm and inertness are covered in AlertDialog.browser.test.tsx.

describe('AlertDialog title shorthand', () => {
  it('renders an alertdialog popup (#323)', () => {
    render(
      <AlertDialog open title="Delete view?" description="This cannot be undone.">
        <AlertDialog.Actions>
          <AlertDialog.Close>
            <Button>Cancel</Button>
          </AlertDialog.Close>
        </AlertDialog.Actions>
      </AlertDialog>,
    );
    const popup = screen.getByRole('alertdialog', { name: 'Delete view?' });
    expect(popup.tagName).toBe('DIALOG');
    const described = document.getElementById(popup.getAttribute('aria-describedby') ?? '');
    expect(described?.textContent).toBe('This cannot be undone.');
  });
});
