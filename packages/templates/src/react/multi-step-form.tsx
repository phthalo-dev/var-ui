/**
 * Multi-step form: account, workspace and review, with a step indicator and per-step validation.
 *
 * Each step is its own `Form`, so the browser's constraint validation (`required`, `type`,
 * `pattern`) checks only the fields on screen, shows each message on its field and focuses the
 * first invalid one; Next is that form's submit button. The values live in one state object, so
 * Back keeps what was typed and the review step reads them into a `DescriptionList`. It sits in an
 * `AppShell` with no nav slots (a padded main landmark) with the card centred; drop the body into
 * the app shell template to keep the navigation. `createWorkspace` stands in for your API.
 *
 * Scaffold it with `npx @var-ui/cli template multi-step-form src/MultiStepFormPage.tsx`.
 */
import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppShell,
  Button,
  Card,
  Center,
  DescriptionList,
  Form,
  Heading,
  HStack,
  RadioGroup,
  Stack,
  Steps,
  Text,
  TextField,
} from '@var-ui/react';

const STEPS = ['Account', 'Workspace', 'Review'] as const;

const TEAM_SIZES = [
  { value: 'solo', label: 'Just me' },
  { value: 'small', label: '2–10 people' },
  { value: 'large', label: '11 or more' },
];

type Values = { name: string; email: string; workspace: string; slug: string; teamSize: string };

const EMPTY: Values = { name: '', email: '', workspace: '', slug: '', teamSize: '' };

// Stands in for your API. Sends nothing.
async function createWorkspace(_values: Values): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, 800));
}

export default function MultiStepFormPage() {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Values>(EMPTY);
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // After Back or Next, move focus to the new step's heading so it is announced.
  useEffect(() => {
    if (moved.current) stepHeading.current?.focus();
  }, [step]);

  function go(to: number) {
    moved.current = true;
    setStep(to);
  }

  function set<K extends keyof Values>(key: K) {
    return (value: Values[K] | null) => setValues((prev) => ({ ...prev, [key]: value ?? '' }));
  }

  async function submit() {
    if (step < STEPS.length - 1) return go(step + 1);
    setPending(true);
    try {
      await createWorkspace(values);
      setDone(true);
    } finally {
      setPending(false);
    }
  }

  const teamSizeLabel = TEAM_SIZES.find((size) => size.value === values.teamSize)?.label;

  return (
    <AppShell contentPadding="xl">
      <Center>
        <Stack gap="lg">
          <Stack gap="xs">
            <Heading level={1} size="lg">
              Create your workspace
            </Heading>
            <Text tone="secondary">Three short steps and you are in.</Text>
          </Stack>
          <Steps aria-label="Progress">
            {STEPS.map((label, index) => (
              <li key={label} aria-current={index === step ? 'step' : undefined}>
                {label}
              </li>
            ))}
          </Steps>
          <Card>
            {done ? (
              <Alert tone="success" title="Workspace created" role="status">
                {values.workspace} is ready. We sent a welcome email to {values.email}.
              </Alert>
            ) : (
              <Form key={step} onSubmit={submit}>
                <Stack gap="lg">
                  <Heading level={2} size="md" ref={stepHeading} tabIndex={-1}>
                    {STEPS[step]}
                  </Heading>
                  {step === 0 ? (
                    <Stack gap="md">
                      <TextField
                        name="name"
                        label="Full name"
                        autoComplete="name"
                        required
                        value={values.name}
                        onValueChange={set('name')}
                      />
                      <TextField
                        name="email"
                        type="email"
                        label="Work email"
                        autoComplete="email"
                        required
                        value={values.email}
                        onValueChange={set('email')}
                      />
                    </Stack>
                  ) : null}
                  {step === 1 ? (
                    <Stack gap="md">
                      <TextField
                        name="workspace"
                        label="Workspace name"
                        required
                        value={values.workspace}
                        onValueChange={set('workspace')}
                      />
                      <TextField
                        name="slug"
                        label="Workspace URL"
                        description="Lowercase letters, digits and dashes, e.g. acme-design."
                        pattern="[a-z0-9]+(-[a-z0-9]+)*"
                        required
                        value={values.slug}
                        onValueChange={set('slug')}
                      />
                      <RadioGroup
                        name="teamSize"
                        label="Team size"
                        options={TEAM_SIZES}
                        required
                        value={values.teamSize || null}
                        onValueChange={set('teamSize')}
                      />
                    </Stack>
                  ) : null}
                  {step === 2 ? (
                    <DescriptionList
                      items={[
                        { id: 'name', label: 'Full name', value: values.name },
                        { id: 'email', label: 'Work email', value: values.email },
                        { id: 'workspace', label: 'Workspace', value: values.workspace },
                        { id: 'slug', label: 'URL', value: `acme.app/${values.slug}` },
                        { id: 'team', label: 'Team size', value: teamSizeLabel },
                      ]}
                    />
                  ) : null}
                  <HStack justify="between" gap="sm">
                    <Button type="button" disabled={step === 0} onClick={() => go(step - 1)}>
                      Back
                    </Button>
                    <Button type="submit" tone="accent" appearance="solid" loading={pending}>
                      {step === STEPS.length - 1 ? 'Create workspace' : 'Next'}
                    </Button>
                  </HStack>
                </Stack>
              </Form>
            )}
          </Card>
        </Stack>
      </Center>
    </AppShell>
  );
}
