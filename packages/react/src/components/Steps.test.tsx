import { describe, expect, it } from 'vite-plus/test';
import { render, screen } from '@testing-library/react';
import { Steps } from './Steps';

describe('Steps', () => {
  it('renders an ordered list of steps', () => {
    render(
      <Steps>
        <li>Install</li>
        <li>Import</li>
      </Steps>,
    );
    expect(screen.getByRole('list')).toBeTruthy();
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('derives each item status from current', () => {
    render(
      <Steps current={1}>
        <Steps.Item>Plan</Steps.Item>
        <Steps.Item>Billing</Steps.Item>
        <Steps.Item>Confirm</Steps.Item>
      </Steps>,
    );
    const [plan, billing, confirm] = screen.getAllByRole('listitem');
    expect(plan!.dataset.status).toBe('done');
    expect(billing!.dataset.status).toBe('current');
    expect(confirm!.dataset.status).toBe('upcoming');
    expect(billing!.getAttribute('aria-current')).toBe('step');
    expect(plan!.hasAttribute('aria-current')).toBe(false);
    expect(confirm!.hasAttribute('aria-current')).toBe(false);
  });

  it('names a done step with doneLabel for assistive tech', () => {
    render(
      <Steps current={1}>
        <Steps.Item doneLabel="Fertig">Plan</Steps.Item>
        <Steps.Item>Billing</Steps.Item>
      </Steps>,
    );
    const [plan, billing] = screen.getAllByRole('listitem');
    expect(plan!.textContent).toBe('Fertig: Plan');
    expect(billing!.textContent).toBe('Billing');
  });

  it("keeps an item's own status over current", () => {
    render(
      <Steps current={0}>
        <Steps.Item>Plan</Steps.Item>
        <Steps.Item status="done">Billing</Steps.Item>
      </Steps>,
    );
    expect(screen.getAllByRole('listitem')[1]!.dataset.status).toBe('done');
  });

  it('counts only Steps.Item children when deriving status', () => {
    render(
      <Steps current={1}>
        {null}
        <Steps.Item>Plan</Steps.Item>
        {false}
        <Steps.Item>Billing</Steps.Item>
      </Steps>,
    );
    expect(screen.getAllByRole('listitem').map((item) => item.dataset.status)).toEqual([
      'done',
      'current',
    ]);
  });

  it('leaves items without a status when current is not set', () => {
    render(
      <Steps>
        <Steps.Item>Plan</Steps.Item>
      </Steps>,
    );
    const item = screen.getByRole('listitem');
    expect(item.hasAttribute('data-status')).toBe(false);
    expect(item.hasAttribute('aria-current')).toBe(false);
  });

  it('exposes the orientation', () => {
    render(<Steps orientation="horizontal" aria-label="Progress" />);
    expect(screen.getByRole('list', { name: 'Progress' }).dataset.orientation).toBe('horizontal');
  });
});
