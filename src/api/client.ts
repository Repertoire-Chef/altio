import { useCallback } from 'react';

import type { ApiError } from '../../shared/api';
import { useAuth } from '@/auth/AuthProvider';

/**
 * Backend base URL. Locally the server runs on the computer at :8787; on a device or emulator run
 * `adb reverse tcp:8787 tcp:8787` so 127.0.0.1 reaches it.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://127.0.0.1:8787';

export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    message: string,
    /** The server's JSON error body, e.g. `{ error, reason }` from POST /deposits/prepare. */
    readonly body?: unknown,
  ) {
    super(message);
  }
}

/** Returns `request(path, init)`: calls the backend with the user's Privy access token. */
export function useApi() {
  const { getAccessToken } = useAuth();
  return useCallback(
    async <T>(path: string, init: RequestInit = {}): Promise<T> => {
      const token = await getAccessToken();
      const res = await fetch(`${API_URL}${path}`, {
        ...init,
        headers: {
          'content-type': 'application/json',
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...init.headers,
        },
      });
      const body = (await res.json().catch(() => null)) as T | ApiError | null;
      if (!res.ok) {
        const message = body && typeof body === 'object' && 'error' in body ? body.error : `Request failed (${res.status})`;
        throw new ApiRequestError(res.status, message, body);
      }
      return body as T;
    },
    [getAccessToken],
  );
}
