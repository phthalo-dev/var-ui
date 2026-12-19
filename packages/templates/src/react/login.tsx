/**
 * Login: a centred sign-in card with email, password, remember me and single sign-on.
 *
 * No app chrome: an `AppShell` with no nav slots is just a padded main landmark that fills the
 * viewport, and `Center` puts the card in the middle of it. `Form` runs the browser's constraint
 * validation (`required`, `type="email"`) plus the password's `validate` rule, shows each message
 * on its field and focuses the first invalid one. `signIn` stands in for your API: swap it for a
 * real request and map its field errors into `errors`.
 *
 * Scaffold it with `npx @var-ui/cli template login src/LoginPage.tsx`.
 */
import { useState } from 'react';
import {
  Alert,
  AppShell,
  Button,
  Card,
  Center,
  Checkbox,
  Divider,
  Form,
  HStack,
  Link,
  PasswordInput,
  Stack,
  Text,
  TextField,
} from '@var-ui/react';

const LOCKED = 'locked@example.com';

// Stands in for your API: resolves with field errors keyed by input name. Sends nothing.
async function signIn(data: FormData): Promise<Record<string, string>> {
  await new Promise((resolve) => setTimeout(resolve, 800));
  return data.get('email') === LOCKED
    ? { email: 'This account is locked. Reset your password to unlock it.' }
    : {};
}

export default function LoginPage() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [signedInAs, setSignedInAs] = useState<string | null>(null);

  async function onSubmit(_event: unknown, data: FormData) {
    setPending(true);
    setSignedInAs(null);
    try {
      const result = await signIn(data);
      setErrors(result);
      const email = data.get('email');
      if (Object.keys(result).length === 0 && typeof email === 'string') setSignedInAs(email);
    } finally {
      setPending(false);
    }
  }

  function clearError(name: string) {
    setErrors(({ [name]: _cleared, ...rest }) => rest);
  }

  return (
    <AppShell contentPadding="xl">
      <Center>
        <Card title="Sign in to Acme" headingLevel={1} description="Welcome back.">
          <Stack gap="lg">
            {signedInAs ? (
              <Alert tone="success" title="Signed in" role="status">
                You are signed in as {signedInAs}.
              </Alert>
            ) : null}
            <Form
              errors={errors}
              onSubmit={onSubmit}
              onError={() => setErrors({ form: 'Something went wrong. Try again.' })}
            >
              <Stack gap="md">
                <TextField
                  name="email"
                  type="email"
                  label="Email"
                  autoComplete="email"
                  required
                  errorMessage={errors.email}
                  onChange={() => clearError('email')}
                />
                <PasswordInput
                  name="password"
                  label="Password"
                  autoComplete="current-password"
                  required
                  validate={(value) =>
                    value.length > 0 && value.length < 8 ? 'Use at least 8 characters.' : null
                  }
                />
                <HStack justify="between" align="center" gap="md" wrap>
                  <Checkbox name="remember">Remember me</Checkbox>
                  <Link href="#" size="sm">
                    Forgot password?
                  </Link>
                </HStack>
                {errors.form ? (
                  <Alert tone="danger" role="alert">
                    {errors.form}
                  </Alert>
                ) : null}
                <Button type="submit" tone="accent" appearance="solid" loading={pending}>
                  Sign in
                </Button>
              </Stack>
            </Form>
            <Divider />
            <Stack gap="sm">
              <Button appearance="outline">Continue with Google</Button>
              <Button appearance="outline">Continue with GitHub</Button>
              <Button appearance="outline">Continue with SAML SSO</Button>
            </Stack>
            <Text size="sm" tone="secondary">
              New to Acme? <Link href="#">Create an account</Link>
            </Text>
          </Stack>
        </Card>
      </Center>
    </AppShell>
  );
}
