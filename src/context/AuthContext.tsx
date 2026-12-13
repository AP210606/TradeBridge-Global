import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import type { CompanyRecord, NotificationRecord, UserRecord } from '../types/trade';
import { translate, type SupportedLang } from '../i18n/translations';

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

interface AuthContextValue {
  user: Omit<UserRecord, 'passwordHash'> | null;
  company: CompanyRecord | null;
  accessToken: string | null;
  socket: Socket | null;
  onlineUserIds: string[];
  notifications: NotificationRecord[];
  theme: 'light' | 'dark';
  lang: SupportedLang;
  toasts: ToastItem[];
  needsAdminSetup: boolean;
  hasEnvPasscode: boolean;
  setLang: (l: SupportedLang) => void;
  toggleTheme: () => void;
  t: (key: string) => string;
  notify: (message: string, type?: ToastItem['type']) => void;
  dismissToast: (id: string) => void;
  setSession: (data: {
    user: Omit<UserRecord, 'passwordHash'>;
    company: CompanyRecord | null;
    accessToken: string;
    refreshToken: string;
  }) => void;
  logout: () => void;
  refreshProfile: () => Promise<void>;
  refreshBootstrapStatus: () => Promise<void>;
  apiFetch: <T = any>(path: string, init?: RequestInit) => Promise<T>;
  markNotificationRead: (id: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<Omit<UserRecord, 'passwordHash'> | null>(null);
  const [company, setCompany] = useState<CompanyRecord | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const refreshTokenRef = useRef<string | null>(null);
  const [socket, setSocket] = useState<Socket | null>(null);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);
  const [hasEnvPasscode, setHasEnvPasscode] = useState(false);

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('tb_theme') : null;
    return saved === 'dark' ? 'dark' : 'light';
  });

  const [lang, setLangState] = useState<SupportedLang>(() => {
    const saved = typeof window !== 'undefined' ? window.localStorage.getItem('tb_lang') : null;
    return (saved as SupportedLang) || 'en';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    window.localStorage.setItem('tb_theme', theme);
  }, [theme]);

  const setLang = useCallback((l: SupportedLang) => {
    setLangState(l);
    window.localStorage.setItem('tb_lang', l);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'light' ? 'dark' : 'light'));
  }, []);

  const t = useCallback((key: string) => translate(lang, key), [lang]);

  const notify = useCallback((message: string, type: ToastItem['type'] = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 4500);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const refreshBootstrapStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/bootstrap-status');
      if (res.ok) {
        const data = await res.json();
        setNeedsAdminSetup(Boolean(data.needsAdminSetup));
        setHasEnvPasscode(Boolean(data.hasEnvPasscode));
      }
    } catch {
      // ignore network boot race
    }
  }, []);

  useEffect(() => {
    refreshBootstrapStatus();
  }, [refreshBootstrapStatus]);

  const apiFetch = useCallback(
    async <T = any>(urlPath: string, init: RequestInit = {}): Promise<T> => {
      const headers = new Headers(init.headers || {});
      if (accessToken && !headers.has('Authorization')) {
        headers.set('Authorization', `Bearer ${accessToken}`);
      }
      if (!(init.body instanceof FormData) && !headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }

      let res = await fetch(urlPath, { ...init, headers });

      if (res.status === 401 && refreshTokenRef.current) {
        const refRes = await fetch('/api/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken: refreshTokenRef.current }),
        });
        if (refRes.ok) {
          const refData = await refRes.json();
          setAccessToken(refData.accessToken);
          refreshTokenRef.current = refData.refreshToken;
          headers.set('Authorization', `Bearer ${refData.accessToken}`);
          res = await fetch(urlPath, { ...init, headers });
        }
      }

      const contentType = res.headers.get('content-type') || '';
      if (!res.ok) {
        if (contentType.includes('application/json')) {
          const errJson = await res.json();
          throw new Error(errJson.error || `Request failed (${res.status})`);
        }
        throw new Error(`Request failed (${res.status})`);
      }

      if (contentType.includes('application/json')) {
        return res.json() as Promise<T>;
      }
      return res as unknown as T;
    },
    [accessToken]
  );

  const setSession = useCallback(
    (data: {
      user: Omit<UserRecord, 'passwordHash'>;
      company: CompanyRecord | null;
      accessToken: string;
      refreshToken: string;
    }) => {
      setUser(data.user);
      setCompany(data.company);
      setAccessToken(data.accessToken);
      refreshTokenRef.current = data.refreshToken;
    },
    []
  );

  const logout = useCallback(() => {
    setUser(null);
    setCompany(null);
    setAccessToken(null);
    refreshTokenRef.current = null;
    setNotifications([]);
    if (socket) {
      socket.disconnect();
      setSocket(null);
    }
  }, [socket]);

  const refreshProfile = useCallback(async () => {
    if (!accessToken) return;
    try {
      const data = await apiFetch<{ user: Omit<UserRecord, 'passwordHash'>; company: CompanyRecord | null }>(
        '/api/auth/me'
      );
      setUser(data.user);
      setCompany(data.company);
      const nData = await apiFetch<{ notifications: NotificationRecord[] }>('/api/ecosystem/notifications');
      setNotifications(nData.notifications || []);
    } catch {
      // ignore
    }
  }, [accessToken, apiFetch]);

  const markNotificationRead = useCallback(
    async (id: string) => {
      await apiFetch(`/api/ecosystem/notifications/${id}/read`, { method: 'PATCH' });
      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    },
    [apiFetch]
  );

  // Connect Socket.IO whenever accessToken is active
  useEffect(() => {
    if (!accessToken) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
      }
      return;
    }

    const s = io({
      auth: { token: accessToken },
      transports: ['websocket', 'polling'],
    });

    s.on('presence:update', (payload: { onlineUserIds: string[] }) => {
      setOnlineUserIds(payload.onlineUserIds || []);
    });

    s.on('notification:new', (notif: NotificationRecord) => {
      setNotifications((prev) => [notif, ...prev]);
      notify(notif.title, 'info');
    });

    setSocket(s);

    apiFetch<{ notifications: NotificationRecord[] }>('/api/ecosystem/notifications')
      .then((res) => setNotifications(res.notifications || []))
      .catch(() => {});

    return () => {
      s.disconnect();
    };
  }, [accessToken]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <AuthContext.Provider
      value={{
        user,
        company,
        accessToken,
        socket,
        onlineUserIds,
        notifications,
        theme,
        lang,
        toasts,
        needsAdminSetup,
        hasEnvPasscode,
        setLang,
        toggleTheme,
        t,
        notify,
        dismissToast,
        setSession,
        logout,
        refreshProfile,
        refreshBootstrapStatus,
        apiFetch,
        markNotificationRead,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
