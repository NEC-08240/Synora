import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Wordmark, btn, input, usePageTitle } from '../components/Shell.jsx';
import { ArrowRight } from 'lucide-react';
import Orb from '../components/Orb.jsx';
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
    <main className="grid min-h-full gap-4 p-4 sm:p-6 lg:grid-cols-[1.15fr_1fr] lg:gap-6">
      {/* Brand panel: white card with the dot grid and the orb; compact on phones. */}
      <div className="relative flex flex-col overflow-hidden rounded-[var(--radius-card)] border border-border bg-card px-6 py-6 shadow-[var(--shadow-card)] lg:justify-between lg:p-14">
        <div aria-hidden="true" className="dot-grid pointer-events-none absolute inset-0 [mask-image:linear-gradient(120deg,black,transparent_65%)]" />
        <Wordmark size={26} className="relative" />
        <div className="relative mt-6 flex items-center gap-5 lg:mt-0 lg:block">
          <Orb size={200} className="mb-10 hidden lg:block" />
          <Orb size={64} className="lg:hidden" />
          <div>
            <p className="eyebrow">Voice tutor · Practice · Progress</p>
            <p className="mt-2 max-w-[16ch] font-display text-2xl font-bold leading-[1.05] tracking-tight lg:text-[3.25rem]">Learn to code with a tutor that <span className="text-primary">knows your lesson.</span></p>
          </div>
        </div>
        <p className="relative mt-4 hidden text-xs text-muted-foreground lg:block">Voice is processed by Google Gemini. Synora listens only while the mic is on.</p>
      </div>
      <div className="flex items-start justify-center lg:items-center">
        <form onSubmit={submit} className="rise w-full max-w-sm space-y-5 rounded-[var(--radius-card)] border border-border bg-card p-6 shadow-[var(--shadow-raised)] sm:p-8">
          <div>
            <h1 className="text-[1.75rem]">Sign in</h1>
            <p className="mt-1 text-sm text-muted-foreground">Use your institute account to continue learning or managing courses.</p>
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
          <button className={`${btn} h-10 w-full`} disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}{!busy && <ArrowRight aria-hidden="true" />}</button>
        </form>
      </div>
    </main>
  );
}
