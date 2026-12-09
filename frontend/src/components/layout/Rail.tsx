import * as Tooltip from '@radix-ui/react-tooltip';
import { Building2, CircleDollarSign, LayoutGrid, Users, type LucideProps } from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink } from 'react-router';

/** Three stage columns of falling height, as drawn in the mockup's rail. */
function PipelineIcon({ size = 24, strokeWidth = 2 }: LucideProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d="M4 4h4v16H4zM10 4h4v10h-4zM16 4h4v6h-4z" />
    </svg>
  );
}

const ITEMS = [
  { to: '/', label: 'Dashboard', icon: LayoutGrid, end: true },
  { to: '/pipeline', label: 'Pipeline', icon: PipelineIcon },
  { to: '/deals', label: 'Deals', icon: CircleDollarSign },
  { to: '/organizations', label: 'Organizations', icon: Building2 },
  { to: '/contacts', label: 'Contacts', icon: Users },
];

function Tip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>{children}</Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content side="right" sideOffset={8} className="tooltip">
          {label}
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
}

export function Rail({ onHelp }: { onHelp: () => void }) {
  return (
    <nav
      aria-label="Sections"
      className="sticky top-0 flex h-screen w-[72px] flex-none flex-col items-center gap-1.5 bg-ink py-[18px]"
    >
      <div
        className="mb-[18px] grid h-9 w-9 place-items-center rounded-[10px] bg-sea-green text-[16px] font-bold text-ink"
        aria-hidden
      >
        A
      </div>
      {ITEMS.map(({ to, label, icon: Icon, end }) => (
        <Tip key={to} label={label}>
          <NavLink
            to={to}
            end={end}
            aria-label={label}
            // A plain string: the tooltip's asChild would turn a className function into text.
            // NavLink marks the current section with aria-current="page".
            className="grid h-11 w-11 place-items-center rounded-xl text-sea-mist transition-colors hover:bg-white/8 aria-[current=page]:bg-sea-green/16 aria-[current=page]:text-sea-green-light"
          >
            <Icon size={21} strokeWidth={1.75} />
          </NavLink>
        </Tip>
      ))}
      <Tip label="Keyboard shortcuts">
        <button
          type="button"
          onClick={onHelp}
          aria-label="Keyboard shortcuts"
          className="mt-auto grid h-7 w-7 place-items-center rounded-md border-0 bg-white/8 text-[12px] font-semibold text-sea-mist hover:bg-white/15"
        >
          ?
        </button>
      </Tip>
    </nav>
  );
}
