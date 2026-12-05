import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { apiRequest, getAuthToken, setAuthToken } from '@/lib/api';
import type { AuthUser, School } from '@/types/domain';

interface AuthContextValue {
  user: AuthUser | null;
  schools: School[];
  activeSchool: School | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  setActiveSchoolId: (schoolId: string) => void;
  refreshSchools: () => Promise<School[]>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const ACTIVE_SCHOOL_KEY = 'school_studio_active_school';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [schools, setSchools] = useState<School[]>([]);
  const [activeSchoolId, setActiveSchoolIdState] = useState<string>(
    () => localStorage.getItem(ACTIVE_SCHOOL_KEY) || ''
  );
  const [loading, setLoading] = useState(true);

  const loadSchools = useCallback(async (currentUser: AuthUser) => {
    const res = await apiRequest<{ schools: School[] }>('/api/schools');
    setSchools(res.schools);
    const saved = localStorage.getItem(ACTIVE_SCHOOL_KEY);
    const preferred =
      res.schools.find((s) => s._id === saved) ||
      res.schools.find((s) => s._id === currentUser.schoolId) ||
      res.schools[0];
    if (preferred) {
      setActiveSchoolIdState(preferred._id);
      localStorage.setItem(ACTIVE_SCHOOL_KEY, preferred._id);
    }
    return res.schools;
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setSchools([]);
      setLoading(false);
      return;
    }
    try {
      const { user: fetchedUser } = await apiRequest<{ user: AuthUser }>('/api/auth/me');
      setUser(fetchedUser);
      await loadSchools(fetchedUser);
    } catch {
      setAuthToken(null);
      setUser(null);
      setSchools([]);
    } finally {
      setLoading(false);
    }
  }, [loadSchools]);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(
    async (email: string, password: string) => {
      const { token, user: loggedIn } = await apiRequest<{ token: string; user: AuthUser }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        }
      );
      setAuthToken(token);
      setUser(loggedIn);
      await loadSchools(loggedIn);
      return loggedIn;
    },
    [loadSchools]
  );

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    setSchools([]);
    localStorage.removeItem(ACTIVE_SCHOOL_KEY);
  }, []);

  const setActiveSchoolId = useCallback((id: string) => {
    setActiveSchoolIdState(id);
    localStorage.setItem(ACTIVE_SCHOOL_KEY, id);
  }, []);

  const refreshSchools = useCallback(async () => {
    if (!user) return [];
    return loadSchools(user);
  }, [user, loadSchools]);

  const activeSchool = schools.find((s) => s._id === activeSchoolId) || schools[0] || null;

  return (
    <AuthContext.Provider
      value={{
        user,
        schools,
        activeSchool,
        loading,
        login,
        logout,
        setActiveSchoolId,
        refreshSchools,
        refreshUser,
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
