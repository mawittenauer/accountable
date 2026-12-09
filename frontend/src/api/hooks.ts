/** TanStack Query hooks. After any change, the related data reloads (spec §4.3). */

import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { api } from './client';
import type {
  Activity,
  Board,
  ContactDetail,
  Dashboard,
  Deal,
  DeleteImpact,
  MoveResult,
  OrganizationDetail,
  Page,
  RecordKind,
  SearchResults,
  Timeline,
} from './types';

export type ListParams = {
  q?: string;
  sort?: string;
  dir?: 'asc' | 'desc';
  page?: number;
  page_size?: number;
  status?: string;
  stage?: string;
  late?: boolean;
};

/** Reload everything on screen that a change could affect: lists, records, timelines, board, dashboard. */
export function refreshAfterChange(client: QueryClient) {
  return client.invalidateQueries({ predicate: (q) => q.queryKey[0] !== 'context' });
}

export function useToday(): string {
  const { data } = useQuery({
    queryKey: ['context'],
    queryFn: () => api.get<{ today: string }>('/context'),
    staleTime: 60 * 60 * 1000,
  });
  if (data) return data.today;
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function useList<T>(kind: RecordKind, params: ListParams) {
  return useQuery({
    queryKey: [kind, 'list', params],
    queryFn: () => api.get<Page<T>>(`/${kind}`, params),
    placeholderData: keepPreviousData,
  });
}

export function useOrganization(id: number) {
  return useQuery({
    queryKey: ['organizations', id],
    queryFn: () => api.get<OrganizationDetail>(`/organizations/${id}`),
  });
}

export function useContact(id: number) {
  return useQuery({ queryKey: ['contacts', id], queryFn: () => api.get<ContactDetail>(`/contacts/${id}`) });
}

export function useDeal(id: number) {
  return useQuery({ queryKey: ['deals', id], queryFn: () => api.get<Deal>(`/deals/${id}`) });
}

export function useTimeline(kind: RecordKind, id: number) {
  return useInfiniteQuery({
    queryKey: [kind, id, 'timeline'],
    queryFn: ({ pageParam }) => api.get<Timeline>(`/${kind}/${id}/timeline`, { before: pageParam }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next_cursor ?? undefined,
  });
}

export function usePipeline() {
  return useQuery({ queryKey: ['pipeline'], queryFn: () => api.get<Board>('/pipeline') });
}

export function useDashboard() {
  return useQuery({ queryKey: ['dashboard'], queryFn: () => api.get<Dashboard>('/dashboard') });
}

export function useSearch(q: string) {
  return useQuery({
    queryKey: ['search', q],
    queryFn: () => api.get<SearchResults>('/search', { q }),
    enabled: q.trim().length > 0,
    placeholderData: keepPreviousData,
  });
}

export function useDeleteImpact(kind: RecordKind, id: number | null) {
  return useQuery({
    queryKey: [kind, id, 'delete-impact'],
    queryFn: () => api.get<DeleteImpact>(`/${kind}/${id}/delete-impact`),
    enabled: id !== null,
    staleTime: 0,
    gcTime: 0,
  });
}

/** Create (no id) or update (with id) any record. */
export function useSaveRecord<T>(kind: RecordKind | 'activities') {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, values }: { id?: number; values: Record<string, unknown> }) =>
      id ? api.patch<T>(`/${kind}/${id}`, values) : api.post<T>(`/${kind}`, values),
    onSuccess: () => refreshAfterChange(client),
  });
}

export function useDeleteRecord(kind: RecordKind | 'activities') {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => api.delete<unknown>(`/${kind}/${id}`),
    onSuccess: (_data, id) => {
      client.removeQueries({ queryKey: [kind, id] });
      return refreshAfterChange(client);
    },
  });
}

export function useMarkDone() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, done }: { id: number; done: boolean }) =>
      api.patch<Activity>(`/activities/${id}/done`, { done }),
    onMutate: async ({ id, done }) => {
      // Take the follow-up off the dashboard at once; put it back if the server refuses.
      await client.cancelQueries({ queryKey: ['dashboard'] });
      const before = client.getQueryData<Dashboard>(['dashboard']);
      if (before && done) {
        const keep = (list: Dashboard['follow_ups']['overdue']) => list.filter((a) => a.id !== id);
        const f = before.follow_ups;
        client.setQueryData<Dashboard>(['dashboard'], {
          ...before,
          follow_ups: {
            overdue: keep(f.overdue),
            upcoming: keep(f.upcoming),
            overdue_count: f.overdue_count - (f.overdue.some((a) => a.id === id) ? 1 : 0),
            upcoming_count: f.upcoming_count - (f.upcoming.some((a) => a.id === id) ? 1 : 0),
          },
        });
      }
      return { before };
    },
    onError: (_e, _v, context) => {
      if (context?.before) client.setQueryData(['dashboard'], context.before);
    },
    onSettled: () => refreshAfterChange(client),
  });
}

export function useMoveDeal() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      stage,
      before_id,
      after_id,
    }: {
      id: number;
      stage: string;
      before_id: number | null;
      after_id: number | null;
    }) => api.post<MoveResult>(`/deals/${id}/move`, { stage, before_id, after_id }),
    onSettled: () =>
      client.invalidateQueries({ predicate: (q) => !['context', 'pipeline'].includes(q.queryKey[0] as string) }),
  });
}
