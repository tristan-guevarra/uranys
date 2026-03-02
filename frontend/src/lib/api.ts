import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import Cookies from 'js-cookie';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 30000,
});

// token management
export const getAccessToken = () => Cookies.get('access_token');
export const getRefreshToken = () => Cookies.get('refresh_token');
export const getOrgId = () => Cookies.get('org_id');

export const setTokens = (access: string, refresh: string) => {
  Cookies.set('access_token', access, { expires: 1, sameSite: 'strict' });
  Cookies.set('refresh_token', refresh, { expires: 7, sameSite: 'strict' });
};

export const setOrgId = (orgId: string) => {
  Cookies.set('org_id', orgId, { expires: 30, sameSite: 'strict' });
};

export const clearAuth = () => {
  Cookies.remove('access_token');
  Cookies.remove('refresh_token');
  Cookies.remove('org_id');
};

// request interceptor
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const token = getAccessToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  const orgId = getOrgId();
  if (orgId) {
    config.headers['X-Org-ID'] = orgId;
  }
  return config;
});

// response interceptor (token refresh)
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token!);
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string) => {
              originalRequest.headers.Authorization = `Bearer ${token}`;
              resolve(api(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      const refreshToken = getRefreshToken();
      if (!refreshToken) {
        clearAuth();
        if (typeof window !== 'undefined') window.location.href = '/auth/login';
        return Promise.reject(error);
      }

      try {
        const { data } = await axios.post(`${API_BASE}/auth/refresh`, {
          refresh_token: refreshToken,
        });
        setTokens(data.access_token, data.refresh_token);
        processQueue(null, data.access_token);
        originalRequest.headers.Authorization = `Bearer ${data.access_token}`;
        return api(originalRequest);
      } catch (refreshError) {
        processQueue(refreshError, null);
        clearAuth();
        if (typeof window !== 'undefined') window.location.href = '/auth/login';
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

// api functions

// auth
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  signup: (data: { email: string; password: string; first_name: string; last_name: string; org_name: string }) =>
    api.post('/auth/signup', data),
  me: () => api.get('/auth/me'),
  refresh: (refresh_token: string) =>
    api.post('/auth/refresh', { refresh_token }),
  forgotPassword: (email: string) =>
    api.post('/auth/forgot-password', { email }),
};

// dashboard
export const dashboardApi = {
  overview: () => api.get('/dashboard/overview'),
  cohorts: () => api.get('/dashboard/cohorts'),
  concentration: () => api.get('/dashboard/concentration'),
  payments: () => api.get('/dashboard/payments'),
  forecasts: () => api.get('/dashboard/forecasts'),
};

// customers
export const customersApi = {
  list: (params?: Record<string, any>) => api.get('/customers', { params }),
  get: (id: string) => api.get(`/customers/${id}`),
  riskTable: () => api.get('/customers/risk-table'),
  expansion: () => api.get('/customers/expansion'),
};

// alerts
export const alertsApi = {
  list: (params?: Record<string, any>) => api.get('/alerts', { params }),
  update: (id: string, data: any) => api.patch(`/alerts/${id}`, data),
  markAllRead: () => api.post('/alerts/mark-all-read'),
};

// playbooks
export const playbooksApi = {
  list: () => api.get('/playbooks'),
  get: (id: string) => api.get(`/playbooks/${id}`),
  create: (data: any) => api.post('/playbooks', data),
  update: (id: string, data: any) => api.patch(`/playbooks/${id}`, data),
  delete: (id: string) => api.delete(`/playbooks/${id}`),
};

// notifications
export const notificationsApi = {
  list: () => api.get('/notifications'),
  unreadCount: () => api.get('/notifications/count'),
  markRead: (id: string) => api.patch(`/notifications/${id}/read`),
};

// organization
export const orgApi = {
  get: () => api.get('/organization'),
  update: (data: any) => api.patch('/organization', data),
  members: () => api.get('/organization/members'),
  invite: (email: string, role: string) =>
    api.post('/organization/invite', { email, role }),
  removeMember: (userId: string) =>
    api.delete(`/organization/members/${userId}`),
};

// settings
export const settingsApi = {
  getNotifications: () => api.get('/settings/notifications'),
  updateNotifications: (data: any) => api.put('/settings/notifications', data),
  updateProfile: (data: any) => api.patch('/settings/profile', data),
  updateModelWeights: (data: any) => api.put('/settings/model-weights', data),
};

// integrations
export const integrationsApi = {
  stripeStatus: () => api.get('/integrations/stripe/status'),
  connectStripe: (code?: string) => api.post('/integrations/stripe/connect', code ? { code } : {}),
  syncStripe: () => api.post('/integrations/stripe/sync'),
  syncLogs: () => api.get('/integrations/stripe/sync-logs'),
};

// onboarding
export const onboardingApi = {
  status: () => api.get('/onboarding/status'),
  completeStep: (data: any) =>
    api.post('/onboarding/step', data),
};

// billing
export const billingApi = {
  plans: () => api.get('/billing/plans'),
  current: () => api.get('/billing/current'),
  checkout: (data: any) => api.post('/billing/checkout', data),
};

// admin
export const adminApi = {
  orgs: () => api.get('/admin/organizations'),
  featureFlags: () => api.get('/admin/feature-flags'),
  updateFlag: (id: string, data: any) => api.patch(`/admin/feature-flags/${id}`, data),
  users: () => api.get('/admin/users'),
  stats: () => api.get('/admin/stats'),
  auditLogs: (params?: Record<string, any>) => api.get('/audit-logs', { params }),
};

export default api;
