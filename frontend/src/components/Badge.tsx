import { STAGE_COLOR, STAGE_LABEL, STATUS_LABEL, type Stage, type Status } from '../lib/stages';

export function StatusBadge({ status }: { status: Status }) {
  return <span className={`badge badge-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function LateBadge() {
  return <span className="badge badge-late">Late</span>;
}

export function StageLabel({ stage }: { stage: Stage }) {
  return (
    <span className="inline-flex items-center gap-1.5 font-medium whitespace-nowrap">
      <span className="dot" style={{ background: STAGE_COLOR[stage] }} aria-hidden />
      {STAGE_LABEL[stage]}
    </span>
  );
}
