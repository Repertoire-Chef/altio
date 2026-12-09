import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { BackHandler, StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { Icon } from '@/components/icons/Icon';
import { DoneDot, ResultSky, Rise, SlideIn, Spinner, type ResultPhase } from '@/components/ResultFlyThrough';
import { scheduleFromParams, type SipParams } from '@/features/sip/params';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { firstPaymentText, scheduleSentence } from '@/lib/sip';
import { MOCK_TODAY } from '@/mock/account';
import { fundById } from '@/mock/funds';
import { startSip } from '@/mock/sipApi';
import { colors, radii, spacing, type } from '@/theme';

/** Start a SIP result — design/screens/SIP-Result-Success / -Failure (+ -Monthly). */
export default function SipResult() {
  const params = useLocalSearchParams<SipParams>();
  const fund = fundById(params.fund) ?? fundById('rwa-vault')!;
  const amount = Number(params.amount) || 0;
  const schedule = scheduleFromParams(params);
  const [phase, setPhase] = useState<ResultPhase>('wait');
  const [elapsed, setElapsed] = useState(0);
  const { paddingBottom } = useEdgePadding(0, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  useEffect(() => {
    let live = true;
    startSip(fund.id, amount, schedule).then((r) => live && setPhase(r));
    return () => {
      live = false;
    };
    // Start once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (phase !== 'wait') return;
    const iv = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(iv);
  }, [phase]);

  const backToFunds = useCallback(() => {
    router.dismissAll();
    router.navigate('/funds');
  }, []);

  // Hardware back: nothing while waiting, then the same as "Back to Funds".
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (phase !== 'wait') backToFunds();
      return true;
    });
    return () => sub.remove();
  }, [phase, backToFunds]);

  const sentence = `${scheduleSentence(amount, schedule)} into ${fund.name}.`;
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
                <View style={styles.steps}>
                  <View style={styles.step}>
                    {elapsed >= 2 ? <DoneDot /> : <Spinner />}
                    <Text style={[type.body, styles.ink]}>Checking your balance</Text>
                  </View>
                  <View style={[styles.step, styles.stepLine]}>
                    <Spinner />
                    <Text style={[type.body, styles.ink]}>
                      Setting up your {schedule.every === 'week' ? 'weekly' : 'monthly'} payments
                    </Text>
                  </View>
                </View>
              </Rise>
              {elapsed >= 10 ? (
                <Rise delay={0}>
                  <Text style={[type.small, styles.slow]}>
                    This is taking longer than usual. You can leave this screen. We’ll send you a notification when it’s done.
                  </Text>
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
                <View style={styles.remind}>
                  <View style={styles.bell}>
                    <Icon name="bell" />
                  </View>
                  <Text style={[type.small, styles.remindText]}>We’ll remind you the day before each payment.</Text>
                </View>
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
                  router.push(`/fund/${fund.id}`);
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
  steps: { backgroundColor: colors.card, borderRadius: radii.notice, paddingVertical: 4, paddingHorizontal: 16 },
  step: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  stepLine: { borderTopWidth: 1, borderTopColor: colors.line },
  slow: { color: colors.ink2, lineHeight: 19.5 },
  remind: {
    backgroundColor: colors.card,
    borderRadius: radii.notice,
    padding: 16,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
  },
  bell: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  remindText: { flex: 1, color: colors.ink2, lineHeight: 19 },
});
