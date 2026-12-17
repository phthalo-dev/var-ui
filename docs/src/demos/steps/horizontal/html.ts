import { steps, visuallyHidden } from '@var-ui/core';
import { mergeProps } from '../../../lib/mergeProps';
import { serializeHtmlTag } from '../../serializeHtml';

export function render(): string {
  const hidden = serializeHtmlTag('span', mergeProps(visuallyHidden()), 'Completed: ');
  return serializeHtmlTag(
    'ol',
    { ...mergeProps(steps({ orientation: 'horizontal' }).root), 'aria-label': 'Checkout progress' },
    `<li data-status="done">${hidden}Choose a plan</li>` +
      '<li data-status="current" aria-current="step">Enter billing details</li>' +
      '<li data-status="upcoming">Confirm purchase</li>',
  );
}
