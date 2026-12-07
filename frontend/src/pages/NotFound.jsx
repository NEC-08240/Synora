import { Link } from 'react-router-dom';
import { btn, usePageTitle } from '../components/Shell.jsx';

/** Fallback for unknown URLs; works signed out (the home link redirects by role or to sign-in). */
export default function NotFound() {
  usePageTitle('Page not found');
  return (
    <main className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
      <p className="text-5xl font-semibold text-primary" aria-hidden="true">404</p>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="max-w-sm text-muted-foreground">This page does not exist, or the link has moved.</p>
      <Link to="/" className={btn}>Go to my home</Link>
    </main>
  );
}
