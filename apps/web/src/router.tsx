import { createBrowserRouter } from 'react-router';
import { RequireRole } from './components/auth/RequireRole';
import { AppLayout } from './components/layout/AppLayout';
import { EventAttendeesPage } from './pages/EventAttendeesPage';
import { EventDetailPage } from './pages/EventDetailPage';
import { EventFormPage } from './pages/EventFormPage';
import { EventsListPage } from './pages/EventsListPage';
import { LoginPage } from './pages/LoginPage';
import { MyRegistrationsPage } from './pages/MyRegistrationsPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { OrganizerDashboardPage } from './pages/OrganizerDashboardPage';
import { SignupPage } from './pages/SignupPage';

const organizer = (page: React.ReactNode) => <RequireRole role="ORGANIZER">{page}</RequireRole>;
const attendee = (page: React.ReactNode) => <RequireRole role="ATTENDEE">{page}</RequireRole>;

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <EventsListPage /> },
      { path: '/events/:id', element: <EventDetailPage /> },
      { path: '/login', element: <LoginPage /> },
      { path: '/signup', element: <SignupPage /> },
      { path: '/me/registrations', element: attendee(<MyRegistrationsPage />) },
      { path: '/organizer', element: organizer(<OrganizerDashboardPage />) },
      { path: '/organizer/events/new', element: organizer(<EventFormPage />) },
      { path: '/organizer/events/:id/edit', element: organizer(<EventFormPage />) },
      { path: '/organizer/events/:id/attendees', element: organizer(<EventAttendeesPage />) },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
