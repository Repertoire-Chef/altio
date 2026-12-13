import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/icons/Icon';
import { NoteCard, ResultSky, Rise, SLOW_NOTE, SlideIn, useResultRun, WaitSteps } from '@/components/ResultFlyThrough';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { orbTxUrl, shortAddress } from '@/lib/address';
import { usd, usdc } from '@/lib/format';
import type { WithdrawalResponse } from '../../../shared/api';
import { useApi } from '@/api/client';
import { useCash } from '@/api/queries';
import { sendWithdrawal } from '@/api/withdrawals';
import { colors, spacing, type } from '@/theme';
import { Tap } from '@/components/Tap';

/** Withdraw result — design/screens/Withdraw-Result-Success / -Failure. */
export default function WithdrawResult() {
  // Cash as it was before this withdrawal (the balance refreshes once it's sent).
  const cashNow = useCash();
  const [cash] = useState(cashNow);
  const params = useLocalSearchParams<{ amount: string; to: string; key: string }>();
  const request = useApi();
  const queryClient = useQueryClient();
  const [sent, setSent] = useState<WithdrawalResponse | null>(null);
  const amount = Number(params.amount) || 0;
  const to = shortAddress(params.to ?? '');
  const { paddingBottom } = useEdgePadding(0, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const backToHome = useCallback(() => {
    router.dismissAll();
    router.navigate('/');
  }, []);
  // Hardware back: nothing while waiting, then the same as "Back to Home".
  const { phase, elapsed } = useResultRun(async () => {
    try {
      const w = await sendWithdrawal(request, {
        amount: String(amount),
        to: { kind: 'address', address: params.to ?? '' },
        idempotencyKey: params.key ?? '',
      });
      setSent(w);
      // 'sent' means broadcast; it usually lands within seconds, as the success copy says.
      return w.status === 'confirmed' || w.status === 'sent' ? 'ok' : 'fail';
    } catch (e) {
      if (__DEV__) console.warn('[api] withdrawal failed', e instanceof Error ? e.message : e);
      return 'fail';
    } finally {
      queryClient.invalidateQueries({ queryKey: ['balance'] });
      queryClient.invalidateQueries({ queryKey: ['activity'] });
    }
  }, backToHome);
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
                    Sending your money…
                  </Text>
                </Rise>
                <Rise delay={t[1]}>
                  <Text style={[type.resultBody, styles.muted]}>
                    {usd(amount)} as USDC to {to} on Solana.
                  </Text>
                </Rise>
              </View>
              <Rise delay={t[2]}>
                <WaitSteps elapsed={elapsed} second="Sending on Solana" />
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
                    Money sent.
                  </Text>
                </Rise>
                <Rise delay={t[1]}>
                  <Text style={[type.resultBody, styles.muted]}>
                    {usdc(amount)} is on its way to {to}. It usually lands in under a minute.
                  </Text>
                </Rise>
              </View>
              <Rise delay={t[2]}>
                <View style={styles.cards}>
                  <NoteCard icon="bell">
                    <Text style={[type.small, styles.noteText]}>
                      You have {usd((cash ?? 0) - amount)} cash left for your SIPs.
                    </Text>
                  </NoteCard>
                  <Tap feedback="card"
                    role="link"
                    accessibilityHint="Opens in your browser"
                    onPress={() => sent?.txHash && WebBrowser.openBrowserAsync(orbTxUrl(sent.txHash, sent.cluster))}
                    >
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
                </View>
              </Rise>
            </>
          ) : (
            <View style={styles.heading}>
              <Rise delay={t[0]}>
                <Text role="heading" style={[type.waitTitle, styles.ink]}>
                  We couldn’t send{'\n'}your money.
                </Text>
              </Rise>
              <Rise delay={t[1]}>
                <Text style={[type.resultBody, styles.muted]}>Something went wrong while sending. Please try again.</Text>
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
          {/* On success, Back to Home becomes the main (black) button. */}
          <Button label="Back to Home" variant={phase === 'ok' ? 'primary' : 'outline'} onPress={backToHome} />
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
  cards: { gap: 18 },
  slow: { color: colors.ink2, lineHeight: 19.5 },
  noteText: { color: colors.ink2, lineHeight: 19 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  linkText: { flex: 1, gap: 2 },
});
