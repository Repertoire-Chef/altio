import { QueryClient, useQuery } from '@tanstack/react-query';

import type { MeResponse } from '../../shared/api';
import { useApi } from '@/api/client';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, staleTime: 30_000 } },
});

/** The signed-in user as the backend sees them. Calling it also registers the user on the backend. */
export function useMe(enabled: boolean) {
  const request = useApi();
  return useQuery({ queryKey: ['me'], queryFn: () => request<MeResponse>('/me'), enabled });
}
