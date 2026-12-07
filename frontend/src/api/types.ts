import type { Stage, Status } from '../lib/stages';

export type ApiErrorBody = { error: { code: string; message: string; fields?: Record<string, string> } };

export type Page<T> = { items: T[]; total: number };

export type Organization = {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  deal_count: number;
  created_at: string;
  updated_at: string;
};

export type Contact = {
  id: number;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  organization_id: number | null;
  organization_name: string | null;
  status: Status;
  deal_count: number;
  created_at: string;
  updated_at: string;
};

export type Deal = {
  id: number;
  name: string;
  organization_id: number | null;
  organization_name: string | null;
  contact_id: number | null;
  contact_name: string | null;
  contact_status: Status | null;
  stage: Stage;
  value: number;
  expected: number;
  probability: number;
  close_date: string | null;
  position: number;
  is_late: boolean;
  created_at: string;
  updated_at: string;
};

export type ActivityKind = 'note' | 'call' | 'email' | 'stage_change' | 'status_change';

export type Activity = {
  id: number;
  kind: ActivityKind;
  description: string;
  occurred_at: string;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  follow_up_date: string | null;
  done: boolean;
  meta: Record<string, unknown> | null;
};

export type OrganizationDetail = Organization & { contacts: Contact[]; deals: Deal[] };
export type ContactDetail = Contact & { deals: Deal[] };

export type Timeline = { items: Activity[]; next_cursor: string | null };

export type Totals = { open_count: number; open_value: number; expected: number; late_count: number };

export type Column = {
  stage: Stage;
  deals: Deal[];
  count: number;
  value: number;
  expected: number;
  more: number;
};

export type Board = { columns: Column[]; totals: Totals; closed_since: string };

export type MoveResult = { deal: Deal; contact: Contact | null; totals: Totals };

export type DeleteImpact = { name: string; counts: Record<string, number>; summary: string };

export type FollowUp = Activity & { days: number };

export type Dashboard = {
  today: string;
  pipeline: Totals;
  won_this_month: { count: number; value: number };
  win_rate: { won: number; lost: number; rate: number | null };
  monthly: {
    month: string;
    won_count: number;
    won_value: number;
    lost_count: number;
    lost_value: number;
    to_date: boolean;
  }[];
  funnel: { stage: Stage; count: number; value: number; share: number }[];
  open_by_stage: { stage: Stage; count: number; value: number; expected: number }[];
  follow_ups: { overdue: FollowUp[]; upcoming: FollowUp[]; overdue_count: number; upcoming_count: number };
  recent: Activity[];
};

export type SearchHit = { id: number; name: string; detail: string | null; stage?: Stage };
export type SearchResults = { organizations: SearchHit[]; contacts: SearchHit[]; deals: SearchHit[] };

export type RecordKind = 'organizations' | 'contacts' | 'deals';
