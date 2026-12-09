import * as Popover from '@radix-ui/react-popover';
import { useQuery } from '@tanstack/react-query';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { api } from '../api/client';
import type { Page } from '../api/types';

type Item = { id: number; name: string; organization_id?: number | null; organization_name?: string | null };

type Props = {
  kind: 'organizations' | 'contacts' | 'deals';
  value: number | null;
  label: string | null;
  onChange: (item: Item | null) => void;
  placeholder: string;
  id?: string;
  invalid?: boolean;
};

/** Pick a record by typing part of its name. Results come from the API, so it stays fast at any size. */
export function ComboBox({ kind, value, label, onChange, placeholder, id, invalid }: Props) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [active, setActive] = useState(0);
  const listId = useId();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 150);
    return () => clearTimeout(t);
  }, [q]);

  const { data } = useQuery({
    queryKey: [kind, 'pick', debounced],
    queryFn: () => api.get<Page<Item>>(`/${kind}`, { q: debounced, page_size: 8, sort: 'name' }),
    enabled: open,
  });
  const items = data?.items ?? [];

  const choose = (item: Item | null) => {
    onChange(item);
    setOpen(false);
    setQ('');
  };

  return (
    <Popover.Root
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        setActive(0);
      }}
    >
      <div className="relative">
        <Popover.Trigger asChild>
          <button
            type="button"
            id={id}
            className="input flex items-center justify-between text-left"
            data-invalid={invalid || undefined}
            aria-describedby={invalid && id ? `${id}-error` : undefined}
            aria-haspopup="listbox"
          >
            <span className={label ? '' : 'muted'}>{label ?? placeholder}</span>
            <ChevronsUpDown size={14} className="muted" aria-hidden />
          </button>
        </Popover.Trigger>
        {value !== null && (
          <button
            type="button"
            className="icon-btn absolute top-1/2 right-7 h-6 w-6 -translate-y-1/2"
            aria-label={`Clear ${placeholder.toLowerCase()}`}
            onClick={() => choose(null)}
          >
            <X size={13} />
          </button>
        )}
      </div>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          className="menu w-[var(--radix-popover-trigger-width)]"
          style={{ zIndex: 60 }}
        >
          <input
            role="combobox"
            aria-expanded
            aria-controls={listId}
            aria-label={`Search ${kind}`}
            className="input mb-1"
            placeholder="Type to search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, items.length - 1));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              }
              if (e.key === 'Enter' && items[active]) {
                e.preventDefault();
                e.stopPropagation();
                choose(items[active]);
              }
            }}
          />
          <ul id={listId} role="listbox" className="max-h-60 overflow-auto">
            {items.length === 0 && (
              <li className="muted px-2.5 py-2 text-[13px]">{data ? 'Nothing matches' : 'Searching…'}</li>
            )}
            {items.map((item, i) => (
              // The combobox input handles the keys (arrows, Enter) for these options, which never take focus.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={item.id}
                role="option"
                aria-selected={item.id === value}
                className="menu-item justify-between"
                data-highlighted={i === active ? '' : undefined}
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(item)}
              >
                <span>
                  {item.name}
                  {item.organization_name && <span className="muted"> · {item.organization_name}</span>}
                </span>
                {item.id === value && <Check size={14} aria-hidden />}
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
