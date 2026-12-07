import * as Tooltip from '@radix-ui/react-tooltip';
import { ArrowRight, CalendarClock, Check, FileText, Mail, Pencil, Phone, Trash2, UserCheck } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { toast } from 'sonner';
import { useDeleteRecord, useMarkDone, useTimeline, useToday } from '../api/hooks';
import type { Activity, ActivityKind, RecordKind } from '../api/types';
import { dueLabel, exactTime, relativeTime } from '../lib/format';
import { EmptyState } from './EmptyState';
import { useDialogs } from './RecordDialog';

export const KIND_ICON: Record<ActivityKind, typeof FileText> = {
  note: FileText,
  call: Phone,
  email: Mail,
  stage_change: ArrowRight,
  status_change: UserCheck,
};

export const KIND_LABEL: Record<ActivityKind, string> = {
  note: 'Note',
  call: 'Call',
  email: 'Email',
  stage_change: 'Stage change',
  status_change: 'Became a customer',
};

export function TypeIcon({ kind }: { kind: ActivityKind }) {
  const Icon = KIND_ICON[kind];
  const tone = kind === 'stage_change' ? 'stage' : kind === 'status_change' ? 'customer' : '';
  return (
    <span className={`type-icon ${tone}`} role="img" aria-label={KIND_LABEL[kind]}>
      <Icon size={14} aria-hidden />
    </span>
  );
}

export function When({ at }: { at: string }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <time dateTime={at} tabIndex={0} className="cursor-default">
          {relativeTime(at)}
        </time>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="tooltip" sideOffset={4}>
          {exactTime(at)}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

const isSystem = (a: Activity) => a.kind === 'stage_change' || a.kind === 'status_change';

/** One entry: icon, what happened, links, when, the follow-up chip and its actions. */
export function TimelineEntry({ entry, context }: { entry: Activity; context: RecordKind }) {
  const today = useToday();
  const dialogs = useDialogs();
  const markDone = useMarkDone();
  const remove = useDeleteRecord('activities');
  const due = entry.follow_up_date ? dueLabel(entry.follow_up_date, today) : null;

  const links = [
    context !== 'deals' && entry.deal_id && entry.deal_name ? (
      <Link key="d" to={`/deals/${entry.deal_id}`} className="hover:underline">
        {entry.deal_name}
      </Link>
    ) : null,
    context !== 'contacts' && entry.contact_id && entry.contact_name ? (
      <Link key="c" to={`/contacts/${entry.contact_id}`} className="hover:underline">
        {entry.contact_name}
      </Link>
    ) : null,
  ].filter(Boolean);

  const description =
    entry.kind === 'status_change' && entry.contact_name && context !== 'contacts'
      ? `${entry.contact_name} became a customer`
      : entry.description;

  return (
    <li className="group grid grid-cols-[26px_1fr_auto] gap-x-2.5 py-2.5" style={{ boxShadow: '0 -1px 0 var(--line)' }} data-kind={entry.kind}>
      <TypeIcon kind={entry.kind} />
      <div className="min-w-0">
        <p className="text-[13.5px] leading-snug">{description}</p>
        <p className="muted mt-0.5 flex flex-wrap items-center gap-x-1.5 text-[12px]">
          {links.map((l, i) => (
            <span key={i}>
              {l}
              {' ·'}
            </span>
          ))}
          <When at={entry.occurred_at} />
        </p>
        {due && (
          <p className="mt-1.5 flex items-center gap-2">
            <span
              className={`badge ${entry.done ? 'badge-customer' : due.overdue ? 'badge-late' : 'badge-qualified'}`}
              data-testid="follow-up"
            >
              <CalendarClock size={12} aria-hidden />
              {entry.done ? 'Follow-up done' : `Follow-up ${due.text}`}
            </span>
            {!entry.done && (
              <button
                type="button"
                className="btn btn-ghost text-[12px]"
                onClick={() =>
                  markDone.mutate(
                    { id: entry.id, done: true },
                    { onSuccess: () => toast.success('Follow-up done'), onError: (e) => toast.error(e.message) },
                  )
                }
              >
                <Check size={13} aria-hidden /> Mark done
              </button>
            )}
          </p>
        )}
      </div>
      {!isSystem(entry) && (
        <div className="flex items-start gap-0.5 opacity-60 group-focus-within:opacity-100 group-hover:opacity-100">
          <button
            type="button"
            className="icon-btn"
            aria-label={`Edit activity: ${entry.description}`}
            onClick={() => dialogs.open({ kind: 'activities', record: entry })}
          >
            <Pencil size={14} />
          </button>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Delete activity: ${entry.description}`}
            onClick={async () => {
              // mutateAsync, not mutate: the entry unmounts once the timeline reloads.
              try {
                await remove.mutateAsync(entry.id);
                toast.success('Activity deleted');
              } catch (e) {
                toast.error((e as Error).message);
              }
            }}
          >
            <Trash2 size={14} />
          </button>
        </div>
      )}
    </li>
  );
}

/** A record's timeline, newest first, loading more as you scroll (B8). */
export function Timeline({ kind, id }: { kind: RecordKind; id: number }) {
  const { data, isLoading, hasNextPage, fetchNextPage, isFetchingNextPage } = useTimeline(kind, id);
  const sentinel = useRef<HTMLLIElement>(null);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasNextPage) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries[0].isIntersecting && !isFetchingNextPage) fetchNextPage();
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);

  const entries = data?.pages.flatMap((p) => p.items) ?? [];
  if (isLoading) return <p className="muted py-6 text-[13px]">Loading the timeline…</p>;
  if (entries.length === 0)
    return <EmptyState title="Nothing has happened yet.">Log a call, an email or a note, and it shows here.</EmptyState>;
  return (
    <ol aria-label="Timeline" className="flex flex-col">
      {entries.map((entry) => (
        <TimelineEntry key={entry.id} entry={entry} context={kind} />
      ))}
      {hasNextPage && (
        <li ref={sentinel} className="py-3 text-center">
          <button type="button" className="btn btn-ghost text-[12.5px]" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
            {isFetchingNextPage ? 'Loading…' : 'Load more'}
          </button>
        </li>
      )}
    </ol>
  );
}
