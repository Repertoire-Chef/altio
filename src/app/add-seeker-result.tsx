import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import * as WebBrowser from 'expo-web-browser';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { confirmDeposit, type AddFailReason } from '@/api/deposits';
import { useApi } from '@/api/client';
import { Button } from '@/components/Button';
import { Icon } from '@/components/icons/Icon';
import { NoteCard, ResultSky, Rise, SLOW_NOTE, SlideIn, useResultRun } from '@/components/ResultFlyThrough';
import { Tap } from '@/components/Tap';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { orbTxUrl } from '@/lib/address';
import { usd } from '@/lib/format';
import { colors, spacing, type } from '@/theme';

const FAIL_COPY: Record<AddFailReason, { title: string; body: string }> = {
  busy: { title: 'Couldn’t add.', body: 'The network is busy right now. Wait a minute, then try again.' },
  'low-sol': { title: 'Couldn’t add.', body: 'Your Seeker wallet needs a little SOL to pay the network fee. Add some SOL and try again.' },
  'low-usdc': { title: 'Couldn’t add.', body: 'Your Seeker wallet doesn’t have enough USDC for this amount.' },
  unknown: { title: 'Couldn’t add.', body: 'Something went wrong. Check your wallet before you try again.' },
  pending: { title: 'Still adding.', body: 'This is taking longer than usual. Your cash will update as soon as it lands.' },
};

/** Add money from Seeker, result. design/screens/Add-Seeker-Result / -Failed. */
export default function AddSeekerResult() {
  const params = useLocalSearchParams<{ amount: string; signature?: string; reason?: AddFailReason }>();
  const request = useApi();
  const queryClient = useQueryClient();
  const amount = Number(params.amount) || 0;
  const [reason, setReason] = useState<AddFailReason>(params.reason ?? 'unknown');
  const [cluster, setCluster] = useState<'devnet' | 'mainnet-beta'>('mainnet-beta');
  const { paddingBottom } = useEdgePadding(0, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const backToHome = useCallback(() => {
    router.dismissAll();
    router.navigate('/');
  }, []);

  const { phase, elapsed } = useResultRun(async () => {
    if (!params.signature) return 'fail'; // already failed before the wallet opened
    try {
      const r = await confirmDeposit(request, { signature: params.signature });
      setCluster(r.cluster);
      if (r.status === 'confirmed') return 'ok';
      setReason(r.status === 'failed' ? 'busy' : 'pending');
      return 'fail';
    } catch {
      setReason('pending'); // we couldn't ask; the wallet did send it
      return 'fail';
    } finally {
      queryClient.invalidateQueries({ queryKey: ['balance'] });
      queryClient.invalidateQueries({ queryKey: ['activity'] });
    }
  }, backToHome);
  const t = phase === 'wait' ? [200, 350, 500] : [1500, 1650, 1800];
  const copy = FAIL_COPY[reason];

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
                    Adding…
                  </Text>
                </Rise>
                <Rise delay={t[1]}>
                  <Text style={[type.resultBody, styles.muted]}>{usd(amount)} from your Seeker</Text>
                </Rise>
              </View>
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
                    Added.
                  </Text>
                </Rise>
                <Rise delay={t[1]}>
                  <Text style={[type.resultBody, styles.muted]}>{usd(amount)} added to your cash.</Text>
                </Rise>
              </View>
              <Rise delay={t[2]}>
                <Tap
                  feedback="card"
                  role="link"
                  accessibilityHint="Opens in your browser"
                  onPress={() => params.signature && WebBrowser.openBrowserAsync(orbTxUrl(params.signature, cluster))}>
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
            </>
          ) : (
            <View style={styles.heading}>
              <Rise delay={t[0]}>
                <Text role="heading" style={[type.waitTitle, styles.ink]}>
                  {copy.title}
                </Text>
              </Rise>
              <Rise delay={t[1]}>
                <Text style={[type.resultBody, styles.muted]}>{copy.body}</Text>
              </Rise>
            </View>
          )}
        </View>

        <View>
          {phase === 'fail' && reason !== 'pending' ? (
            <SlideIn key="fail">
              <Button label="Try again" onPress={() => router.back()} />
            </SlideIn>
          ) : null}
          <Button label="Back to Home" variant={phase === 'ok' || reason === 'pending' ? 'primary' : 'outline'} onPress={backToHome} />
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
