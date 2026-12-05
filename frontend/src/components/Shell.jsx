import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';

/** Sets the browser tab title for the current screen. */
export function usePageTitle(title) {
  useEffect(() => { document.title = title ? `${title} · Synora` : 'Synora'; }, [title]);
}

/** Top bar + page body shared by every signed-in screen. */
export default function Shell({ title, children, full = false }) {
  const { user, logout } = useAuth();
  usePageTitle(title);
  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-border bg-surface px-4 py-3 sm:px-5">
        <Link to="/" className="text-lg font-semibold text-primary">Synora</Link>
        {title && <span className="text-sm text-muted">/ {title}</span>}
        <span className="ml-auto min-w-0 truncate text-sm text-muted">{user?.name} · {user?.role}</span>
        <button onClick={logout} className="shrink-0 whitespace-nowrap rounded-md border border-border px-3 py-1 text-sm hover:border-primary hover:text-primary">
          Sign out
        </button>
      </header>
      <main className={full ? 'min-h-0 flex-1' : 'mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6'}>{children}</main>
    </div>
  );
}

export const card = 'rounded-lg border border-border bg-surface p-5';
export const btn = 'rounded-md bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-hover disabled:opacity-50';
export const input = 'w-full rounded-md border border-input-border bg-surface px-3 py-2 text-sm text-text focus-visible:border-primary';

/** Page heading with optional description (children) and a "back" link: back = [to, label]. */
export function PageHeader({ title, back, children }) {
  return (
    <>
      <h1 className="mb-1 text-2xl font-semibold">{title}</h1>
      {children && <p className="mb-2 text-muted">{children}</p>}
      {back && <nav aria-label="Breadcrumb" className="mb-4"><Link to={back[0]} className="text-sm text-primary hover:underline">{back[1]}</Link></nav>}
    </>
  );
}
