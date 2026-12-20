/**
 * Multi-step form template. Needs `DesignSystemProvider` and `IconProvider` at the app root
 * (see https://var-ui.dev/docs/getting-started). Replace the fields, the option lists and the
 * simulated submit in the effect with your own data and API call.
 */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  AppShell,
  Button,
  Card,
  DescriptionList,
  EmptyState,
  Form,
  Grid,
  HStack,
  Heading,
  Icon,
  RadioGroup,
  Select,
  SideNav,
  Stack,
  Steps,
  Text,
  TextField,
  TopNav,
} from '@var-ui/react';

const steps = [
  { title: 'Details', description: 'Name and describe the project.' },
  { title: 'Team and plan', description: 'Who owns it and what it costs.' },
  { title: 'Settings', description: 'Where it runs and who can see it.' },
  { title: 'Review', description: 'Check everything, then create.' },
];

const teams = [
  { value: 'platform', label: 'Platform' },
  { value: 'growth', label: 'Growth' },
  { value: 'design', label: 'Design systems' },
];

const plans = [
  { value: 'free', label: 'Free: up to 3 members' },
  { value: 'team', label: 'Team: $12 per member a month' },
  { value: 'enterprise', label: 'Enterprise: custom pricing' },
];

const regions = [
  { value: 'us-east', label: 'US East (Virginia)' },
  { value: 'eu-west', label: 'EU West (Ireland)' },
  { value: 'ap-south', label: 'Asia Pacific (Mumbai)' },
];

const visibilities = [
  { value: 'private', label: 'Private: only invited members' },
  { value: 'internal', label: 'Internal: everyone at Acme' },
  { value: 'public', label: 'Public: anyone with the link' },
];

type Values = {
  name: string;
  key: string;
  description: string;
  team: string | null;
  plan: string | null;
  region: string | null;
  visibility: string | null;
  invite: string;
};

const initialValues: Values = {
  name: '',
  key: '',
  description: '',
  team: null,
  plan: 'team',
  region: null,
  visibility: 'private',
  invite: '',
};

function labelOf(options: { value: string; label: string }[], value: string | null): string {
  return options.find((option) => option.value === value)?.label ?? 'Not set';
}

export default function MultiStepFormTemplate() {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Values>(initialValues);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const moved = useRef(false);

  // After Next, Back or Edit the old step's controls are gone: move focus into the new step.
  useEffect(() => {
    if (!moved.current) return;
    formRef.current
      ?.querySelector<HTMLElement>(
        'input:not([type="hidden"]):not([aria-hidden] *), button:not([aria-hidden] *)',
      )
      ?.focus();
  }, [step]);

  function goTo(next: number) {
    moved.current = true;
    setStep(next);
  }

  // Stands in for your API call.
  useEffect(() => {
    if (!submitting) return;
    const timer = setTimeout(() => {
      setSubmitting(false);
      setCreated(true);
    }, 1200);
    return () => clearTimeout(timer);
  }, [submitting]);

  function set<K extends keyof Values>(key: K) {
    return (value: Values[K]) => setValues((current) => ({ ...current, [key]: value }));
  }

  function startOver() {
    setValues(initialValues);
    moved.current = false;
    setStep(0);
    setCreated(false);
  }

  const isReview = step === steps.length - 1;

  return (
    <AppShell
      contentPadding="lg"
      topNav={
        <TopNav heading={<TopNav.Heading heading="Acme" headingHref="/" />}>
          <TopNav.Item label="Projects" href="/projects" selected />
          <TopNav.Item label="Reports" href="/reports" />
          <TopNav.Item label="Docs" href="/docs" />
        </TopNav>
      }
      sideNav={
        <SideNav
          collapsible
          header={<SideNav.Heading heading="Workspace" subheading="Acme Inc." />}
        >
          <SideNav.Section title="Projects">
            <SideNav.Item label="All projects" href="/projects" icon="component" selected />
            <SideNav.Item label="Starred" href="/projects/starred" icon="star" />
            <SideNav.Item label="Recent" href="/projects/recent" icon="clock" />
          </SideNav.Section>
          <SideNav.Section title="Workspace">
            <SideNav.Item label="Settings" href="/settings" icon="wrench" />
          </SideNav.Section>
        </SideNav>
      }
    >
      <Stack gap="lg">
        <Stack gap="xxs">
          <Heading level={1}>Create a project</Heading>
          <Text tone="secondary">
            {created
              ? 'Your project is ready.'
              : `Step ${step + 1} of ${steps.length}: ${steps[step]!.title}`}
          </Text>
        </Stack>

        {created ? (
          <Card>
            <EmptyState
              icon={<Icon name="success" size="lg" />}
              title={`${values.name} is ready`}
              description="We created the project and sent the invitations."
              headingLevel={2}
              action={
                <HStack gap="sm" justify="center" wrap>
                  <Button tone="accent" href="/projects">
                    Go to projects
                  </Button>
                  <Button onClick={startOver}>Create another</Button>
                </HStack>
              }
            />
          </Card>
        ) : (
          <Grid columns={{ base: 1, md: 2 }} gap="lg">
            <Card title="Progress" headingLevel={2}>
              <Steps aria-label="Progress">
                {steps.map((item, index) => (
                  <li key={item.title} aria-current={index === step ? 'step' : undefined}>
                    <Stack gap="xxs">
                      <Text
                        as="span"
                        weight={index === step ? 'semibold' : 'normal'}
                        tone={index > step ? 'secondary' : 'primary'}
                      >
                        {item.title}
                      </Text>
                      <Text as="span" size="sm" tone="secondary">
                        {item.description}
                      </Text>
                    </Stack>
                  </li>
                ))}
              </Steps>
            </Card>

            <Card
              title={steps[step]!.title}
              description={steps[step]!.description}
              headingLevel={2}
            >
              {/* One Form per step: Next runs native validation on this step's fields only. */}
              <Form
                key={step}
                ref={formRef}
                aria-label={steps[step]!.title}
                onSubmit={() => (isReview ? setSubmitting(true) : goTo(step + 1))}
              >
                <Stack gap="lg">
                  {step === 0 ? (
                    <Stack gap="md">
                      <TextField
                        name="name"
                        label="Project name"
                        required
                        value={values.name}
                        onValueChange={set('name')}
                      />
                      <TextField
                        name="key"
                        label="Project key"
                        description="Lowercase letters, digits and dashes. Used in URLs."
                        required
                        validate={(value) =>
                          value && !/^[a-z0-9-]+$/.test(value)
                            ? 'Use lowercase letters, digits and dashes only.'
                            : null
                        }
                        value={values.key}
                        onValueChange={set('key')}
                      />
                      <TextField
                        name="description"
                        label="Description"
                        description="Optional."
                        value={values.description}
                        onValueChange={set('description')}
                      />
                    </Stack>
                  ) : null}

                  {step === 1 ? (
                    <Stack gap="md">
                      <Select
                        name="team"
                        label="Owning team"
                        placeholder="Choose a team…"
                        options={teams}
                        required
                        value={values.team}
                        onValueChange={set('team')}
                      />
                      <RadioGroup
                        name="plan"
                        label="Plan"
                        options={plans}
                        required
                        value={values.plan}
                        onValueChange={set('plan')}
                      />
                    </Stack>
                  ) : null}

                  {step === 2 ? (
                    <Stack gap="md">
                      <Select
                        name="region"
                        label="Region"
                        placeholder="Choose a region…"
                        options={regions}
                        required
                        value={values.region}
                        onValueChange={set('region')}
                      />
                      <RadioGroup
                        name="visibility"
                        label="Visibility"
                        options={visibilities}
                        required
                        value={values.visibility}
                        onValueChange={set('visibility')}
                      />
                      <TextField
                        name="invite"
                        type="email"
                        label="Invite a teammate"
                        description="Optional. You can invite more people later."
                        value={values.invite}
                        onValueChange={set('invite')}
                      />
                    </Stack>
                  ) : null}

                  {isReview ? (
                    <Stack gap="lg">
                      <ReviewSection title="Details" onEdit={() => goTo(0)}>
                        <DescriptionList.Item label="Name">{values.name}</DescriptionList.Item>
                        <DescriptionList.Item label="Key">{values.key}</DescriptionList.Item>
                        <DescriptionList.Item label="Description">
                          {values.description || 'None'}
                        </DescriptionList.Item>
                      </ReviewSection>
                      <ReviewSection title="Team and plan" onEdit={() => goTo(1)}>
                        <DescriptionList.Item label="Team">
                          {labelOf(teams, values.team)}
                        </DescriptionList.Item>
                        <DescriptionList.Item label="Plan">
                          {labelOf(plans, values.plan)}
                        </DescriptionList.Item>
                      </ReviewSection>
                      <ReviewSection title="Settings" onEdit={() => goTo(2)}>
                        <DescriptionList.Item label="Region">
                          {labelOf(regions, values.region)}
                        </DescriptionList.Item>
                        <DescriptionList.Item label="Visibility">
                          {labelOf(visibilities, values.visibility)}
                        </DescriptionList.Item>
                        <DescriptionList.Item label="Invite">
                          {values.invite || 'Nobody yet'}
                        </DescriptionList.Item>
                      </ReviewSection>
                    </Stack>
                  ) : null}

                  <HStack justify="between">
                    <Button
                      type="button"
                      disabled={step === 0 || submitting}
                      onClick={() => goTo(step - 1)}
                    >
                      Back
                    </Button>
                    <Button type="submit" tone="accent" loading={submitting}>
                      {isReview ? 'Create project' : 'Next'}
                    </Button>
                  </HStack>
                </Stack>
              </Form>
            </Card>
          </Grid>
        )}
      </Stack>
    </AppShell>
  );
}

function ReviewSection({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: ReactNode;
}) {
  return (
    <Stack gap="sm">
      <HStack justify="between">
        <Heading level={3} size="sm">
          {title}
        </Heading>
        <Button
          type="button"
          size="sm"
          appearance="ghost"
          tone="accent"
          aria-label={`Edit ${title.toLowerCase()}`}
          onClick={onEdit}
        >
          Edit
        </Button>
      </HStack>
      <DescriptionList aria-label={title}>{children}</DescriptionList>
    </Stack>
  );
}
