import {
  Alert,
  Anchor,
  Button,
  Paper,
  PasswordInput,
  Stack,
  Table,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { LoginSchema, type LoginInput, type PublicUser } from '@event-app/shared';
import { ApiError } from '../api/client';
import { useAuth } from '../context/auth-context';
import { errorMessage } from '../lib/error-messages';

const DEMO_ACCOUNTS = [
  { email: 'asha@demo.test', role: 'Organizer' },
  { email: 'rahul@demo.test', role: 'Organizer' },
  { email: 'priya@demo.test', role: 'Attendee' },
  { email: 'arjun@demo.test', role: 'Attendee' },
];
const DEMO_PASSWORD = 'Password123!';

/** Only allow redirects to our own pages (never to another site). */
export function safeRedirect(target: string | null, user: PublicUser): string {
  if (target && target.startsWith('/') && !target.startsWith('//')) return target;
  return user.role === 'ORGANIZER' ? '/organizer' : '/';
}

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const form = useForm<LoginInput>({
    initialValues: { email: '', password: '' },
    validate: schemaResolver(LoginSchema, { sync: true }),
  });

  if (user) return <Navigate to={safeRedirect(params.get('redirect'), user)} replace />;

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      const signedIn = await login(values);
      notifications.show({ color: 'green', message: `Welcome back, ${signedIn.name}.` });
      navigate(safeRedirect(params.get('redirect'), signedIn), { replace: true });
    } catch (err) {
      form.setErrors(
        err instanceof ApiError && err.fields ? err.fields : { password: errorMessage(err) },
      );
    }
  });

  return (
    <Stack maw={420} mx="auto" mt="xl">
      <Title order={1} ta="center">
        Log in
      </Title>
      <Paper withBorder radius="md" p="lg">
        <form onSubmit={handleSubmit} noValidate>
          <Stack>
            <TextInput
              label="Email"
              type="email"
              autoComplete="email"
              {...form.getInputProps('email')}
            />
            <PasswordInput
              label="Password"
              autoComplete="current-password"
              {...form.getInputProps('password')}
            />
            <Button type="submit" loading={form.submitting} fullWidth>
              Log in
            </Button>
          </Stack>
        </form>
      </Paper>
      <Text ta="center" size="sm">
        New here?{' '}
        <Anchor component={Link} to={`/signup${params.toString() ? `?${params}` : ''}`}>
          Create an account
        </Anchor>
      </Text>

      <Alert variant="light" title="Demo accounts" mt="md">
        <Text size="sm" mb="xs">
          Password for all: <code>{DEMO_PASSWORD}</code>. Click one to fill the form.
        </Text>
        <Table>
          <Table.Tbody>
            {DEMO_ACCOUNTS.map((a) => (
              <Table.Tr key={a.email}>
                <Table.Td>
                  <Anchor
                    component="button"
                    type="button"
                    size="sm"
                    onClick={() => form.setValues({ email: a.email, password: DEMO_PASSWORD })}
                  >
                    {a.email}
                  </Anchor>
                </Table.Td>
                <Table.Td>
                  <Text size="sm" c="dimmed">
                    {a.role}
                  </Text>
                </Table.Td>
              </Table.Tr>
            ))}
          </Table.Tbody>
        </Table>
      </Alert>
    </Stack>
  );
}
