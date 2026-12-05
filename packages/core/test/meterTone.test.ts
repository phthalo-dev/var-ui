import { describe, expect, it } from 'vite-plus/test';
import { getMeterTone } from '../src/components/meter';

describe('meter', () => {
  it('derives tones like <meter>', () => {
    expect(getMeterTone({ value: 80, low: 30, high: 70, optimum: 0 })).toBe('danger');
  });
});
