import { useState } from 'react';
import {
  Center,
  Group,
  Pagination,
  SimpleGrid,
  Stack,
  Text,
  TextInput,
  Title,
} from '@mantine/core';
import { useDebouncedValue } from '@mantine/hooks';
import { IconCalendarOff, IconSearch } from '@tabler/icons-react';
import { useSearchParams } from 'react-router';
import { EventCard } from '../components/events/EventCard';
import { EmptyState } from '../components/feedback/EmptyState';
import { ErrorState } from '../components/feedback/ErrorState';
import { LoadingCards } from '../components/feedback/LoadingState';
import { useEvents } from '../hooks/useEvents';

const PAGE_SIZE = 9;

export function EventsListPage() {
  // Page and search live in the URL, so they survive refresh and can be shared.
  const [params, setParams] = useSearchParams();
  const page = Math.max(Number(params.get('page')) || 1, 1);
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [debounced] = useDebouncedValue(search.trim(), 300);

  const { data, isPending, isError, error, refetch, isFetching } = useEvents({
    page,
    pageSize: PAGE_SIZE,
    q: debounced || undefined,
  });

  const updateParams = (next: { page?: number; q?: string }) => {
    const p = new URLSearchParams(params);
    if (next.q !== undefined) {
      if (next.q) p.set('q', next.q);
      else p.delete('q');
      p.delete('page'); // a new search starts at page 1
    }
    if (next.page !== undefined) {
      if (next.page > 1) p.set('page', String(next.page));
      else p.delete('page');
    }
    setParams(p, { replace: true });
  };

  return (
    <Stack gap="lg">
      <Group justify="space-between" align="flex-end">
        <div>
          <Title order={1}>Upcoming events</Title>
          <Text c="dimmed">Find something to join. Times are shown in each event’s time zone.</Text>
        </div>
        <TextInput
          placeholder="Search by title"
          aria-label="Search events by title"
          leftSection={<IconSearch size={16} />}
          value={search}
          onChange={(e) => {
            setSearch(e.currentTarget.value);
            updateParams({ q: e.currentTarget.value.trim() });
          }}
          w={{ base: '100%', sm: 280 }}
        />
      </Group>

      {isPending ? (
        <LoadingCards />
      ) : isError ? (
        <ErrorState error={error} onRetry={() => void refetch()} />
      ) : data.items.length === 0 ? (
        <EmptyState
          icon={<IconCalendarOff size={24} />}
          title={debounced ? 'No events match your search' : 'No upcoming events yet'}
          description={
            debounced
              ? 'Try a different title, or clear the search to see everything.'
              : 'Published events will appear here. Check back soon.'
          }
        />
      ) : (
        <>
          <SimpleGrid
            cols={{ base: 1, sm: 2, lg: 3 }}
            style={{ opacity: isFetching ? 0.6 : 1, transition: 'opacity 150ms' }}
          >
            {data.items.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </SimpleGrid>
          {data.totalPages > 1 && (
            <Center>
              <Pagination
                total={data.totalPages}
                value={page}
                onChange={(p) => updateParams({ page: p })}
              />
            </Center>
          )}
        </>
      )}
    </Stack>
  );
}
