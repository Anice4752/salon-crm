import { createContext, useContext, useEffect, useState } from 'react';
import { api, authStore } from './api.js';

const AuthCtx = createContext(null);
export const ROLE_LEVEL = { staff: 1, manager: 2, admin: 3 };

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(authStore.get());
  useEffect(() => {
    const h = () => setAuth(authStore.get());
    window.addEventListener('auth-changed', h);
    return () => window.removeEventListener('auth-changed', h);
  }, []);

  const value = {
    user: auth?.user || null,
    async loginStaff(username, password) { authStore.set(await api('/auth/staff/login', { method: 'POST', body: { username, password } })); },
    async loginCustomer(phone, password) { authStore.set(await api('/auth/customer/login', { method: 'POST', body: { phone, password } })); },
    async registerCustomer(data) { authStore.set(await api('/auth/customer/register', { method: 'POST', body: data })); },
    async logout() {
      const a = authStore.get();
      try { await api('/auth/logout', { method: 'POST', body: { refreshToken: a?.refreshToken } }); } catch { /* ignore */ }
      authStore.set(null);
    },
    can(minRole) { return auth?.user?.kind === 'staff' && ROLE_LEVEL[auth.user.role] >= ROLE_LEVEL[minRole]; },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
