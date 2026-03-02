'use client';

import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { authApi, setTokens, setOrgId, clearAuth, getAccessToken } from '@/lib/api';
import type { User, Organization } from '@/types';

interface AuthContextType {
  user: User | null;
  org: Organization | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (data: { email: string; password: string; first_name: string; last_name: string; org_name: string }) => Promise<void>;
  logout: () => void;
  setCurrentOrg: (org: Organization) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [org, setOrg] = useState<Organization | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  const loadUser = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setIsLoading(false);
      return;
    }
    try {
      const { data } = await authApi.me();
      setUser(data.user);
      if (data.organization) {
        setOrg(data.organization);
        setOrgId(data.organization.id);
      }
    } catch {
      clearAuth();
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => { loadUser(); }, [loadUser]);

  const login = async (email: string, password: string) => {
    const { data } = await authApi.login(email, password);
    setTokens(data.access_token, data.refresh_token);
    setUser(data.user);
    if (data.organization) {
      setOrg(data.organization);
      setOrgId(data.organization.id);
    }
    router.push('/dashboard/overview');
  };

  const signup = async (signupData: { email: string; password: string; first_name: string; last_name: string; org_name: string }) => {
    const { data } = await authApi.signup(signupData);
    setTokens(data.access_token, data.refresh_token);
    setUser(data.user);
    if (data.organization) {
      setOrg(data.organization);
      setOrgId(data.organization.id);
    }
    router.push('/onboarding');
  };

  const logout = () => {
    clearAuth();
    setUser(null);
    setOrg(null);
    router.push('/auth/login');
  };

  const setCurrentOrg = (newOrg: Organization) => {
    setOrg(newOrg);
    setOrgId(newOrg.id);
  };

  return (
    <AuthContext.Provider
      value={{ user, org, isLoading, isAuthenticated: !!user, login, signup, logout, setCurrentOrg }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider');
  return context;
}
