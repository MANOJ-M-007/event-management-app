import {
  Anchor,
  Button,
  Paper,
  PasswordInput,
  SegmentedControl,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { schemaResolver, useForm } from '@mantine/form';
import { notifications } from '@mantine/notifications';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router';
import { SignupSchema, type SignupInput } from '@event-app/shared';
import { ApiError } from '../api/client';
import { useAuth } from '../context/auth-context';
import { errorMessage } from '../lib/error-messages';
import { safeRedirect } from './LoginPage';

export function SignupPage() {
  const { user, signup } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const form = useForm<SignupInput>({
    initialValues: { name: '', email: '', password: '', role: 'ATTENDEE' },
    validate: schemaResolver(SignupSchema, { sync: true }),
  });

  if (user) return <Navigate to={safeRedirect(params.get('redirect'), user)} replace />;

  const handleSubmit = form.onSubmit(async (values) => {
    try {
      const created = await signup(values);
      notifications.show({
        color: 'green',
        message: `Welcome, ${created.name}. Your account is ready.`,
      });
      navigate(safeRedirect(params.get('redirect'), created), { replace: true });
    } catch (err) {
      form.setErrors(
        err instanceof ApiError && err.fields ? err.fields : { email: errorMessage(err) },
      );
    }
  });

  return (
    <Stack maw={420} mx="auto" mt="xl">
      <Title order={1} ta="center">
        Create an account
      </Title>
      <Paper withBorder radius="md" p="lg">
        <form onSubmit={handleSubmit} noValidate>
          <Stack>
            <Stack gap={4}>
              <Text size="sm" fw={500}>
                I want to
              </Text>
              <SegmentedControl
                fullWidth
                data={[
                  { label: 'Attend events', value: 'ATTENDEE' },
                  { label: 'Organize events', value: 'ORGANIZER' },
                ]}
                {...form.getInputProps('role')}
              />
            </Stack>
            <TextInput label="Name" autoComplete="name" {...form.getInputProps('name')} />
            <TextInput
              label="Email"
              type="email"
              autoComplete="email"
              {...form.getInputProps('email')}
            />
            <PasswordInput
              label="Password"
              description="At least 8 characters"
              autoComplete="new-password"
              {...form.getInputProps('password')}
            />
            <Button type="submit" loading={form.submitting} fullWidth>
              Create account
            </Button>
          </Stack>
        </form>
      </Paper>
      <Text ta="center" size="sm">
        Already have an account?{' '}
        <Anchor component={Link} to="/login">
          Log in
        </Anchor>
      </Text>
    </Stack>
  );
}
