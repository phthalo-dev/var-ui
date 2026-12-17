import type { DemoSnippets } from '../../types';

export const snippets = {
  react: `import { Steps } from '@var-ui/react';

<Steps current={1} orientation="horizontal" aria-label="Checkout progress">
  <Steps.Item>Choose a plan</Steps.Item>
  <Steps.Item>Enter billing details</Steps.Item>
  <Steps.Item>Confirm purchase</Steps.Item>
</Steps>`,
  astro: `---
import { Steps, StepsItem } from '@var-ui/astro';
---
<Steps orientation="horizontal" aria-label="Checkout progress">
  <StepsItem status="done">Choose a plan</StepsItem>
  <StepsItem status="current">Enter billing details</StepsItem>
  <StepsItem status="upcoming">Confirm purchase</StepsItem>
</Steps>`,
  html: `<ol data-orientation="horizontal" class="var-ui-steps" aria-label="Checkout progress">
  <li data-status="done"><span class="var-ui-visually-hidden">Completed: </span>Choose a plan</li>
  <li data-status="current" aria-current="step">Enter billing details</li>
  <li data-status="upcoming">Confirm purchase</li>
</ol>`,
} satisfies DemoSnippets;
