/**
 * Login template. Needs `DesignSystemProvider` and `IconProvider` at the app root
 * (see https://var-ui.dev/docs/getting-started). Replace `signIn` with a call to your auth
 * API and the links with your own routes.
 */
import { useState } from 'react';
import { designTokens } from '@var-ui/core';
import {
  Button,
  Card,
  Center,
  Checkbox,
  Form,
  HStack,
  Link,
  PasswordInput,
  Stack,
  Text,
  TextField,
} from '@var-ui/react';

/** Stands in for your auth API: resolves with field errors keyed by input name. */
async function signIn(data: FormData): Promise<Record<string, string>> {
  await new Promise((resolve) => setTimeout(resolve, 800));
  return data.get('password') === 'wrong'
    ? { password: 'That email and password do not match' }
    : {};
}

export default function LoginTemplate() {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);

  async function onSubmit(_event: unknown, data: FormData) {
    setPending(true);
    try {
      setErrors(await signIn(data));
    } finally {
      setPending(false);
    }
  }

  return (
    <Center style={{ minBlockSize: '100dvh', padding: designTokens.space.lg.var }}>
      <Card
        title="Sign in to Acme"
        headingLevel={1}
        description="Welcome back. Enter your details to continue."
        style={{ inlineSize: `min(100%, ${designTokens.size.panel.lg.var})` }}
      >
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
              onChange={() => setErrors(({ email: _cleared, ...rest }) => rest)}
            />
            <PasswordInput
              name="password"
              label="Password"
              autoComplete="current-password"
              required
              errorMessage={errors.password}
              onChange={() => setErrors(({ password: _cleared, ...rest }) => rest)}
            />
            <HStack justify="between" gap="sm" wrap>
              <Checkbox name="remember" defaultChecked>
                Remember me
              </Checkbox>
              <Link href="/forgot-password" size="sm">
                Forgot password?
              </Link>
            </HStack>
            {errors.form ? (
              <Text tone="danger" role="alert">
                {errors.form}
              </Text>
            ) : null}
            <Button type="submit" tone="accent" appearance="solid" loading={pending}>
              Sign in
            </Button>
            <Text size="sm" tone="secondary">
              New to Acme? <Link href="/sign-up">Create an account</Link>
            </Text>
          </Stack>
        </Form>
      </Card>
    </Center>
  );
}
