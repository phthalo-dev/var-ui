import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { Divider } from './Divider';
import { Section } from './Section';

describe('Divider', () => {
  it('exposes aria-orientation when vertical', () => {
    render(<Divider orientation="vertical" />);
    const hr = document.querySelector('hr') as HTMLHRElement;
    expect(hr.getAttribute('aria-orientation')).toBe('vertical');
  });
});

describe('Section', () => {
  it('renders a section element with an optional heading', () => {
    render(<Section title="Forms">body</Section>);
    expect(screen.getByRole('heading', { name: 'Forms' })).toBeTruthy();
  });
});
