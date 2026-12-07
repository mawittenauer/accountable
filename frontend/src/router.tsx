import { createBrowserRouter } from 'react-router';
import { AppShell } from './components/layout/AppShell';
import { NotFound } from './routes/NotFound';
import { ContactDetail } from './routes/contacts/Detail';
import { ContactList } from './routes/contacts/List';
import { Dashboard } from './routes/dashboard/Dashboard';
import { DealDetail } from './routes/deals/Detail';
import { DealList } from './routes/deals/List';
import { OrganizationDetail } from './routes/organizations/Detail';
import { OrganizationList } from './routes/organizations/List';
import { Board } from './routes/pipeline/Board';

export const routes = [
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <Dashboard /> },
      { path: 'pipeline', element: <Board /> },
      { path: 'deals', element: <DealList /> },
      { path: 'deals/:id', element: <DealDetail /> },
      { path: 'organizations', element: <OrganizationList /> },
      { path: 'organizations/:id', element: <OrganizationDetail /> },
      { path: 'contacts', element: <ContactList /> },
      { path: 'contacts/:id', element: <ContactDetail /> },
      { path: '*', element: <NotFound /> },
    ],
  },
];

export const router = createBrowserRouter(routes);
