import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { loadQueue } from '../grading.js';
import { ArrowLeft, BookOpen, ChartColumn, ClipboardCheck, House, Activity, Layers, Link2, LogOut, Users } from 'lucide-react';

/** Sets the browser tab title for the current screen. */
export function usePageTitle(title) {
  useEffect(() => { document.title = title ? `${title} · Synora` : 'Synora'; }, [title]);
}

const STUDENT_NAV = [['/learn', 'Dashboard', House], ['/learn/courses', 'Courses', BookOpen], ['/learn/assessments', 'Assessments', ClipboardCheck], ['/learn/progress', 'Progress', ChartColumn]];
const STAFF_NAV = [['/manage', 'Overview', House], ['/manage/grading', 'Grading queue', ClipboardCheck], ['/manage/analytics', 'Analytics', ChartColumn]];
const ADMIN_NAV = [['/manage/platform', 'Platform', Activity], ['/manage/users', 'Users', Users], ['/manage/batches', 'Batches', Layers], ['/manage/assignments', 'Assignments', Link2]];

const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

function UserChip({ user, logout }) {
  const [failed, setFailed] = useState(false);
  const signOut = () => { setFailed(false); logout().catch(() => setFailed(true)); };
  return (
    <div className="flex min-w-0 items-center gap-2.5">
      <span className="hidden min-w-0 text-right leading-tight sm:block">
        <span className="block truncate text-[0.8125rem] font-semibold">{user?.name}</span>
        <span className="block text-xs text-muted-foreground">{user?.role}</span>
      </span>
      <span aria-hidden="true" className="flex size-8 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-white">{initials(user?.name)}</span>
      {failed && <span role="alert" className="text-xs text-destructive">Could not sign out, try again.</span>}
      <button onClick={signOut} className="flex h-8 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[0.8125rem] font-medium text-muted-foreground hover:bg-muted hover:text-foreground">
        <LogOut aria-hidden="true" className="size-4" />Sign out
      </button>
    </div>
  );
}

const navItem = ({ isActive }) => `inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-sm font-medium ${isActive ? 'bg-muted text-foreground [&_svg]:text-primary' : 'text-muted-foreground hover:bg-muted hover:text-foreground'}`;

/** Grading queue size for the nav badge; hidden if the request fails. */
function useQueueCount(enabled) {
  const [count, setCount] = useState(null);
  useEffect(() => {
    if (!enabled) return undefined;
    let ignore = false;
    loadQueue().then((rows) => { if (!ignore && Array.isArray(rows)) setCount(rows.length); }).catch(() => {});
    return () => { ignore = true; };
  }, [enabled]);
  return count;
}

/** Small still orb + wordmark. Text stays "Synora" so screen readers say the word, not letters. */
export function Wordmark({ size = 24, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-lg font-bold tracking-tight text-foreground ${className}`}>
      <span aria-hidden="true" className="orb orb-still" style={{ width: size, height: size }} />
      <span className="lowercase">Synora</span>
    </span>
  );
}

/** One sticky top bar for every role (direction E). Below sm the nav scrolls sideways in its own row. */
function Topbar({ user, logout }) {
  const staff = user?.role === 'Faculty' || user?.role === 'Administrator';
  const count = useQueueCount(staff);
  const items = staff ? [...STAFF_NAV, ...(user?.role === 'Administrator' ? ADMIN_NAV : [])] : STUDENT_NAV;
  return (
    <header className="print:hidden sticky top-0 z-20 border-b border-border bg-card/90 backdrop-blur-md">
      <div className="flex flex-wrap items-center gap-x-6 px-4 sm:px-6">
        <Link to="/" className="flex h-14 items-center rounded-md"><Wordmark /></Link>
        <nav aria-label="Main" className="order-3 -mx-4 w-[calc(100%+2rem)] overflow-x-auto border-t border-border px-4 py-1.5 [scrollbar-width:none] md:order-none md:mx-0 md:w-auto md:border-0 md:p-0">
          <ul className="flex gap-0.5">
            {items.map(([to, label, IconC]) => (
              <li key={to}>
                <NavLink to={to} end={to === '/learn' || to === '/manage'} className={navItem}>
                  <IconC aria-hidden="true" className="size-4" />{label}
                  {to === '/manage/grading' && count > 0 && <span className="ml-1 rounded-md bg-mari-soft px-1.5 text-xs font-semibold tabular-nums text-mari-ink">{count}<span className="sr-only"> to grade</span></span>}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>
        <div className="ml-auto flex h-14 min-w-0 items-center"><UserChip user={user} logout={logout} /></div>
      </div>
    </header>
  );
}

/** App frame: a sticky top bar and a centred page. full = the page manages its own height (lesson workspace). */
export default function Shell({ title, children, full = false }) {
  const { user, logout } = useAuth();
  usePageTitle(title);
  return (
    <div className="flex h-full flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-md focus:bg-foreground focus:px-3 focus:py-2 focus:text-white">Skip to content</a>
      <Topbar user={user} logout={logout} />
      <main id="main" tabIndex={-1} className={full ? 'flex min-h-0 flex-1 flex-col' : 'rise mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-10'}>{children}</main>
    </div>
  );
}

export const card = 'rounded-[var(--radius-card)] border border-border bg-card p-5 shadow-[var(--shadow-card)]';
export const btn = 'inline-flex h-9 items-center justify-center gap-2 whitespace-nowrap rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow-[var(--shadow-card)] hover:bg-primary-hover disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4';
export const input = 'w-full rounded-md border border-input-border bg-card px-3 py-2 text-sm text-foreground shadow-[var(--shadow-card)] placeholder:text-muted-foreground focus-visible:border-primary';

/** Page heading with optional description (children), "back" link (back = [to, label]) and right-aligned actions. */
export function PageHeader({ title, back, actions, children }) {
  return (
    <div className="mb-8">
      {back && <nav aria-label="Breadcrumb" className="mb-3"><Link to={back[0]} className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"><ArrowLeft aria-hidden="true" className="size-4" />{back[1]}</Link></nav>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[2rem] leading-tight">{title}</h1>
          {children && <p className="mt-1 text-muted-foreground">{children}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** Placeholder blocks while data loads. */
export function Skeleton({ rows = 3, className = 'h-24' }) {
  return (
    <div role="status" aria-label="Loading" className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(16rem,1fr))]">
      {Array.from({ length: rows }, (_, i) => <div key={i} className={`skeleton ${className}`} />)}
    </div>
  );
}
