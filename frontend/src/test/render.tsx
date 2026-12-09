import * as Tooltip from '@radix-ui/react-tooltip';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactNode } from 'react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { DialogsProvider } from '../components/RecordDialog';
import { routes } from '../router';

export type Handler = (url: URL, init: RequestInit) => unknown;

/** Replace fetch with handlers keyed by "METHOD /path". Returns the calls made. */
export function mockApi(handlers: Record<string, Handler | unknown>) {
  const calls: { method: string; url: URL; body: unknown }[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: string, init: RequestInit = {}) => {
      const url = new URL(input, 'http://localhost');
      const method = init.method ?? 'GET';
      const body = init.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ method, url, body });
      const key = `${method} ${url.pathname.replace(/^\/api/, '')}`;
      if (key === 'GET /context') return Response.json({ today: '2026-12-07' });
      const handler = handlers[key];
      if (handler === undefined)
        return Response.json({ error: { code: 'not_found', message: `No mock for ${key}` } }, { status: 404 });
      const result = typeof handler === 'function' ? (handler as Handler)(url, init) : handler;
      if (result instanceof Response) return result;
      return Response.json(result);
    }),
  );
  return calls;
}

export function renderWithApp(ui: ReactNode, { path = '/', route = '/' }: { path?: string; route?: string } = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      { path, element: <DialogsProvider>{ui}</DialogsProvider> },
      { path: '*', element: <p>Elsewhere</p> },
    ],
    { initialEntries: [route] },
  );
  const result = render(
    <QueryClientProvider client={client}>
      <Tooltip.Provider>
        <RouterProvider router={router} />
      </Tooltip.Provider>
    </QueryClientProvider>,
  );
  return { ...result, router, client };
}

/** The whole app at a route, with the real page frame, as the browser shows it. */
export function renderRoute(route: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(routes, { initialEntries: [route] });
  const result = render(
    <QueryClientProvider client={client}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { ...result, router, client };
}
