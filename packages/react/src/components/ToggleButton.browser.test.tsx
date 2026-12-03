import { render } from '@testing-library/react';
import { userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { DesignSystemProvider } from '../DesignSystemProvider';
import { contrast, settled } from '../test/browser';
import { ToggleButton } from './SegmentedControl';

describe('ToggleButton (real browser)', () => {
  test.each(['light', 'dark'] as const)(
    'selected + hover keeps a readable label in %s mode',
    async (mode) => {
      document.documentElement.setAttribute('data-color-mode', mode);
      const { getByRole } = render(
        <DesignSystemProvider applyToDocument>
          <div style={{ padding: 40 }}>
            <ToggleButton defaultSelected>Bold</ToggleButton>
          </div>
        </DesignSystemProvider>,
      );
      const button = getByRole('button', { name: 'Bold' });
      await userEvent.hover(button);
      await settled(button);
      const cs = getComputedStyle(button);
      expect(contrast(cs.color, cs.backgroundColor)).toBeGreaterThanOrEqual(4.5);
    },
  );
});
