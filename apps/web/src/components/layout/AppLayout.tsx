import {
  AppShell,
  Avatar,
  Burger,
  Button,
  Container,
  Group,
  Menu,
  Stack,
  Text,
  UnstyledButton,
} from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { IconChevronDown, IconLogout, IconTicket } from '@tabler/icons-react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router';
import { useAuth } from '../../context/auth-context';

interface NavItem {
  to: string;
  label: string;
}

function useNavItems(): NavItem[] {
  const { user } = useAuth();
  const items: NavItem[] = [{ to: '/', label: 'Events' }];
  if (user?.role === 'ATTENDEE') items.push({ to: '/me/registrations', label: 'My registrations' });
  if (user?.role === 'ORGANIZER') {
    items.push({ to: '/organizer', label: 'Dashboard' });
    items.push({ to: '/organizer/events/new', label: 'New event' });
  }
  return items;
}

function NavLinks({ onNavigate }: { onNavigate?: () => void }) {
  return useNavItems().map((item) => (
    <Button
      key={item.to}
      component={NavLink}
      to={item.to}
      end
      variant="subtle"
      color="gray"
      onClick={onNavigate}
      className="nav-link"
    >
      {item.label}
    </Button>
  ));
}

function UserMenu() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) {
    return (
      <Group gap="xs" wrap="nowrap">
        <Button component={Link} to="/login" variant="default" size="compact-md">
          Log in
        </Button>
        <Button component={Link} to="/signup" size="compact-md">
          Sign up
        </Button>
      </Group>
    );
  }

  const handleLogout = async () => {
    // Leave protected pages first, so the route guard does not bounce to the login page.
    navigate('/');
    await logout();
    notifications.show({ message: 'You have been logged out.' });
  };

  return (
    <Menu position="bottom-end" width={220}>
      <Menu.Target>
        <UnstyledButton aria-label="Account menu">
          <Group gap={8}>
            <Avatar name={user.name} color="initials" size="sm" />
            <Text size="sm" fw={500} visibleFrom="sm">
              {user.name}
            </Text>
            <IconChevronDown size={14} />
          </Group>
        </UnstyledButton>
      </Menu.Target>
      <Menu.Dropdown>
        <Menu.Label>
          {user.email}
          <br />
          {user.role === 'ORGANIZER' ? 'Organizer' : 'Attendee'}
        </Menu.Label>
        <Menu.Item leftSection={<IconLogout size={16} />} onClick={handleLogout}>
          Log out
        </Menu.Item>
      </Menu.Dropdown>
    </Menu>
  );
}

export function AppLayout() {
  const [opened, { toggle, close }] = useDisclosure();

  return (
    <AppShell
      header={{ height: 60 }}
      navbar={{ width: 260, breakpoint: 'sm', collapsed: { desktop: true, mobile: !opened } }}
      padding="md"
    >
      <AppShell.Header>
        <Container size="lg" h="100%">
          <Group h="100%" justify="space-between" wrap="nowrap">
            <Group gap="lg" wrap="nowrap">
              <Burger
                opened={opened}
                onClick={toggle}
                hiddenFrom="sm"
                size="sm"
                aria-label="Menu"
              />
              <UnstyledButton component={Link} to="/" aria-label="EventHub home">
                <Group gap={6} wrap="nowrap">
                  <IconTicket size={24} color="var(--mantine-color-blue-6)" aria-hidden />
                  <Text fw={700} size="lg">
                    EventHub
                  </Text>
                </Group>
              </UnstyledButton>
              <Group gap={4} visibleFrom="sm">
                <NavLinks />
              </Group>
            </Group>
            <UserMenu />
          </Group>
        </Container>
      </AppShell.Header>

      <AppShell.Navbar p="md">
        <Stack gap={4}>
          <NavLinks onNavigate={close} />
        </Stack>
      </AppShell.Navbar>

      <AppShell.Main>
        <Container size="lg" py="md">
          <Outlet />
        </Container>
      </AppShell.Main>
    </AppShell>
  );
}
