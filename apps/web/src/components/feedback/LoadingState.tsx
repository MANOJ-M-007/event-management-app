import { Card, SimpleGrid, Skeleton, Stack } from '@mantine/core';

/** Placeholder shapes while data loads, so the layout doesn't jump. */
export function LoadingCards({ count = 6 }: { count?: number }) {
  return (
    <SimpleGrid cols={{ base: 1, sm: 2, lg: 3 }} aria-busy="true" aria-label="Loading">
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} withBorder radius="md" padding="lg">
          <Skeleton height={14} width="30%" mb="md" />
          <Skeleton height={22} width="80%" mb="sm" />
          <Skeleton height={12} width="60%" mb={6} />
          <Skeleton height={12} width="50%" mb="lg" />
          <Skeleton height={8} />
        </Card>
      ))}
    </SimpleGrid>
  );
}

export function LoadingRows({ rows = 4 }: { rows?: number }) {
  return (
    <Stack gap="sm" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} height={44} radius="sm" />
      ))}
    </Stack>
  );
}
