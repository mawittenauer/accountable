/** Pipeline stages: order, colours, usual probabilities and the late rule (matches backend/app/stages.py). */

export const STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won', 'lost'] as const;
export type Stage = (typeof STAGES)[number];
export const OPEN_STAGES = ['new', 'qualified', 'proposal', 'negotiation'] as const satisfies readonly Stage[];
export const FUNNEL_STAGES = ['new', 'qualified', 'proposal', 'negotiation', 'won'] as const satisfies readonly Stage[];

export const STAGE_LABEL: Record<Stage, string> = {
  new: 'New',
  qualified: 'Qualified',
  proposal: 'Proposal',
  negotiation: 'Negotiation',
  won: 'Won',
  lost: 'Lost',
};

/** Spec concern 4: Raspberry is kept for alerts, so Negotiation is Ocean and Lost is Slate. */
export const STAGE_COLOR: Record<Stage, string> = {
  new: '#118AB2',
  qualified: '#FFC145',
  proposal: '#F78C6B',
  negotiation: '#0B5D74',
  won: '#06D6A0',
  lost: '#5B7680',
};

export const PROBABILITY: Record<Stage, number> = {
  new: 10,
  qualified: 20,
  proposal: 40,
  negotiation: 60,
  won: 100,
  lost: 0,
};

export function isOpen(stage: Stage): boolean {
  return (OPEN_STAGES as readonly Stage[]).includes(stage);
}

/** B5: still open, and the close date is before today (dates as YYYY-MM-DD). */
export function isLate(stage: Stage, closeDate: string | null | undefined, today: string): boolean {
  return isOpen(stage) && !!closeDate && closeDate < today;
}

export const STATUSES = ['lead', 'qualified', 'customer'] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = { lead: 'Lead', qualified: 'Qualified', customer: 'Customer' };
