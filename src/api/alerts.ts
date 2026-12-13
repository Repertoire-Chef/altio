import { useMutation, useQuery } from '@tanstack/react-query';

import type { AlertsResponse, NotificationSettings } from '../../shared/api';
import { useApi } from '@/api/client';
import { queryClient } from '@/api/queries';

/** The Alerts list (last 30 days) and how many are unread (the bell's dot). */
export function useAlerts(enabled = true) {
  const request = useApi();
  return useQuery({ queryKey: ['alerts'], queryFn: () => request<AlertsResponse>('/alerts'), enabled, staleTime: 15_000 });
}

/** Marks every alert read (Alerts was opened). The rows on screen keep their dots until the next visit. */
export function useMarkAlertsRead() {
  const request = useApi();
  return () =>
    request('/alerts/read', { method: 'POST', body: '{}' })
      .then(() =>
        queryClient.setQueryData<AlertsResponse>(['alerts'], (d) => (d ? { ...d, unread: 0 } : d)),
      )
      .catch(() => undefined);
}

/** Profile → Notifications switches. */
export function useNotificationSettings() {
  const request = useApi();
  return useQuery({ queryKey: ['alert-settings'], queryFn: () => request<NotificationSettings>('/alerts/settings') });
}

export function useUpdateNotificationSettings() {
  const request = useApi();
  return useMutation({
    mutationFn: (patch: Partial<NotificationSettings>) =>
      request<NotificationSettings>('/alerts/settings', { method: 'PATCH', body: JSON.stringify(patch) }),
    onMutate: async (patch) => {
      await queryClient.cancelQueries({ queryKey: ['alert-settings'] });
      const before = queryClient.getQueryData<NotificationSettings>(['alert-settings']);
      if (before) queryClient.setQueryData(['alert-settings'], { ...before, ...patch });
      return { before };
    },
    onError: (_e, _patch, ctx) => {
      if (ctx?.before) queryClient.setQueryData(['alert-settings'], ctx.before);
    },
    onSuccess: (data) => queryClient.setQueryData(['alert-settings'], data),
  });
}
