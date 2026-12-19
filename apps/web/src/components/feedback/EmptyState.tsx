import type { ReactNode } from 'react';
import { Paper, Stack, Text, ThemeIcon, Title } from '@mantine/core';

export function EmptyState(props: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Paper withBorder radius="md" p="xl">
      <Stack align="center" gap="xs" ta="center">
        <ThemeIcon size={48} radius="xl" variant="light" color="gray">
          {props.icon}
        </ThemeIcon>
        <Title order={3} size="h4">
          {props.title}
        </Title>
        <Text c="dimmed" maw={420}>
          {props.description}
        </Text>
        {props.action}
      </Stack>
    </Paper>
  );
}
