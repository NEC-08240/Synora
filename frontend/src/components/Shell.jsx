import { useEffect, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { loadQueue } from '../grading.js';

/** Sets the browser tab title for the current screen. */
export function usePageTitle(title) {
  useEffect(() => { document.title = title ? `${title} · Synora` : 'Synora'; }, [title]);
}

const PATHS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z',
  chart: 'M4 20V10m6 10V4m6 16v-7m4 7H2',
  check: 'M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11',
  users: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m13 10v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8',
  layers: 'M12 2 2 7l10 5 10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
  link: 'M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7',
  out: 'M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4m7 14 5-5-5-5m5 5H9',
};

/** Inline stroke icon (decorative). */
export function Icon({ name, className = 'h-[18px] w-[18px]' }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`shrink-0 ${className}`}>
      <path d={PATHS[name]} />
    </svg>
  );
}

const STUDENT_NAV = [['/learn', 'Learning hub', 'home'], ['/learn/progress', 'My progress', 'chart']];
const STAFF_NAV = [['/manage', 'Overview', 'home'], ['/manage/grading', 'Grading queue', 'check'], ['/manage/analytics', 'Analytics', 'chart']];
const ADMIN_NAV = [['/manage/users', 'Users', 'users'], ['/manage/batches', 'Batches', 'layers'], ['/manage/assignments', 'Assignments', 'link']];

const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';

function UserChip({ user, logout }) {
  return (
    <div className="flex min-w-0 items-center gap-3">
      <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-primary to-[#2B8A9E] text-xs font-semibold text-white">{initials(user?.name)}</span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate text-sm font-medium">{user?.name}</span>
        <span className="block text-xs text-muted-foreground">{user?.role}</span>
      </span>
      <button onClick={logout} className="ml-auto flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm text-muted-foreground hover:bg-surface hover:text-text">
        <Icon name="out" className="h-4 w-4" />Sign out
      </button>
    </div>
  );
}

// Active item is a raised white chip on the grey frame (layered surface, no outline).
const navItem = ({ isActive }) => `flex items-center gap-2.5 rounded-lg px-2.5 py-1.5 text-[0.8125rem] font-medium ${isActive ? 'bg-surface text-text shadow-[var(--shadow-card)] [&_svg]:text-primary' : 'text-muted-foreground hover:bg-surface/60 hover:text-text'}`;

/** Grading queue size for the sidebar badge; hidden if the request fails. */
function useQueueCount() {
  const [count, setCount] = useState(null);
  useEffect(() => {
    let ignore = false;
    loadQueue().then((rows) => { if (!ignore && Array.isArray(rows)) setCount(rows.length); }).catch(() => {});
    return () => { ignore = true; };
  }, []);
  return count;
}

/** Ring mark (taken from the orb) + wordmark. Text stays "Synora" so screen readers say the word, not letters. */
export function Wordmark({ size = 24, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-2.5 font-semibold uppercase tracking-[0.22em] text-text ${className}`}>
      <svg aria-hidden="true" focusable="false" width={size} height={size} viewBox="0 0 32 32">
        <rect width="32" height="32" rx="8" fill="var(--color-primary)" />
        <circle cx="16" cy="16" r="10.5" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="2" />
        <circle cx="16" cy="16" r="6" fill="none" stroke="#fff" strokeWidth="2.5" />
        <circle cx="16" cy="16" r="2.2" fill="#fff" />
      </svg>
      Synora
    </span>
  );
}

function Brand() {
  return (
    <Link to="/" className="flex items-center text-sm">
      <Wordmark />
    </Link>
  );
}

function StaffSidebar({ user, logout }) {
  const count = useQueueCount();
  const link = ([to, label, icon]) => (
    <li key={to}>
      <NavLink to={to} end className={navItem}>
        <Icon name={icon} />{label}
        {to === '/manage/grading' && count > 0 && <span className="ml-auto rounded-md bg-primary px-1.5 py-px text-[0.6875rem] font-semibold tabular-nums text-white">{count}<span className="sr-only"> to grade</span></span>}
      </NavLink>
    </li>
  );
  return (
    <aside className="flex flex-col md:sticky md:top-0 md:h-screen md:w-56 md:shrink-0">
      <div className="px-5 py-4"><Brand /></div>
      <nav aria-label="Main" className="px-3 pb-3 md:flex-1">
        <p className="eyebrow mb-1.5 hidden px-2.5 md:block">Workspace</p>
        <ul className="flex flex-wrap gap-0.5 md:flex-col">{STAFF_NAV.map(link)}</ul>
        {user?.role === 'Administrator' && (
          <>
            <p className="eyebrow mt-6 hidden px-2.5 pb-1.5 md:block">Administration</p>
            <ul className="mt-0.5 flex flex-wrap gap-0.5 md:mt-0 md:flex-col">{ADMIN_NAV.map(link)}</ul>
          </>
        )}
      </nav>
      <div className="px-4 py-3"><UserChip user={user} logout={logout} /></div>
    </aside>
  );
}

function StudentTopbar({ user, logout }) {
  return (
    <header className="sticky top-0 z-10 border-b border-black/5 bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-8 gap-y-2 px-4 py-2.5 sm:px-8">
        <Brand />
        <nav aria-label="Main" className="order-3 w-full sm:order-none sm:w-auto">
          <ul className="flex gap-1 rounded-xl bg-sunken/70 p-1 sm:w-auto">{STUDENT_NAV.map(([to, label, icon]) => <li key={to}><NavLink to={to} end className={navItem}><Icon name={icon} />{label}</NavLink></li>)}</ul>
        </nav>
        <div className="ml-auto min-w-0"><UserChip user={user} logout={logout} /></div>
      </div>
    </header>
  );
}

/** App frame: students get a top bar (learning), faculty and admins a sidebar console (management). */
export default function Shell({ title, children, full = false }) {
  const { user, logout } = useAuth();
  usePageTitle(title);
  const staff = user?.role === 'Faculty' || user?.role === 'Administrator';
  const body = <main className={full ? 'min-h-0 flex-1' : `rise mx-auto w-full flex-1 px-4 sm:px-8 ${staff ? 'max-w-6xl py-6 sm:py-8' : 'max-w-6xl py-8 sm:py-12'}`}>{children}</main>;
  if (staff) {
    return (
      <div className="flex h-full flex-col bg-sunken/60 md:flex-row">
        <StaffSidebar user={user} logout={logout} />
        {/* Inset content panel: the grey frame holds navigation, the white sheet holds the work. */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-canvas md:my-2 md:mr-2 md:overflow-y-auto md:rounded-2xl md:shadow-[var(--shadow-card)]">{body}</div>
      </div>
    );
  }
  return (
    <div className="flex h-full flex-col">
      <StudentTopbar user={user} logout={logout} />
      {body}
    </div>
  );
}

export const card = 'rounded-[var(--radius-card)] bg-surface p-5 shadow-[var(--shadow-card)]';
export const btn = 'inline-flex items-center justify-center gap-2 rounded-full bg-primary px-4 py-2 text-sm font-semibold text-white shadow-[0_1px_2px_rgb(16_24_40/0.12),inset_0_1px_0_rgb(255_255_255/0.12)] hover:bg-primary-hover active:translate-y-px disabled:opacity-50';
export const input = 'w-full rounded-lg border border-input-border bg-surface px-3 py-2 text-sm text-text shadow-[inset_0_1px_1px_rgb(16_24_40/0.04)] focus-visible:border-primary';

/** Page heading with optional description (children), "back" link (back = [to, label]) and right-aligned actions. */
export function PageHeader({ title, back, actions, children }) {
  return (
    <div className="mb-8">
      {back && <nav aria-label="Breadcrumb" className="mb-3"><Link to={back[0]} className="text-sm font-medium text-primary hover:underline">← {back[1]}</Link></nav>}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[1.75rem]">{title}</h1>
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
