import { createContext, createElement, useContext, useEffect, useState } from 'react';
import { api, authStore } from './api';

const Ctx = createContext(null);
const LEVEL = { staff: 1, manager: 2, admin: 3 };

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(undefined); // undefined = กำลังโหลด
  useEffect(() => {
    authStore.load().then(setAuth);
    return authStore.subscribe(setAuth);
  }, []);
  const value = {
    ready: auth !== undefined,
    user: auth?.user || null,
    loginStaff: async (username, password) => authStore.set(await api('/auth/staff/login', { method: 'POST', body: { username, password } })),
    loginCustomer: async (phone, password) => authStore.set(await api('/auth/customer/login', { method: 'POST', body: { phone, password } })),
    register: async (data) => authStore.set(await api('/auth/customer/register', { method: 'POST', body: data })),
    logout: async () => {
      try { await api('/auth/logout', { method: 'POST', body: { refreshToken: authStore.get()?.refreshToken } }); } catch { /* ignore */ }
      await authStore.set(null);
    },
    can: (role) => auth?.user?.kind === 'staff' && LEVEL[auth.user.role] >= LEVEL[role],
  };
  return createElement(Ctx.Provider, { value }, children);
}
export const useAuth = () => useContext(Ctx);
