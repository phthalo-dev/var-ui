import { describe, expect, it } from 'vite-plus/test';
import { render } from '@testing-library/react';
import { Surface } from './Surface';

describe('Surface', () => {
  it('forwards native div attributes', () => {
    const { container } = render(
      <Surface data-widget-id="widget-1" id="surface-root">
        Content
      </Surface>,
    );
    const el = container.querySelector('#surface-root');
    expect(el).toBeTruthy();
    expect(el?.getAttribute('data-widget-id')).toBe('widget-1');
  });
});
