import { page, userEvent } from 'vite-plus/test/browser';
import { describe, expect, test } from 'vite-plus/test';
import { expectAccessible } from '../../test/a11y';
import { raf } from '../../test/browser';
import { renderUI } from '../../test/render';
import { ChatLayout } from './ChatLayout';
import { ChatMessage } from './ChatMessage';
import { ChatMessageList } from './ChatMessageList';

const log = () => page.getByRole('log');
/** The message area: the nearest scroller around the log (it has no role of its own). */
const scroller = () => {
  let el = log().element().parentElement!;
  while (!['auto', 'scroll'].includes(getComputedStyle(el).overflowY)) {
    el = el.parentElement!;
  }
  return el;
};
const jump = () => page.getByRole('button', { name: /^(Scroll to bottom|New messages)$/ });

/** Distance in px between the bottom of the content and the bottom of the message area. */
const fromBottom = () => {
  const el = scroller();
  return el.scrollHeight - el.scrollTop - el.clientHeight;
};

/** `count` messages of 80px each in a 320px-tall layout; the last one grows by `streamed` lines. */
function Chat({ count, streamed = 0 }: { count: number; streamed?: number }) {
  return (
    <ChatLayout maxHeight="320px" composer={<textarea aria-label="Message" />}>
      <ChatMessageList streaming={streamed > 0}>
        {Array.from({ length: count }, (_, i) => (
          <ChatMessage key={i} sender={i % 2 ? 'user' : 'assistant'}>
            <p style={{ height: 80, margin: 0 }}>Message {i + 1}</p>
            {i === count - 1
              ? Array.from({ length: streamed }, (_, j) => (
                  <p key={j} style={{ height: 40, margin: 0 }}>
                    Token line {j + 1}
                  </p>
                ))
              : null}
          </ChatMessage>
        ))}
      </ChatMessageList>
    </ChatLayout>
  );
}

/** Scroll the message area as a user would, and let the scroll event land. */
async function scrollMessagesTo(top: number) {
  scroller().scrollTo({ top, behavior: 'instant' });
  await raf();
}

describe('ChatLayout', () => {
  test('the message area scrolls above a composer that stays in place', async () => {
    renderUI(<Chat count={10} />);
    const composer = page.getByRole('textbox', { name: 'Message' });
    const before = composer.element().getBoundingClientRect().top;
    await scrollMessagesTo(200);
    expect(scroller().scrollTop).toBe(200);
    expect(composer.element().getBoundingClientRect().top).toBe(before);
    expect(scroller().getBoundingClientRect().bottom).toBeLessThanOrEqual(before);
    // Messages are clipped above the dock, so the composer still takes the pointer.
    const c = composer.element().getBoundingClientRect();
    expect(document.elementFromPoint(c.left + c.width / 2, c.top + c.height / 2)).toBe(
      composer.element(),
    );
    await expectAccessible(page.getByRole('log'));
  });

  test('opens on the latest message', async () => {
    renderUI(<Chat count={10} />);
    await expect.poll(fromBottom, { timeout: 1000 }).toBeLessThanOrEqual(1);
  });

  test('stays pinned to the bottom while the last message streams in', async () => {
    const { rerender } = renderUI(<Chat count={10} />);
    await scrollMessagesTo(scroller().scrollHeight);
    expect(fromBottom()).toBeLessThanOrEqual(1);

    for (let lines = 1; lines <= 4; lines += 1) {
      rerender(<Chat count={10} streamed={lines} />);
      await expect.element(page.getByText(`Token line ${lines}`)).toBeInTheDocument();
      await expect.poll(fromBottom, { timeout: 1000 }).toBeLessThanOrEqual(1);
    }
    rerender(<Chat count={11} />);
    await expect.poll(fromBottom).toBeLessThanOrEqual(1);
    await expect.element(jump()).not.toBeInTheDocument();
  });

  test('scrolling up shows a Scroll to bottom button, and it takes you back down', async () => {
    renderUI(<Chat count={10} />);
    await scrollMessagesTo(scroller().scrollHeight);
    await expect.element(jump()).not.toBeInTheDocument();

    await scrollMessagesTo(0);
    await expect.element(page.getByRole('button', { name: 'Scroll to bottom' })).toBeVisible();

    await userEvent.click(page.getByRole('button', { name: 'Scroll to bottom' }));
    await expect.poll(fromBottom).toBeLessThanOrEqual(1);
    await expect.element(jump()).not.toBeInTheDocument();
  });

  test('a message that arrives while scrolled up is flagged, not scrolled to', async () => {
    const { rerender } = renderUI(<Chat count={10} />);
    await scrollMessagesTo(scroller().scrollHeight);
    await scrollMessagesTo(100);

    rerender(<Chat count={11} />);
    await expect.element(page.getByRole('button', { name: 'New messages' })).toBeVisible();
    expect(scroller().scrollTop).toBe(100);

    await userEvent.click(page.getByRole('button', { name: 'New messages' }));
    await expect.poll(fromBottom).toBeLessThanOrEqual(1);
    await expect.element(page.getByText('Message 11')).toBeVisible();
    await expect.element(jump()).not.toBeInTheDocument();
  });

  test('a reply that streams in while scrolled up does not move the reader', async () => {
    const { rerender } = renderUI(<Chat count={10} />);
    await scrollMessagesTo(scroller().scrollHeight);
    await scrollMessagesTo(100);

    for (let lines = 1; lines <= 3; lines += 1) {
      rerender(<Chat count={10} streamed={lines} />);
      await expect.element(page.getByText(`Token line ${lines}`)).toBeInTheDocument();
    }
    await expect.element(page.getByRole('button', { name: 'New messages' })).toBeVisible();
    expect(scroller().scrollTop).toBe(100);
  });

  test('scrolling back to the bottom by hand hides the button', async () => {
    renderUI(<Chat count={10} />);
    await scrollMessagesTo(scroller().scrollHeight);
    await scrollMessagesTo(0);
    await expect.element(jump()).toBeVisible();
    await scrollMessagesTo(scroller().scrollHeight);
    await expect.element(jump()).not.toBeInTheDocument();
  });
});
