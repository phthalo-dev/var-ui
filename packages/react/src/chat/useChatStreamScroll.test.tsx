import { describe, expect, it } from 'vite-plus/test';
import { renderHook } from '@testing-library/react';
import { useChatStreamScroll } from './useChatStreamScroll';

function mockScrollMetrics(
  el: HTMLElement,
  {
    scrollTop,
    scrollHeight,
    clientHeight,
  }: {
    scrollTop: number;
    scrollHeight: number;
    clientHeight: number;
  },
) {
  Object.defineProperty(el, 'scrollTop', { value: scrollTop, writable: true, configurable: true });
  Object.defineProperty(el, 'scrollHeight', { value: scrollHeight, configurable: true });
  Object.defineProperty(el, 'clientHeight', { value: clientHeight, configurable: true });
}

describe('useChatStreamScroll', () => {
  it('starts locked and unlocked-state-false', () => {
    const el = document.createElement('div');
    mockScrollMetrics(el, { scrollTop: 0, scrollHeight: 100, clientHeight: 100 });
    const ref = { current: el };
    const { result } = renderHook(() => useChatStreamScroll({ scrollRef: ref }));
    expect(result.current.isLocked).toBe(true);
    expect(result.current.isScrolledUp).toBe(false);
  });
});
