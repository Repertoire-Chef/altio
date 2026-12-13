import { useQueryClient } from '@tanstack/react-query';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { SaleResponse } from '../../../shared/api';
import { ApiRequestError, useApi } from '@/api/client';
import { SALE_FAILURE, sendSale, type SellParams } from '@/api/sales';
import { Button } from '@/components/Button';
import { Icon } from '@/components/icons/Icon';
import { NoteCard, ResultSky, Rise, SLOW_NOTE, SlideIn, useResultRun, WaitSteps } from '@/components/ResultFlyThrough';
import { Tap } from '@/components/Tap';
import { useStrategy } from '@/features/funds/strategies';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { orbTxUrl } from '@/lib/address';
import { usd } from '@/lib/format';
import { colors, spacing, type } from '@/theme';

/** Sell result — design/screens/Sell-Result / -Failure (the Withdraw fly-through). */
export default function SellResult() {
  const params = useLocalSearchParams<SellParams>();
  const fund = useStrategy(params.fund);
  const name = fund?.name ?? 'this fund';
  const all = params.all === '1';
  const request = useApi();
  const queryClient = useQueryClient();
  const [sale, setSale] = useState<SaleResponse | null>(null);
  const [reason, setReason] = useState<string>(SALE_FAILURE.other);
  const { paddingBottom } = useEdgePadding(0, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const backToFund = useCallback(() => {
    router.dismissAll();
    router.push(`/fund/${params.fund}`);
  }, [params.fund]);
  const { phase, elapsed } = useResultRun(async () => {
    try {
      let s = await sendSale(request, { strategyId: params.fund, amount: all ? undefined : params.amount, all, idempotencyKey: params.key ?? '' });
      // Still on its way: ask again until it lands or fails (the server re-sends it until its blockhash expires,
      // about a minute). Solana drops some transactions, so "sent" is not "sold".
      for (let i = 0; s.status === 'sent' || s.status === 'pending'; i++) {
        if (i >= 60) return 'fail';
        await new Promise((r) => setTimeout(r, 3000));
        s = await request<SaleResponse>(`/sales/${s.id}`).catch(() => s);
      }
      setSale(s);
      if (s.status === 'failed') setReason(SALE_FAILURE[s.reason ?? 'other']);
      return s.status === 'confirmed' ? 'ok' : 'fail';
    } catch (e) {
      // The server's refusals are short lines written for people ("Max $10.00").
      if (e instanceof ApiRequestError && e.status < 500) setReason(e.message);
      if (__DEV__) console.warn('[api] sale failed', e instanceof Error ? e.message : e);
      return 'fail';
    } finally {
      for (const key of ['balance', 'activity', 'holdings', 'history', 'saleQuote']) queryClient.invalidateQueries({ queryKey: [key] });
    }
  }, backToFund);

  const selling = all ? 'All' : usd(Number(params.amount) || 0);
  const got = usd(Number(sale?.receivedUsd ?? sale?.amountUsd ?? 0));
  const t = phase === 'wait' ? [200, 350, 500] : [1500, 1650, 1800];

  return (
    <View style={styles.screen}>
      <ResultSky phase={phase} />
      <View style={[styles.body, { paddingBottom }]}>
        <View key={phase} style={styles.copy}>
          {phase === 'wait' ? (
            <>
              <View style={styles.heading}>
                <Rise delay={t[0]}>
                  <Text role="heading" style={[type.waitTitle, styles.ink]}>
                    Selling…
                  </Text>
                </Rise>
                <Rise delay={t[1]}>
                  <Text style={[type.resultBody, styles.muted]}>{all ? `All of ${name}` : `${selling} of ${name}`}</Text>
                </Rise>
              </View>
              <Rise delay={t[2]}>
                <WaitSteps elapsed={elapsed} first={`Selling ${name}`} second="Adding to cash" />
              </Rise>
              {elapsed >= 10 ? (
                <Rise delay={0}>
                  <Text style={[type.small, styles.slow]}>{SLOW_NOTE}</Text>
                </Rise>
              ) : null}
            </>
          ) : phase === 'ok' ? (
            <>
              <View style={styles.heading}>
                <Rise delay={t[0]}>
                  <Text role="heading" style={[type.resultTitle, styles.ink]}>
                    Sold.
                  </Text>
                </Rise>
                <Rise delay={t[1]}>
                  <Text style={[type.resultBody, styles.muted]}>{got} added to your cash.</Text>
                </Rise>
              </View>
              {sale?.txHash ? (
                <Rise delay={t[2]}>
                  <Tap
                    feedback="card"
                    role="link"
                    accessibilityHint="Opens in your browser"
                    onPress={() => sale.txHash && WebBrowser.openBrowserAsync(orbTxUrl(sale.txHash, sale.cluster))}>
                    <NoteCard icon="search">
                      <View style={styles.linkRow}>
                        <View style={styles.linkText}>
                          <Text style={[type.bodyStrong, styles.ink]}>View transaction</Text>
                          <Text style={[type.sub, styles.ink3]}>On Orb, the Solana explorer</Text>
                        </View>
                        <Icon name="external" size={18} strokeWidth={2} />
                      </View>
                    </NoteCard>
                  </Tap>
                </Rise>
              ) : null}
            </>
          ) : (
            <View style={styles.heading}>
              <Rise delay={t[0]}>
                <Text role="heading" style={[type.waitTitle, styles.ink]}>
                  Couldn’t sell.
                </Text>
              </Rise>
              <Rise delay={t[1]}>
                <Text style={[type.resultBody, styles.muted]}>{reason}</Text>
              </Rise>
            </View>
          )}
        </View>

        <View>
          {phase === 'fail' ? (
            <SlideIn key="fail">
              <Button label="Try again" onPress={() => router.back()} />
            </SlideIn>
          ) : null}
          <Button label={`Back to ${name}`} variant={phase === 'ok' ? 'primary' : 'outline'} onPress={backToFund} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  muted: { color: colors.bodyMuted },
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { flex: 1, paddingTop: 28, paddingHorizontal: spacing.screenX },
  copy: { flex: 1, gap: 18 },
  heading: { gap: 10 },
  slow: { color: colors.ink2, lineHeight: 19.5 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linkText: { flex: 1, gap: 2 },
});
