import { describe, expect, it, vi } from 'vite-plus/test';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { CodeBlock } from './CodeBlock';

describe('CodeBlock', () => {
  it('puts codeClassName on <code> for highlighted line-numbered blocks too', () => {
    const { container } = render(
      <CodeBlock
        code={'const a = 1;'}
        showLineNumbers
        lineHtml={['<span class="hljs-keyword">const</span> a = 1;']}
        codeClassName="hljs language-typescript"
      />,
    );
    const code = container.querySelector('code[data-line-numbers]');
    expect(code).toHaveClass('hljs');
    expect(code?.querySelector('.hljs-keyword')).not.toBeNull();
  });

  it('renders code with a display language label', () => {
    render(<CodeBlock code={'const x = 1'} language="tsx" />);
    expect(screen.getByText('TSX')).toBeTruthy();
  });

  describe('copy (same props as CopyButton)', () => {
    const stub = (writeText: () => Promise<void>) =>
      vi.stubGlobal('navigator', { clipboard: { writeText: vi.fn(writeText) } });

    it('names the button copyLabel, then copiedLabel, announced in the status region', async () => {
      stub(() => Promise.resolve());
      const onCopied = vi.fn();
      render(<CodeBlock code="npm i" copiedLabel="Copied!" onCopied={onCopied} />);
      await userEvent.click(screen.getByRole('button', { name: 'Copy code' }));
      expect(onCopied).toHaveBeenCalledWith('npm i');
      expect(screen.getByRole('button', { name: 'Copied!' })).toBeTruthy();
      expect(screen.getByRole('status').textContent).toBe('Copied!');
      vi.unstubAllGlobals();
    });

    it('uses errorLabel and calls onCopyError when the write fails', async () => {
      const denied = new Error('denied');
      stub(() => Promise.reject(denied));
      const onCopyError = vi.fn();
      render(<CodeBlock code="npm i" errorLabel="Nope" onCopyError={onCopyError} />);
      await userEvent.click(screen.getByRole('button', { name: 'Copy code' }));
      expect(onCopyError).toHaveBeenCalledWith(denied, 'npm i');
      expect(screen.getByRole('button', { name: 'Nope' })).toBeTruthy();
      expect(screen.getByRole('status').textContent).toBe('Nope');
      vi.unstubAllGlobals();
    });

    it('returns to idle after the timeout', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      stub(() => Promise.resolve());
      render(<CodeBlock code="npm i" />);
      await userEvent.click(screen.getByRole('button', { name: 'Copy code' }));
      expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
      await act(() => vi.advanceTimersByTimeAsync(2000));
      expect(screen.getByRole('button', { name: 'Copy code' })).toBeTruthy();
      expect(screen.getByRole('status').textContent).toBe('');
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });
  });
});

describe('CodeBlock plain text', () => {
  it('shows markup characters as typed, not double-escaped', () => {
    const { container } = render(<CodeBlock code={'<div class="a">&</div>'} copyable={false} />);
    expect(container.querySelector('code')!.textContent).toBe('<div class="a">&</div>');
  });
});
