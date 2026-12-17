import { Steps } from '@var-ui/react';

export default function Preview() {
  return (
    <Steps current={1} orientation="horizontal" aria-label="Checkout progress">
      <Steps.Item>Choose a plan</Steps.Item>
      <Steps.Item>Enter billing details</Steps.Item>
      <Steps.Item>Confirm purchase</Steps.Item>
    </Steps>
  );
}
