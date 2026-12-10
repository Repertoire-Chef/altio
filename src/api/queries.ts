import { QueryClient, useQuery } from '@tanstack/react-query';

import type { BalanceResponse, MeResponse } from '../../shared/api';
import { useApi } from '@/api/client';

export const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: 2, staleTime: 30_000 } },
});

/** The signed-in user as the backend sees them. Calling it also registers the user on the backend. */
export function useMe(enabled: boolean) {
  const request = useApi();
  return useQuery({ queryKey: ['me'], queryFn: () => request<MeResponse>('/me'), enabled });
}

/** The user's cash and holdings in dollars, read from the chain by the server. */
export function useBalance() {
  const request = useApi();
  return useQuery({ queryKey: ['balance'], queryFn: () => request<BalanceResponse>('/balance'), staleTime: 15_000 });
}

/** Cash in dollars, or null until the balance has loaded. */
export function useCash(): number | null {
  const { data } = useBalance();
  return data ? Number(data.cash.usd) : null;
}
