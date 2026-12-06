import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { btn, input, usePageTitle } from '../components/Shell.jsx';
import { homeFor, useAuth } from '../auth.jsx';
import { SESSION_EXPIRED_MESSAGE } from '../uiState.js';

/** Maps a failed login to user-facing text; the server's "not active" message is shown as-is. */
function loginErrorMessage(err) {
  if (err.status === 401) return /not active/i.test(err.message) ? err.message : 'Invalid email or password.';
  if (err.status === 429) return 'Too many attempts, try later.';
  return 'Sign-in failed. Please try again.';
}

/** SCR-01 Auth & Gateway: single login form, role-based redirect. */
export default function Login() {
  const { user, expired, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  usePageTitle('Sign in');
  if (user) return <Navigate to={homeFor(user.role)} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const u = await login(email, password);
      // Only honour a remembered path the role can actually open.
      const from = u.role === 'Student' ? location.state?.from : null;
      navigate(from ?? homeFor(u.role), { replace: true });
    } catch (err) {
      setError(loginErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="flex h-full flex-col items-center justify-center p-4 sm:p-6">
      <p className="mb-6 flex items-center gap-2 text-xl font-semibold tracking-tight"><span aria-hidden="true" className="h-7 w-7 rounded-lg bg-primary" />Synora</p>
      <form onSubmit={submit} className="w-full max-w-sm space-y-5 rounded-[var(--radius-card)] border border-border bg-surface p-6 shadow-[var(--shadow-card)] sm:p-8">
        <div>
          <h1 className="text-2xl font-semibold">Sign in</h1>
          <p className="mt-1 text-sm text-muted">Use your institute account to continue learning or managing courses.</p>
        </div>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">Email</span>
          <input className={input} type="email" required autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="block text-sm">
          <span className="mb-1.5 block font-medium">Password</span>
          <input className={input} type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {expired && !error && <p role="status" className="alert alert-warning">{SESSION_EXPIRED_MESSAGE}</p>}
        {error && <p role="alert" className="alert">{error}</p>}
        <button className={`${btn} w-full`} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </main>
  );
}
