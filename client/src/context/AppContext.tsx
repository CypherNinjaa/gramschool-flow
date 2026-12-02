import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useTranslation } from 'react-i18next';
import {
  clearWorkspaceData,
  db,
  getMetaValue,
  setMetaValue,
} from '../db/database';
import {
  api,
  ApiError,
  clearAuthSession,
  getAuthToken,
  getSavedUser,
  isSimulatedOffline,
  OfflineError,
  saveAuthSession,
  SIMULATED_OFFLINE_KEY,
} from '../services/api';
import { bootstrapWorkspace, syncNow } from '../services/syncManager';
import type { ClassRoom, Language, School, User } from '../types/domain';

interface SyncFeedback {
  type: 'success' | 'warning' | 'error';
  message: string;
}

interface AppContextValue {
  user: User | null;
  school: School | null;
  classes: ClassRoom[];
  selectedClassId: string;
  setSelectedClassId: (classId: string) => void;
  language: Language;
  toggleLanguage: () => Promise<void>;
  setLanguage: (lang: Language) => Promise<void>;
  navigatorOnline: boolean;
  simulatedOffline: boolean;
  effectiveOnline: boolean;
  toggleSimulatedOffline: () => void;
  isSyncing: boolean;
  isBootstrapping: boolean;
  pendingOutboxCount: number;
  unreadNotificationsCount: number;
  unresolvedConflictsCount: number;
  lastSyncedAt?: string;
  syncFeedback: SyncFeedback | null;
  clearSyncFeedback: () => void;
  triggerSync: () => Promise<void>;
  loginWithCredentials: (phone: string, password: string) => Promise<void>;
  registerAccount: (payload: {
    name: string;
    phone: string;
    password: string;
    role: 'teacher' | 'headmaster';
    preferredLanguage: Language;
  }) => Promise<void>;
  logout: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

const SELECTED_CLASS_KEY = 'gs_selected_class_id';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { i18n, t } = useTranslation();

  const [user, setUser] = useState<User | null>(() => getSavedUser());
  const [navigatorOnline, setNavigatorOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [simulatedOffline, setSimulatedOffline] = useState<boolean>(() =>
    isSimulatedOffline()
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [isBootstrapping, setIsBootstrapping] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<SyncFeedback | null>(null);
  const [selectedClassId, setSelectedClassIdState] = useState<string>(() => {
    try {
      return localStorage.getItem(SELECTED_CLASS_KEY) || '';
    } catch {
      return '';
    }
  });

  const language: Language = i18n.language === 'en' ? 'en' : 'hi';
  const effectiveOnline = navigatorOnline && !simulatedOffline;

  const classes = useLiveQuery(() => db.classes.orderBy('grade').toArray(), [], []) ?? [];
  const schoolMeta = useLiveQuery(() => getMetaValue<School>('school'), [], undefined);
  const lastSyncedAt = useLiveQuery(
    () => getMetaValue<string>('lastSyncedAt'),
    [],
    undefined
  );
  const pendingOutboxCount = useLiveQuery(() => db.outbox.count(), [], 0) ?? 0;
  const unreadNotificationsCount =
    useLiveQuery(
      () =>
        db.notifications
          .filter((item) => item.status !== 'acknowledged' && item.status !== 'completed')
          .count(),
      [],
      0
    ) ?? 0;
  const unresolvedConflictsCount =
    useLiveQuery(
      () => db.syncConflicts.filter((item) => !item.resolved).count(),
      [],
      0
    ) ?? 0;

  const setSelectedClassId = useCallback((classId: string) => {
    setSelectedClassIdState(classId);
    try {
      localStorage.setItem(SELECTED_CLASS_KEY, classId);
    } catch {
      // Ignore storage error
    }
  }, []);

  // Auto-select first accessible class when classes load
  useEffect(() => {
    if (classes.length === 0) return;
    const stillExists = classes.some((c) => c._id === selectedClassId);
    if (!stillExists) {
      const assignedId = user?.assignedClassIds?.[0];
      const match = assignedId ? classes.find((c) => c._id === assignedId) : undefined;
      setSelectedClassId(match ? match._id : classes[0]._id);
    }
  }, [classes, selectedClassId, setSelectedClassId, user]);

  const applyLanguage = useCallback(
    async (nextLang: Language) => {
      await i18n.changeLanguage(nextLang);
      setUser((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, preferredLanguage: nextLang };
        const token = getAuthToken();
        if (token) saveAuthSession(token, updated);
        return updated;
      });
      if (effectiveOnline && getAuthToken()) {
        try {
          await api.updateLanguage(nextLang);
        } catch {
          // Local language toggle always works immediately even if network update drops
        }
      }
    },
    [effectiveOnline, i18n]
  );

  const toggleLanguage = useCallback(async () => {
    const next: Language = language === 'hi' ? 'en' : 'hi';
    await applyLanguage(next);
  }, [applyLanguage, language]);

  const triggerSync = useCallback(async () => {
    if (!getAuthToken() || !effectiveOnline) return;
    setIsSyncing(true);
    try {
      const result = await syncNow();
      if (result.skippedOffline) return;

      if (result.errorMessage || result.failed > 0) {
        setSyncFeedback({
          type: 'error',
          message: t('connectivity.syncError'),
        });
      } else if (result.conflicts > 0) {
        setSyncFeedback({
          type: 'warning',
          message: t('connectivity.syncConflictNotice', { count: result.conflicts }),
        });
      } else if (result.accepted > 0) {
        setSyncFeedback({
          type: 'success',
          message: t('connectivity.syncDone', { accepted: result.accepted }),
        });
      }
    } finally {
      setIsSyncing(false);
    }
  }, [effectiveOnline, t]);

  // Network listeners
  useEffect(() => {
    const handleOnline = () => {
      setNavigatorOnline(true);
    };
    const handleOffline = () => {
      setNavigatorOnline(false);
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Automatically flush outbox whenever effectiveOnline becomes true
  useEffect(() => {
    if (effectiveOnline && user && getAuthToken()) {
      void triggerSync();
    }
  }, [effectiveOnline, user, triggerSync]);

  // Hydrate initial session on mount
  useEffect(() => {
    const token = getAuthToken();
    const cachedUser = getSavedUser();
    if (!token || !cachedUser) return;

    if (cachedUser.preferredLanguage && cachedUser.preferredLanguage !== i18n.language) {
      void i18n.changeLanguage(cachedUser.preferredLanguage);
    }

    if (!effectiveOnline) return;

    let cancelled = false;
    (async () => {
      setIsBootstrapping(true);
      try {
        const meRes = await api.fetchMe();
        if (cancelled) return;
        setUser(meRes.user);
        saveAuthSession(token, meRes.user);
        const classCount = await db.classes.count();
        if (classCount === 0) {
          await bootstrapWorkspace();
        } else {
          await syncNow();
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          clearAuthSession();
          await clearWorkspaceData();
          if (!cancelled) setUser(null);
        }
      } finally {
        if (!cancelled) setIsBootstrapping(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // Run once on startup
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleSimulatedOffline = useCallback(() => {
    setSimulatedOffline((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIMULATED_OFFLINE_KEY, next ? 'true' : 'false');
      } catch {
        // Ignore storage error
      }
      return next;
    });
  }, []);

  const loginWithCredentials = useCallback(
    async (phone: string, password: string) => {
      const res = await api.login({ phone: phone.trim(), password });
      saveAuthSession(res.token, res.user);
      setUser(res.user);
      await i18n.changeLanguage(res.user.preferredLanguage || 'hi');
      setIsBootstrapping(true);
      try {
        await bootstrapWorkspace();
      } catch (err) {
        if (!(err instanceof OfflineError)) {
          // Non-fatal if bootstrap temporarily unavailable after auth
        }
      } finally {
        setIsBootstrapping(false);
      }
    },
    [i18n]
  );

  const registerAccount = useCallback(
    async (payload: {
      name: string;
      phone: string;
      password: string;
      role: 'teacher' | 'headmaster';
      preferredLanguage: Language;
    }) => {
      const res = await api.register(payload);
      saveAuthSession(res.token, res.user);
      setUser(res.user);
      await i18n.changeLanguage(res.user.preferredLanguage || payload.preferredLanguage);
      setIsBootstrapping(true);
      try {
        await bootstrapWorkspace();
      } finally {
        setIsBootstrapping(false);
      }
    },
    [i18n]
  );

  const logout = useCallback(async () => {
    clearAuthSession();
    await clearWorkspaceData();
    await setMetaValue('lastSyncedAt', undefined);
    setUser(null);
    setSelectedClassId('');
    setSyncFeedback(null);
  }, [setSelectedClassId]);

  const clearSyncFeedback = useCallback(() => setSyncFeedback(null), []);

  const value = useMemo<AppContextValue>(
    () => ({
      user,
      school: schoolMeta ?? null,
      classes,
      selectedClassId,
      setSelectedClassId,
      language,
      toggleLanguage,
      setLanguage: applyLanguage,
      navigatorOnline,
      simulatedOffline,
      effectiveOnline,
      toggleSimulatedOffline,
      isSyncing,
      isBootstrapping,
      pendingOutboxCount,
      unreadNotificationsCount,
      unresolvedConflictsCount,
      lastSyncedAt,
      syncFeedback,
      clearSyncFeedback,
      triggerSync,
      loginWithCredentials,
      registerAccount,
      logout,
    }),
    [
      user,
      schoolMeta,
      classes,
      selectedClassId,
      setSelectedClassId,
      language,
      toggleLanguage,
      applyLanguage,
      navigatorOnline,
      simulatedOffline,
      effectiveOnline,
      toggleSimulatedOffline,
      isSyncing,
      isBootstrapping,
      pendingOutboxCount,
      unreadNotificationsCount,
      unresolvedConflictsCount,
      lastSyncedAt,
      syncFeedback,
      clearSyncFeedback,
      triggerSync,
      loginWithCredentials,
      registerAccount,
      logout,
    ]
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used within AppProvider');
  }
  return ctx;
}
