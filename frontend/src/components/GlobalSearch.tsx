import * as Popover from '@radix-ui/react-popover';
import { Building2, CircleDollarSign, Search, User } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { useNavigate } from 'react-router';
import { useSearch } from '../api/hooks';

/** "Search everything": finds any organization, contact or deal and opens it. */
export function GlobalSearch() {
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const navigate = useNavigate();
  const listId = useId();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q.trim()), 200);
    return () => clearTimeout(t);
  }, [q]);

  const { data } = useSearch(debounced);
  const hits = data
    ? [
        ...data.organizations.map((h) => ({
          ...h,
          path: `/organizations/${h.id}`,
          icon: Building2,
          kind: 'Organization',
        })),
        ...data.contacts.map((h) => ({ ...h, path: `/contacts/${h.id}`, icon: User, kind: 'Contact' })),
        ...data.deals.map((h) => ({ ...h, path: `/deals/${h.id}`, icon: CircleDollarSign, kind: 'Deal' })),
      ]
    : [];

  const go = (path: string) => {
    setOpen(false);
    setQ('');
    navigate(path);
  };

  return (
    <Popover.Root open={open && debounced.length > 0} onOpenChange={setOpen}>
      <Popover.Anchor asChild>
        <label className="flex w-[300px] items-center gap-2 rounded-[9px] bg-white px-3 py-[7px] shadow-[var(--shadow-panel)] focus-within:shadow-[inset_0_0_0_2px_var(--color-cerulean-deep)]">
          <Search size={15} className="muted" aria-hidden />
          <input
            id="search"
            type="search"
            role="combobox"
            aria-expanded={open && debounced.length > 0}
            aria-controls={listId}
            aria-label="Search everything"
            placeholder="Search everything"
            autoComplete="off"
            className="min-w-0 flex-1 border-0 bg-transparent text-[14px] text-ink outline-none placeholder:text-ink-muted"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setOpen(true);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActive((a) => Math.min(a + 1, hits.length - 1));
              }
              if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActive((a) => Math.max(a - 1, 0));
              }
              if (e.key === 'Enter' && hits[active]) {
                e.preventDefault();
                go(hits[active].path);
              }
              if (e.key === 'Escape') {
                setQ('');
                setOpen(false);
                (e.target as HTMLInputElement).blur();
              }
            }}
          />
          <kbd aria-hidden>/</kbd>
        </label>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={6}
          className="menu w-[360px]"
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <ul id={listId} role="listbox" aria-label="Search results">
            {hits.length === 0 && (
              <li className="muted px-2.5 py-2 text-[13px]">
                {data ? `Nothing matches “${debounced}”` : 'Searching…'}
              </li>
            )}
            {hits.map((h, i) => (
              // The combobox input handles the keys (arrows, Enter) for these options, which never take focus.
              // eslint-disable-next-line jsx-a11y/click-events-have-key-events
              <li
                key={h.path}
                role="option"
                aria-selected={i === active}
                data-highlighted={i === active ? '' : undefined}
                className="menu-item"
                onMouseEnter={() => setActive(i)}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(h.path)}
              >
                <h.icon size={15} className="muted flex-none" aria-hidden />
                <span className="min-w-0 flex-1 truncate">
                  {h.name}
                  {h.detail && <span className="muted"> · {h.detail}</span>}
                </span>
                <span className="muted text-[11px]">{h.kind}</span>
              </li>
            ))}
          </ul>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
