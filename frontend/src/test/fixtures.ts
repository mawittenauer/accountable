/** Small builders for API records, with sensible defaults a test can override. */
import type { Activity, Board, Contact, Deal, Organization } from '../api/types';
import { PROBABILITY, STAGES } from '../lib/stages';

export const organization = (over: Partial<Organization> = {}): Organization => ({
  id: 1,
  name: 'Acme Ltd',
  website: 'acme.example',
  industry: 'Retail',
  notes: null,
  contact_count: 1,
  deal_count: 1,
  created_at: '2026-11-01T09:00:00',
  updated_at: '2026-11-01T09:00:00',
  ...over,
});

export const contact = (over: Partial<Contact> = {}): Contact => ({
  id: 2,
  name: 'Ada Lovelace',
  email: 'ada@acme.example',
  phone: '555 0100',
  job_title: 'Buyer',
  organization_id: 1,
  organization_name: 'Acme Ltd',
  status: 'lead',
  deal_count: 1,
  created_at: '2026-11-01T09:00:00',
  updated_at: '2026-11-01T09:00:00',
  ...over,
});

export const deal = (over: Partial<Deal> = {}): Deal => {
  const stage = over.stage ?? 'proposal';
  const value = over.value ?? 12500;
  const probability = over.probability ?? PROBABILITY[stage];
  return {
    id: 3,
    name: 'Fleet renewal',
    organization_id: 1,
    organization_name: 'Acme Ltd',
    contact_id: 2,
    contact_name: 'Ada Lovelace',
    contact_status: 'lead',
    stage,
    value,
    expected: (value * probability) / 100,
    probability,
    close_date: '2026-12-20',
    position: 0,
    is_late: false,
    created_at: '2026-11-01T09:00:00',
    updated_at: '2026-11-01T09:00:00',
    ...over,
  };
};

export const activity = (over: Partial<Activity> = {}): Activity => ({
  id: 9,
  kind: 'call',
  description: 'Talked through pricing',
  occurred_at: '2026-12-05T10:00:00',
  contact_id: 2,
  contact_name: 'Ada Lovelace',
  deal_id: 3,
  deal_name: 'Fleet renewal',
  follow_up_date: null,
  done: false,
  meta: null,
  ...over,
});

export const timeline = (...items: Activity[]) => ({ items, next_cursor: null });

/** A board with the deals in their stage's column, and totals over the open ones. */
export function board(deals: Deal[], more: Partial<Record<Deal['stage'], number>> = {}): Board {
  const open = deals.filter((d) => d.stage !== 'won' && d.stage !== 'lost');
  const sum = (ds: Deal[], key: 'value' | 'expected') => ds.reduce((s, d) => s + d[key], 0);
  return {
    columns: STAGES.map((stage) => {
      const inStage = deals.filter((d) => d.stage === stage);
      return {
        stage,
        deals: inStage,
        count: inStage.length,
        value: sum(inStage, 'value'),
        expected: sum(inStage, 'expected'),
        more: more[stage] ?? 0,
      };
    }),
    totals: {
      open_count: open.length,
      open_value: sum(open, 'value'),
      expected: sum(open, 'expected'),
      late_count: open.filter((d) => d.is_late).length,
    },
    closed_since: '2026-09-08',
  };
}
