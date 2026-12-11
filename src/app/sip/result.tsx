import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { NoteCard, ResultSky, Rise, SLOW_NOTE, SlideIn, useResultRun, WaitSteps } from '@/components/ResultFlyThrough';
import { scheduleFromParams, type SipParams } from '@/features/sip/params';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { firstPaymentText, scheduleSentence } from '@/lib/sip';
import { MOCK_TODAY } from '@/mock/account';
import { useStrategy } from '@/features/funds/strategies';
import { startSip } from '@/mock/sipApi';
import { colors, spacing, type } from '@/theme';

/** Start a SIP result — design/screens/SIP-Result-Success / -Failure (+ -Monthly). */
export default function SipResult() {
  const params = useLocalSearchParams<SipParams>();
  const fund = useStrategy(params.fund);
  const fundId = params.fund;
  const amount = Number(params.amount) || 0;
  const schedule = scheduleFromParams(params);
  const { paddingBottom } = useEdgePadding(0, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const backToFunds = useCallback(() => {
    router.dismissAll();
    router.navigate('/funds');
  }, []);
  // Hardware back: nothing while waiting, then the same as "Back to Funds".
  const { phase, elapsed } = useResultRun(() => startSip(fundId, amount, schedule), backToFunds);

  const sentence = `${scheduleSentence(amount, schedule)} into ${fund?.name ?? 'your plan'}.`;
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
                    Starting your SIP…
                  </Text>
                </Rise>
                <Rise delay={t[1]}>
                  <Text style={[type.resultBody, styles.muted]}>{sentence}</Text>
                </Rise>
              </View>
              <Rise delay={t[2]}>
                <WaitSteps
                  elapsed={elapsed}
                  second={`Setting up your ${schedule.every === 'week' ? 'weekly' : 'monthly'} payments`}
                />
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
                    Your SIP is set.
                  </Text>
                </Rise>
                <Rise delay={t[1]}>
                  <Text style={[type.resultBody, styles.muted]}>
                    {sentence} First payment {firstPaymentText(schedule, MOCK_TODAY)}.
                  </Text>
                </Rise>
              </View>
              <Rise delay={t[2]}>
                <NoteCard icon="bell">
                  <Text style={[type.small, styles.remindText]}>We’ll remind you the day before each payment.</Text>
                </NoteCard>
              </Rise>
            </>
          ) : (
            <View style={styles.heading}>
              <Rise delay={t[0]}>
                <Text role="heading" style={[type.waitTitle, styles.ink]}>
                  We couldn’t start{'\n'}your SIP.
                </Text>
              </Rise>
              <Rise delay={t[1]}>
                <Text style={[type.resultBody, styles.muted]}>
                  Something went wrong while setting up your first payment. Please try again.
                </Text>
              </Rise>
            </View>
          )}
        </View>

        <View>
          {phase === 'ok' ? (
            <SlideIn key="ok">
              <Button
                label="View my SIP"
                onPress={() => {
                  router.dismissAll();
                  router.push(`/fund/${fundId}`);
                }}
              />
            </SlideIn>
          ) : phase === 'fail' ? (
            <SlideIn key="fail">
              <Button label="Try again" onPress={() => router.back()} />
            </SlideIn>
          ) : null}
          <Button label="Back to Funds" variant="outline" onPress={backToFunds} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  muted: { color: colors.bodyMuted },
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { flex: 1, paddingTop: 28, paddingHorizontal: spacing.screenX },
  copy: { flex: 1, gap: 18 },
  heading: { gap: 10 },
  slow: { color: colors.ink2, lineHeight: 19.5 },
  remindText: { color: colors.ink2, lineHeight: 19 },
});
