/**
 * AI chat template. Needs `DesignSystemProvider` and `IconProvider` at the app root
 * (see https://var-ui.dev/docs/getting-started). Replace the sample conversations and the
 * timer-driven `streaming` effect with your model's streamed response.
 */
import { useEffect, useState } from 'react';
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
  EmptyState,
  Heading,
  Icon,
  SideNav,
  TopNav,
  VisuallyHidden,
  type ChatToolCallItem,
} from '@var-ui/react';

type Message = {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  toolCalls?: ChatToolCallItem[];
};

type Conversation = {
  id: string;
  title: string;
  group: 'Today' | 'Previous 7 days';
  messages: Message[];
};

const sampleConversations: Conversation[] = [
  {
    id: 'release-notes',
    title: 'Draft the 4.2 release notes',
    group: 'Today',
    messages: [
      {
        id: 'm1',
        sender: 'user',
        text: 'Can you draft release notes for 4.2 from the merged pull requests?',
      },
      {
        id: 'm2',
        sender: 'assistant',
        text: 'I read the 18 pull requests merged since 4.1. Here is a draft: 4.2 adds scheduled exports, speeds up dashboard loading by about a third, and fixes the timezone bug in weekly reports.',
        toolCalls: [
          {
            name: 'search_pull_requests',
            status: 'complete',
            target: 'since:v4.1',
            duration: '1.2s',
          },
          { name: 'read_changelog', status: 'complete', target: 'CHANGELOG.md', duration: '0.3s' },
        ],
      },
      { id: 'm3', sender: 'user', text: 'Make the tone a little less formal.' },
      {
        id: 'm4',
        sender: 'assistant',
        text: 'Sure. 4.2 is here: schedule your exports, watch dashboards load faster, and say goodbye to that weekly-report timezone bug.',
      },
    ],
  },
  {
    id: 'churn',
    title: 'Why did churn go up in March?',
    group: 'Today',
    messages: [
      { id: 'm1', sender: 'user', text: 'Why did churn go up in March?' },
      {
        id: 'm2',
        sender: 'assistant',
        text: 'Most of the increase came from monthly plans that signed up during the February promotion and did not renew.',
        toolCalls: [
          {
            name: 'query_warehouse',
            status: 'complete',
            target: 'subscriptions',
            duration: '2.4s',
          },
        ],
      },
    ],
  },
  {
    id: 'onboarding-email',
    title: 'Onboarding email sequence',
    group: 'Previous 7 days',
    messages: [
      { id: 'm1', sender: 'user', text: 'Write a three-email onboarding sequence for new admins.' },
      {
        id: 'm2',
        sender: 'assistant',
        text: 'Email one welcomes them and links the setup checklist, email two shows how to invite the team, and email three introduces reports.',
      },
    ],
  },
  {
    id: 'sql-review',
    title: 'Review a slow SQL query',
    group: 'Previous 7 days',
    messages: [],
  },
];

const cannedReply: { text: string; toolCalls: ChatToolCallItem[] } = {
  text: 'I checked the project data. Three things stand out: usage is up 12% week over week, two accounts are close to their seat limit, and the weekly report job failed once on Tuesday. Want me to open a ticket for the failed job?',
  toolCalls: [
    { name: 'search_docs', target: 'project data' },
    { name: 'query_warehouse', target: 'usage_weekly' },
  ],
};

/** Ticks spent "running" the tool calls before the text starts streaming. */
const toolTicks = 8;
const words = cannedReply.text.split(/(\s+)/);

type Streaming = { conversationId: string; tick: number };

function streamedMessage(tick: number): Message {
  const status = tick < toolTicks ? 'running' : 'complete';
  return {
    id: 'streaming',
    sender: 'assistant',
    text: words.slice(0, Math.max(0, tick - toolTicks)).join(''),
    toolCalls: cannedReply.toolCalls.map((call) => ({ ...call, status })),
  };
}

let nextId = 0;
function newId(prefix: string): string {
  nextId += 1;
  return `${prefix}-${nextId}`;
}

export default function AiChatTemplate() {
  const [conversations, setConversations] = useState(sampleConversations);
  const [activeId, setActiveId] = useState(sampleConversations[0]!.id);
  const [draft, setDraft] = useState('');
  const [streaming, setStreaming] = useState<Streaming | null>(null);

  const active = conversations.find((conversation) => conversation.id === activeId)!;
  const isStreaming = streaming !== null;

  function append(conversationId: string, message: Message) {
    setConversations((current) =>
      current.map((conversation) =>
        conversation.id === conversationId
          ? { ...conversation, messages: [...conversation.messages, message] }
          : conversation,
      ),
    );
  }

  function finish(state: Streaming) {
    const message = streamedMessage(state.tick);
    append(state.conversationId, { ...message, id: newId('assistant') });
    setStreaming(null);
  }

  // Stands in for a streamed model response: one word per tick.
  useEffect(() => {
    if (!streaming) return;
    if (streaming.tick >= toolTicks + words.length) {
      finish(streaming);
      return;
    }
    const timer = setTimeout(() => setStreaming({ ...streaming, tick: streaming.tick + 1 }), 60);
    return () => clearTimeout(timer);
  }, [streaming]);

  function send(value: string) {
    const text = value.trim();
    if (!text || isStreaming) return;
    append(activeId, { id: newId('user'), sender: 'user', text });
    setDraft('');
    setStreaming({ conversationId: activeId, tick: 0 });
  }

  function startConversation() {
    const id = newId('conversation');
    setConversations((current) => [
      { id, title: 'New conversation', group: 'Today', messages: [] },
      ...current,
    ]);
    setActiveId(id);
  }

  const messages =
    streaming?.conversationId === activeId
      ? [...active.messages, streamedMessage(streaming.tick)]
      : active.messages;

  return (
    <AppShell
      topNav={
        <TopNav heading={<TopNav.Heading heading="Acme" headingHref="/" />}>
          <TopNav.Item label="Assistant" href="/assistant" selected />
          <TopNav.Item label="Projects" href="/projects" />
          <TopNav.Item label="Docs" href="/docs" />
        </TopNav>
      }
      sideNav={
        <SideNav
          label="Conversations"
          header={<SideNav.Heading heading="Assistant" subheading="Acme Inc." />}
          topContent={<Button onClick={startConversation}>New conversation</Button>}
        >
          {(['Today', 'Previous 7 days'] as const).map((group) => (
            <SideNav.Section key={group} title={group}>
              {conversations
                .filter((conversation) => conversation.group === group)
                .map((conversation) => (
                  <SideNav.Item
                    key={conversation.id}
                    label={conversation.title}
                    icon="page"
                    selected={conversation.id === activeId}
                    onClick={() => setActiveId(conversation.id)}
                  />
                ))}
            </SideNav.Section>
          ))}
        </SideNav>
      }
    >
      <Heading level={1}>
        <VisuallyHidden>{active.title}</VisuallyHidden>
      </Heading>
      {/* Fill the shell's main area so the composer stays docked at the bottom. */}
      <ChatLayout
        style={{ height: '100%' }}
        composer={
          <ChatComposer
            actions={
              <ChatSendButton
                streaming={isStreaming}
                disabled={!draft.trim()}
                onClick={() => send(draft)}
                onStop={() => streaming && finish(streaming)}
              />
            }
          >
            <ChatComposerInput
              aria-label="Message"
              placeholder="Ask the assistant…"
              value={draft}
              onValueChange={setDraft}
              onSubmit={send}
            />
          </ChatComposer>
        }
      >
        <ChatMessageList
          streaming={isStreaming}
          emptyState={
            <EmptyState
              icon={<Icon name="info" size="lg" />}
              title="Start the conversation"
              description="Ask about your projects, reports or docs."
              headingLevel={2}
            />
          }
        >
          {messages.map((message) => (
            <ChatMessage
              key={message.id}
              sender={message.sender}
              name={message.sender === 'user' ? 'You' : 'Assistant'}
              avatar={
                <Avatar name={message.sender === 'user' ? 'Ada Lovelace' : 'Assistant'} size="sm" />
              }
            >
              {message.toolCalls ? <ChatToolCalls calls={message.toolCalls} /> : null}
              {message.text ? <ChatMessageBubble>{message.text}</ChatMessageBubble> : null}
            </ChatMessage>
          ))}
        </ChatMessageList>
      </ChatLayout>
    </AppShell>
  );
}
