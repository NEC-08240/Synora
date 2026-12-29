import { createContext, useContext, useEffect, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { api, setUnauthorizedHandler } from './api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined); // undefined = loading, null = anonymous
  const [expired, setExpired] = useState(false); // true after a 401 on a signed-in session
  const [unreachable, setUnreachable] = useState(false);

  useEffect(() => {
    setUnauthorizedHandler(() => { setExpired(true); setUser(null); });
    return () => setUnauthorizedHandler(null);
  }, []);

  // Only a 401 means signed out; a network or server error must not look like it.
  const loadMe = () => {
    setUnreachable(false);
    api('GET', '/auth/me')
      .then((d) => setUser(d.user))
      .catch((e) => (e.status === 401 ? setUser(null) : setUnreachable(true)));
  };
  useEffect(loadMe, []);

  const login = async (email, password) => {
    const d = await api('POST', '/auth/login', { email, password });
    setExpired(false);
    setUser(d.user);
    return d.user;
  };
  const logout = async () => {
    // A failed sign-out leaves the cookie in place, so stay signed in and let the caller say so.
    await api('POST', '/auth/logout').catch((e) => { if (e.status !== 401) throw e; });
    setExpired(false);
    setUser(null);
  };

  if (unreachable) {
    return (
      <div role="alert" className="p-8">
        <p>Synora could not reach the server.</p>
        <button onClick={loadMe} className="mt-3 rounded-md border px-3 py-1.5 text-sm font-medium">Try again</button>
      </div>
    );
  }
  return <AuthContext.Provider value={{ user, expired, login, logout }}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);

export const homeFor = (role) => (role === 'Student' ? '/learn' : '/manage');

export function RequireRole({ roles, children }) {
  const { user } = useAuth();
  const location = useLocation();
  if (user === undefined) return <p className="p-8 text-muted-foreground">Loading…</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user.role)} replace />;
  return children;
}
