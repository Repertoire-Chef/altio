import { useSigners } from '@privy-io/expo';
import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import type { MeResponse } from '../../shared/api';

/**
 * Adds the server signer to the user's wallet, once, when the backend says it isn't there yet.
 * It runs in the background with no screen (the Terms cover it). Privy appends signers without
 * checking for duplicates, so it is only tried once per app launch and the backend's answer is
 * re-read afterwards.
 */
export function useServerSigner(me: MeResponse | undefined) {
  const { addSigners } = useSigners();
  const queryClient = useQueryClient();
  const tried = useRef(false);

  const signer = me?.signer;
  const address = me?.wallet?.address;
  const needed = Boolean(signer && !signer.attached && address);

  useEffect(() => {
    if (!needed || !signer || !address || tried.current) return;
    tried.current = true;
    addSigners({ address, signers: [{ signerId: signer.signerId, policyIds: [signer.policyId] }] })
      .then(() => {
        if (__DEV__) console.log('[api] server signer added');
      })
      .catch((e: unknown) => {
        if (__DEV__) console.warn('[api] adding the server signer failed', e instanceof Error ? e.message : e);
      })
      .finally(() => queryClient.invalidateQueries({ queryKey: ['me'] }));
  }, [needed, signer, address, addSigners, queryClient]);
}
