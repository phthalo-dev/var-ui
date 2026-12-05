import { render } from '@testing-library/react';
import { createDesignTheme, defaultTheme } from '@var-ui/core';
import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import {
  animating,
  emulateMedia,
  finishAll,
  holdMotion,
  raf,
  releaseMotion,
} from '../test/browser';
import { renderUI } from '../test/render';
import { Dialog } from '../components/Dialog';
import { ProgressCircle } from '../components/ProgressCircle';
import { DesignSystemProvider } from '../DesignSystemProvider';

/** The finite animations and transitions running on `el` and its subtree. */
const running = (el: Element) =>
  el
    .getAnimations({ subtree: true })
    .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity);

const dialog = () => page.getByRole('dialog', { name: 'Motion' });
const openButton = () => page.getByRole('button', { name: 'Open' });
const doneButton = () => page.getByRole('button', { name: 'Done' });

/** A Dialog under `theme`, applied to the document as an app does. */
function renderDialog(theme: { className: string }) {
  // Only the theme under test may style the document.
  document.documentElement.removeAttribute('class');
  render(
    <DesignSystemProvider applyToDocument customTheme={theme}>
      <Dialog.Root>
        <Dialog.Trigger>
          <button type="button">Open</button>
        </Dialog.Trigger>
        <Dialog.Popup>
          <Dialog.Title>Motion</Dialog.Title>
          <Dialog.Close>
            <button type="button">Done</button>
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Root>
    </DesignSystemProvider>,
  );
}

/**
 * The Dialog animates in with no preference, then opens and closes with no motion once the user
 * asks for reduced motion. The first half proves the theme's motion is live, so the second half
 * cannot pass because motion was missing all along.
 */
async function expectMotionOnlyWithoutPreference() {
  holdMotion();
  await userEvent.click(openButton());
  await expect.element(dialog()).toBeVisible();
  // Held to ten minutes, a live transition is visible at once; 1s keeps the known failures quick.
  await animating(dialog().element(), 1000);
  await finishAll(dialog().element());
  await userEvent.click(doneButton());
  await finishAll(document.body);
  await expect.element(dialog()).not.toBeInTheDocument();

  releaseMotion();
  await emulateMedia({ reducedMotion: 'reduce' });
  await userEvent.click(openButton());
  await expect.element(dialog()).toBeVisible();
  await raf();
  expect(running(dialog().element())).toEqual([]);
  await userEvent.click(doneButton());
  // With no exit transition the dialog unmounts without waiting for one to end.
  await expect.element(dialog()).not.toBeInTheDocument();
}

describe('prefers-reduced-motion', () => {
  test('an indeterminate ProgressCircle spins, and stops under reduce', async () => {
    renderUI(<ProgressCircle label="Loading" />);
    const ring = page.getByRole('progressbar', { name: 'Loading' });
    await expect.element(ring).toBeVisible();
    expect(ring.element().getAnimations({ subtree: true }).length).toBeGreaterThan(0);

    await emulateMedia({ reducedMotion: 'reduce' });
    await raf();
    expect(ring.element().getAnimations({ subtree: true })).toEqual([]);
  });

  // Runs first: creating a runtime theme deletes live CSS rules, the default theme's tokens and the
  // Dialog's transition among them (typestyles#395).
  test('the default theme stops overlay motion', async () => {
    renderDialog(defaultTheme);
    await expectMotionOnlyWithoutPreference();
  });

  test.fails('a custom theme stops overlay motion (typestyles#395)', async () => {
    renderDialog(createDesignTheme({ name: 'c5-motion-custom', tokens: {} }));
    await expectMotionOnlyWithoutPreference();
  });

  test.fails('a fork of the default theme stops overlay motion (typestyles#395)', async () => {
    renderDialog(defaultTheme.override({ name: 'c5-motion-forked', tokens: {} }));
    await expectMotionOnlyWithoutPreference();
  });
});
