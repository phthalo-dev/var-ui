/**
 * AI chat: a conversation list, message bubbles, tool calls and a composer that streams a reply.
 *
 * The side nav lists the conversations, so on phones they move into the mobile drawer with the
 * rest of the navigation. The main area is a `ChatLayout`: the message list scrolls above the
 * composer dock. Sending a message appends it and "streams" a canned assistant reply word by word
 * after a tool call; the send button turns into a stop button while the reply streams. Swap the
 * timer in `send` for your model's streaming API.
 *
 * Scaffold it with `npx @var-ui/cli template ai-chat src/AiChatPage.tsx`.
 */
import { useEffect, useRef, useState } from 'react';
import {
  AppShell,
  Avatar,
  Button,
  ChatComposer,
  ChatComposerInput,
  ChatLayout,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
  ChatSendButton,
  ChatToolCalls,
  type ChatToolCallItem,
  Heading,
  HStack,
  MobileNav,
  SideNav,
  Text,
  TopNav,
  VisuallyHidden,
} from '@var-ui/react';

type Message = {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  toolCalls?: ChatToolCallItem[];
};

const CONVERSATIONS = [
  { group: 'Today', id: 'signups', title: 'Weekly signups summary' },
  { group: 'Today', id: 'pricing', title: 'Pricing page copy' },
  { group: 'Previous 7 days', id: 'incident', title: 'Incident report draft' },
  { group: 'Previous 7 days', id: 'onboarding', title: 'Onboarding email ideas' },
];

const SEED: Record<string, Message[]> = {
  signups: [
    { id: 's1', sender: 'user', text: 'Summarise last week’s signups and flag anything unusual.' },
    {
      id: 's2',
      sender: 'assistant',
      toolCalls: [
        { name: 'query_database', status: 'complete', target: 'signups', duration: '0.8s' },
        { name: 'compare_periods', status: 'complete', duration: '0.2s' },
      ],
      text: '412 signups last week, up 9% on the week before. Most came from the pricing page. One thing stands out: 38 signups from a single domain on Thursday, which looks like a team trial rather than spam.',
    },
  ],
  pricing: [{ id: 'p1', sender: 'user', text: 'Rewrite the Pro plan blurb in two sentences.' }],
};

const REPLY =
  'Here is what I found. Three teams asked about SSO this week, and two of them are on the Pro plan. I would mention SSO on the pricing page and offer those teams a call.';

export default function AiChatPage() {
  const [conversation, setConversation] = useState('signups');
  const [threads, setThreads] = useState(SEED);
  const [draft, setDraft] = useState('');
  const [streamed, setStreamed] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const messages = threads[conversation] ?? [];
  const title = CONVERSATIONS.find((item) => item.id === conversation)?.title ?? 'New chat';
  const streaming = streamed !== null;

  useEffect(() => () => clearInterval(timer.current), []);

  function append(message: Omit<Message, 'id'>) {
    setThreads((prev) => {
      const thread = prev[conversation] ?? [];
      return { ...prev, [conversation]: [...thread, { ...message, id: `m${thread.length}` }] };
    });
  }

  function finish(text: string) {
    clearInterval(timer.current);
    setStreamed(null);
    append({
      sender: 'assistant',
      text,
      toolCalls: [{ name: 'search_workspace', status: 'complete' }],
    });
  }

  function send(text: string) {
    if (streaming || !text.trim()) return;
    append({ sender: 'user', text: text.trim() });
    setDraft('');
    setStreamed('');
    const words = REPLY.split(' ');
    // A few silent ticks first, while the tool call shows as running.
    let count = -8;
    timer.current = setInterval(() => {
      count += 1;
      if (count <= 0) return;
      const partial = words.slice(0, count).join(' ');
      if (count >= words.length) finish(partial);
      else setStreamed(partial);
    }, 80);
  }

  const sections = ['Today', 'Previous 7 days'].map((group) => (
    <SideNav.Section key={group} title={group}>
      {CONVERSATIONS.filter((item) => item.group === group).map((item) => (
        <SideNav.Item
          key={item.id}
          label={item.title}
          selected={conversation === item.id}
          onClick={() => !streaming && setConversation(item.id)}
        />
      ))}
    </SideNav.Section>
  ));

  return (
    <AppShell
      topNav={
        <TopNav
          heading={<TopNav.Heading heading="Acme" headingHref="/" />}
          endContent={
            <HStack gap="sm" align="center">
              <MobileNav.Toggle />
              <Avatar name="Jamie Rivera" size="sm" />
            </HStack>
          }
        >
          <TopNav.Item label="Assistant" href="#" selected />
          <TopNav.Item label="Docs" href="#" />
        </TopNav>
      }
      sideNav={
        <SideNav
          header={<SideNav.Heading heading="Conversations" />}
          topContent={
            <Button size="sm" disabled={streaming} onClick={() => setConversation('new')}>
              New chat
            </Button>
          }
        >
          {sections}
        </SideNav>
      }
      mobileNav={<MobileNav header="Conversations">{sections}</MobileNav>}
    >
      <VisuallyHidden>
        <Heading level={1}>{title}</Heading>
      </VisuallyHidden>
      <ChatLayout
        maxHeight="100%"
        composer={
          <ChatComposer
            actions={
              <ChatSendButton
                streaming={streaming}
                disabled={!draft.trim()}
                onClick={() => send(draft)}
                onStop={() => finish(streamed ?? '')}
              />
            }
          >
            <ChatComposerInput
              value={draft}
              onValueChange={setDraft}
              onSubmit={send}
              placeholder="Ask about your workspace…"
            />
          </ChatComposer>
        }
      >
        <ChatMessageList
          streaming={streaming}
          emptyState={
            <Text tone="secondary">Ask anything about your workspace to get started.</Text>
          }
        >
          {messages.map((message) => (
            <ChatMessage
              key={message.id}
              sender={message.sender}
              name={message.sender === 'assistant' ? 'Acme AI' : 'You'}
              avatar={
                <Avatar
                  name={message.sender === 'assistant' ? 'Acme AI' : 'Jamie Rivera'}
                  size="sm"
                />
              }
            >
              {message.toolCalls ? <ChatToolCalls calls={message.toolCalls} /> : null}
              <ChatMessageBubble>{message.text}</ChatMessageBubble>
            </ChatMessage>
          ))}
          {streaming ? (
            <ChatMessage
              sender="assistant"
              name="Acme AI"
              avatar={<Avatar name="Acme AI" size="sm" />}
            >
              <ChatToolCalls
                calls={[{ name: 'search_workspace', status: streamed ? 'complete' : 'running' }]}
              />
              {streamed ? <ChatMessageBubble>{streamed}</ChatMessageBubble> : null}
            </ChatMessage>
          ) : null}
        </ChatMessageList>
      </ChatLayout>
    </AppShell>
  );
}
