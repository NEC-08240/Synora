import { AlertCircle, ChevronRight, Inbox, RotateCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

/** Staff page header (direction E, denser than student pages): breadcrumbs, title, one line of context, right-aligned actions.
 *  crumbs = [[to, label], ...]; the title is the current page. */
export function StaffHeader({ title, crumbs = [], actions, children }) {
  return (
    <header className="mb-6">
      {crumbs.length > 0 && (
        <nav aria-label="Breadcrumb" className="mb-2">
          <ol className="flex flex-wrap items-center gap-1 text-[0.8125rem] text-muted-foreground">
            {crumbs.map(([to, label]) => (
              <li key={to} className="flex items-center gap-1">
                <Link to={to} className="rounded-sm hover:text-foreground hover:underline">{label}</Link>
                <ChevronRight aria-hidden="true" className="size-3.5" />
              </li>
            ))}
            <li aria-current="page" className="truncate font-medium text-foreground">{title}</li>
          </ol>
        </nav>
      )}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl leading-tight sm:text-[1.75rem]">{title}</h1>
          {children && <p className="mt-1 text-sm text-muted-foreground">{children}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </header>
  );
}

/** Flush card for a table or list: titled header row, optional action, body with no side padding. */
export function Panel({ id, title, action, children, className = '' }) {
  return (
    <Card aria-labelledby={title ? id : undefined} role={title ? 'region' : undefined} className={`gap-0 overflow-hidden py-0 ${className}`}>
      {title && (
        <div className="flex min-h-12 flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-2">
          <h2 id={id} className="text-base font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </Card>
  );
}

export function EmptyState({ title, children, icon: Icon = Inbox }) {
  return (
    <div role="status" className="flex flex-col items-center gap-1 px-6 py-10 text-center">
      <Icon aria-hidden="true" className="mb-1 size-6 text-muted-foreground" />
      <p className="font-medium">{title}</p>
      {children && <p className="text-sm text-muted-foreground">{children}</p>}
    </div>
  );
}

export function ErrorState({ error, onRetry }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-3 px-5 py-4 text-sm">
      <AlertCircle aria-hidden="true" className="size-4 shrink-0 text-destructive" />
      <span className="min-w-0 flex-1">{error}</span>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}><RotateCw aria-hidden="true" />Try again</Button>}
    </div>
  );
}

/** Table-shaped placeholder rows. */
export function RowsSkeleton({ rows = 4, label = 'Loading' }) {
  return (
    <div role="status" aria-label={label} className="grid gap-3 px-5 py-4">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} className="skeleton h-5" />)}
    </div>
  );
}

/** Loading / error / empty for a list inside a Panel; returns null once there are rows to render. */
export function ListState({ data, error, onRetry, empty, emptyHint, loading }) {
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  if (!data) return <RowsSkeleton label={loading} />;
  if (data.length === 0) return <EmptyState title={empty}>{emptyHint}</EmptyState>;
  return null;
}

const TONE = {
  ok: 'border-transparent bg-primary-soft text-primary-ink',
  warn: 'border-transparent bg-mari-soft text-mari-ink',
  bad: 'border-transparent bg-destructive-soft text-destructive',
  muted: 'border-transparent bg-muted text-foreground',
};
const STATUS_TONE = { Graded: 'ok', Published: 'ok', Active: 'ok', Submitted: 'warn', Pending: 'warn', Draft: 'muted', Archived: 'muted', Inactive: 'muted', Failed: 'bad', Suspended: 'bad' };

/** Status pill; tone from the status word unless given. */
export function StatusBadge({ status, tone }) {
  return <Badge variant="outline" className={TONE[tone ?? STATUS_TONE[status] ?? 'muted']}>{status}</Badge>;
}

/** Loads once per key with loading/error state; reload() re-fetches, setData() replaces after a save. */
export function useLoad(load, key) {
  const [state, setState] = useState({ data: null, error: '' });
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let ignore = false;
    setState({ data: null, error: '' });
    load().then((data) => { if (!ignore) setState({ data, error: '' }); }).catch((e) => { if (!ignore) setState({ data: null, error: e.message }); });
    return () => { ignore = true; };
  }, [key, tick]); // eslint-disable-line -- load is rebuilt each render; key is the real dependency
  return { ...state, reload: () => setTick((t) => t + 1), setData: (data) => setState({ data, error: '' }) };
}
