import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { Heading, Text } from './Typography';

describe('Typography', () => {
  it('Heading renders the requested level', () => {
    render(
      <Heading level={3} size="lg">
        Title
      </Heading>,
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Title' })).toBeTruthy();
  });

  it('Text rejects non-positive lineClamp counts', () => {
    expect(() => render(<Text lineClamp={0}>bad</Text>)).toThrow(/positive integer/);
  });
});
