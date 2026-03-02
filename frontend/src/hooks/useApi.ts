import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  dashboardApi, customersApi, alertsApi, playbooksApi,
  notificationsApi, orgApi, settingsApi, integrationsApi,
  onboardingApi, billingApi, adminApi,
} from '@/lib/api';

// dashboard hooks
export const useDashboardOverview = () =>
  useQuery({ queryKey: ['dashboard', 'overview'], queryFn: () => dashboardApi.overview().then(r => r.data), staleTime: 60000 });

export const useCohorts = () =>
  useQuery({ queryKey: ['dashboard', 'cohorts'], queryFn: () => dashboardApi.cohorts().then(r => r.data) });

export const useConcentration = () =>
  useQuery({ queryKey: ['dashboard', 'concentration'], queryFn: () => dashboardApi.concentration().then(r => r.data) });

export const usePaymentAnalytics = () =>
  useQuery({ queryKey: ['dashboard', 'payments'], queryFn: () => dashboardApi.payments().then(r => r.data) });

export const useForecasts = () =>
  useQuery({ queryKey: ['dashboard', 'forecasts'], queryFn: () => dashboardApi.forecasts().then(r => r.data) });

// customer hooks
export const useCustomers = (params?: Record<string, any>) =>
  useQuery({ queryKey: ['customers', params], queryFn: () => customersApi.list(params).then(r => r.data) });

export const useCustomer = (id: string) =>
  useQuery({ queryKey: ['customer', id], queryFn: () => customersApi.get(id).then(r => r.data), enabled: !!id });

export const useRiskTable = () =>
  useQuery({ queryKey: ['customers', 'risk-table'], queryFn: () => customersApi.riskTable().then(r => r.data) });

export const useExpansionCandidates = () =>
  useQuery({ queryKey: ['customers', 'expansion'], queryFn: () => customersApi.expansion().then(r => r.data) });

// alert hooks
export const useAlerts = (params?: Record<string, any>) =>
  useQuery({ queryKey: ['alerts', params], queryFn: () => alertsApi.list(params).then(r => r.data) });

export const useUpdateAlert = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => alertsApi.update(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alerts'] }),
  });
};

export const useMarkAllAlertsRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => alertsApi.markAllRead(),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['alerts'] }),
  });
};

// playbook hooks
export const usePlaybooks = () =>
  useQuery({ queryKey: ['playbooks'], queryFn: () => playbooksApi.list().then(r => r.data) });

export const usePlaybook = (id: string) =>
  useQuery({ queryKey: ['playbook', id], queryFn: () => playbooksApi.get(id).then(r => r.data), enabled: !!id });

export const useCreatePlaybook = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => playbooksApi.create(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['playbooks'] }),
  });
};

export const useUpdatePlaybook = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => playbooksApi.update(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['playbooks'] }),
  });
};

export const useDeletePlaybook = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => playbooksApi.delete(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['playbooks'] }),
  });
};

// notification hooks
export const useNotifications = () =>
  useQuery({ queryKey: ['notifications'], queryFn: () => notificationsApi.list().then(r => r.data) });

export const useUnreadCount = () =>
  useQuery({ queryKey: ['notifications', 'unread'], queryFn: () => notificationsApi.unreadCount().then(r => r.data), refetchInterval: 30000 });

export const useMarkNotificationRead = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['notifications'] });
      qc.invalidateQueries({ queryKey: ['notifications', 'unread'] });
    },
  });
};

// organization hooks
export const useOrganization = () =>
  useQuery({ queryKey: ['organization'], queryFn: () => orgApi.get().then(r => r.data) });

export const useMembers = () =>
  useQuery({ queryKey: ['members'], queryFn: () => orgApi.members().then(r => r.data) });

export const useInviteMember = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ email, role }: { email: string; role: string }) => orgApi.invite(email, role),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['members'] }),
  });
};

// settings hooks
export const useUpdateProfile = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (data: any) => settingsApi.updateProfile(data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['auth'] }),
  });
};

// integration hooks
export const useStripeStatus = () =>
  useQuery({ queryKey: ['stripe', 'status'], queryFn: () => integrationsApi.stripeStatus().then(r => r.data) });

export const useSyncStripe = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => integrationsApi.syncStripe(),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['stripe'] });
      qc.invalidateQueries({ queryKey: ['customers'] });
    },
  });
};

// onboarding hooks
export const useOnboardingStatus = () =>
  useQuery({ queryKey: ['onboarding'], queryFn: () => onboardingApi.status().then(r => r.data) });

// billing hooks
export const useBillingPlans = () =>
  useQuery({ queryKey: ['billing', 'plans'], queryFn: () => billingApi.plans().then(r => r.data) });

export const useCurrentSubscription = () =>
  useQuery({ queryKey: ['billing', 'current'], queryFn: () => billingApi.current().then(r => r.data) });

// admin hooks
export const useAdminOrgs = () =>
  useQuery({ queryKey: ['admin', 'orgs'], queryFn: () => adminApi.orgs().then(r => r.data) });

export const useFeatureFlags = () =>
  useQuery({ queryKey: ['admin', 'flags'], queryFn: () => adminApi.featureFlags().then(r => r.data) });

export const useUpdateFeatureFlag = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, data }: { id: string; data: any }) => adminApi.updateFlag(id, data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin', 'flags'] }),
  });
};

export const useAdminStats = () =>
  useQuery({ queryKey: ['admin', 'stats'], queryFn: () => adminApi.stats().then(r => r.data) });

export const useAuditLogs = (params?: Record<string, any>) =>
  useQuery({ queryKey: ['audit-logs', params], queryFn: () => adminApi.auditLogs(params).then(r => r.data) });
