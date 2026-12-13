import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { NoteCard, ResultSky, Rise, SLOW_NOTE, SlideIn, useResultRun, WaitSteps } from '@/components/ResultFlyThrough';
import { scheduleFromParams, type SipParams } from '@/features/sip/params';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { firstPaymentText, scheduleSentence } from '@/lib/sip';
import { useStrategy } from '@/features/funds/strategies';
import { parseDay, startPlan, toPlanSchedule, updatePlan } from '@/api/plans';
import { ApiRequestError, useApi } from '@/api/client';
import { sendInvestment } from '@/api/investments';
import { dayMonth, usd } from '@/lib/format';
import type { InvestmentResponse } from '../../../shared/api';
import { PushSheet } from '@/features/alerts/PushSheet';
import { markPushAsked, shouldOfferPush, turnOnPush } from '@/notifications/push';
import { colors, spacing, type } from '@/theme';

/** Start a SIP result — design/screens/SIP-Result-Success / -Failure (+ -Monthly). With `once=1`, Invest once. */
export default function SipResultScreen() {
  const { once, edit } = useLocalSearchParams<SipParams>();
  return once === '1' ? <OnceResult /> : edit ? <EditResult /> : <SipResult />;
}

/**
 * Manage → Change: saves the new amount / schedule (from the next payment). The design has no result for a change,
 * so the copy here is placeholder (flagged for the designer); it reuses the SIP result moments.
 */
function EditResult() {
  const params = useLocalSearchParams<SipParams>();
  const request = useApi();
  const queryClient = useQueryClient();
  const [next, setNext] = useState<Date | null>(null);
  const fund = useStrategy(params.fund);
  const amount = Number(params.amount) || 0;
  const schedule = scheduleFromParams(params);
  const { paddingBottom } = useEdgePadding(0, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const backToManage = useCallback(() => {
    router.dismissTo({ pathname: '/sip/manage', params: { fund: params.fund } });
  }, [params.fund]);
  const { phase, elapsed } = useResultRun(async () => {
    try {
      const plan = await updatePlan(request, params.edit ?? '', { amount: String(amount), schedule: toPlanSchedule(schedule) });
      if (plan.nextPaymentOn) setNext(parseDay(plan.nextPaymentOn));
      return 'ok';
    } catch (e) {
      if (__DEV__) console.warn('[api] changing the SIP failed', e instanceof Error ? e.message : e);
      return 'fail';
    } finally {
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      queryClient.invalidateQueries({ queryKey: ['history'] });
    }
  }, backToManage);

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
                    Updating your SIP…
                  </Text>
                </Rise>
                <Rise delay={t[1]}>
                  <Text style={[type.resultBody, styles.muted]}>{sentence}</Text>
                </Rise>
              </View>
              <Rise delay={t[2]}>
                <WaitSteps elapsed={elapsed} first="Checking your plan" second="Saving your changes" />
              </Rise>
            </>
          ) : phase === 'ok' ? (
            <View style={styles.heading}>
              <Rise delay={t[0]}>
                <Text role="heading" style={[type.resultTitle, styles.ink]}>
                  Your SIP is updated.
                </Text>
              </Rise>
              <Rise delay={t[1]}>
                <Text style={[type.resultBody, styles.muted]}>
                  {sentence}
                  {next ? ` Next payment ${dayMonth(next)}.` : ''}
                </Text>
              </Rise>
            </View>
          ) : (
            <View style={styles.heading}>
              <Rise delay={t[0]}>
                <Text role="heading" style={[type.waitTitle, styles.ink]}>
                  We couldn’t update{'\n'}your SIP.
                </Text>
              </Rise>
              <Rise delay={t[1]}>
                <Text style={[type.resultBody, styles.muted]}>Your plan hasn’t changed. Please try again.</Text>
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
          <Button label="Back to Auto invest" variant={phase === 'ok' ? 'primary' : 'outline'} onPress={backToManage} />
        </View>
      </View>
    </View>
  );
}

function SipResult() {
  const params = useLocalSearchParams<SipParams>();
  const request = useApi();
  const queryClient = useQueryClient();
  // The first payment day the server set (today if it was paid straight away).
  const [first, setFirst] = useState<Date | null>(null);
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
  const { phase, elapsed } = useResultRun(async () => {
    try {
      const plan = await startPlan(request, {
        strategyId: fundId,
        amount: String(amount),
        schedule: toPlanSchedule(schedule),
        idempotencyKey: params.key ?? '',
      });
      setFirst(parseDay(plan.startedOn));
      return 'ok';
    } catch (e) {
      if (__DEV__) console.warn('[api] starting the SIP failed', e instanceof Error ? e.message : e);
      return 'fail';
    } finally {
      queryClient.invalidateQueries({ queryKey: ['plans'] });
      queryClient.invalidateQueries({ queryKey: ['balance'] });
      queryClient.invalidateQueries({ queryKey: ['activity'] });
      queryClient.invalidateQueries({ queryKey: ['holdings'] });
      queryClient.invalidateQueries({ queryKey: ['history'] });
    }
  }, backToFunds);

  // §6.11: once a plan is running, offer payment alerts (our sheet, then Android's prompt), after the success animation.
  const [askPush, setAskPush] = useState(false);
  useEffect(() => {
    if (phase !== 'ok') return;
    let live = true;
    const t = setTimeout(() => {
      shouldOfferPush()
        .then((offer) => live && setAskPush(offer))
        .catch(() => undefined);
    }, 2200);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [phase]);
  const pushTurnOn = () => {
    setAskPush(false);
    turnOnPush(request).catch((e: unknown) => {
      if (__DEV__) console.warn('[push] turning on failed', e instanceof Error ? e.message : e);
    });
  };
  const pushNotNow = () => {
    setAskPush(false);
    markPushAsked().catch(() => undefined);
  };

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
                    {sentence} First payment {firstPaymentText(schedule, first ?? new Date())}.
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
      <PushSheet open={askPush} onTurnOn={pushTurnOn} onNotNow={pushNotNow} />
    </View>
  );
}

/** Invest once: buys on the server, then the same success / failure moments as a SIP. */
function OnceResult() {
  const params = useLocalSearchParams<SipParams>();
  const fund = useStrategy(params.fund);
  const fundId = params.fund;
  const amount = Number(params.amount) || 0;
  const request = useApi();
  const queryClient = useQueryClient();
  // The server's reason when it refused (e.g. not enough cash); its messages are written for people.
  const [reason, setReason] = useState<string | null>(null);
  const { paddingBottom } = useEdgePadding(0, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const backToFunds = useCallback(() => {
    router.dismissAll();
    router.navigate('/funds');
  }, []);
  const { phase, elapsed } = useResultRun(async () => {
    try {
      let r = await sendInvestment(request, { strategyId: fundId, amount: String(amount), idempotencyKey: params.key ?? '' });
      // Still on its way: ask again until it lands or fails (the server re-sends it until its blockhash expires,
      // about a minute). Solana drops some transactions, so "sent" is not "invested".
      for (let i = 0; r.status === 'sent' || r.status === 'pending'; i++) {
        if (i >= 60) return 'fail';
        await new Promise((res) => setTimeout(res, 3000));
        r = await request<InvestmentResponse>(`/investments/${r.id}`).catch(() => r);
      }
      return r.status === 'confirmed' ? 'ok' : 'fail';
    } catch (e) {
      if (e instanceof ApiRequestError && e.status < 500) setReason(e.message);
      if (__DEV__) console.warn('[api] investment failed', e instanceof Error ? e.message : e);
      return 'fail';
    } finally {
      queryClient.invalidateQueries({ queryKey: ['balance'] });
      queryClient.invalidateQueries({ queryKey: ['activity'] });
      queryClient.invalidateQueries({ queryKey: ['holdings'] });
      queryClient.invalidateQueries({ queryKey: ['history'] });
    }
  }, backToFunds);

  const name = fund?.name ?? 'this fund';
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
                    Investing…
                  </Text>
                </Rise>
                <Rise delay={t[1]}>
                  <Text style={[type.resultBody, styles.muted]}>
                    {`Invest ${usd(amount)} once into ${name}.`}
                  </Text>
                </Rise>
              </View>
              <Rise delay={t[2]}>
                <WaitSteps elapsed={elapsed} second={`Buying ${name}`} />
              </Rise>
              {elapsed >= 10 ? (
                <Rise delay={0}>
                  <Text style={[type.small, styles.slow]}>{SLOW_NOTE}</Text>
                </Rise>
              ) : null}
            </>
          ) : phase === 'ok' ? (
            <View style={styles.heading}>
              <Rise delay={t[0]}>
                <Text role="heading" style={[type.resultTitle, styles.ink]}>
                  You’re invested.
                </Text>
              </Rise>
              <Rise delay={t[1]}>
                <Text style={[type.resultBody, styles.muted]}>{`${usd(amount)} into ${name}.`}</Text>
              </Rise>
            </View>
          ) : (
            <View style={styles.heading}>
              <Rise delay={t[0]}>
                <Text role="heading" style={[type.waitTitle, styles.ink]}>
                  We couldn’t complete{'\n'}your investment.
                </Text>
              </Rise>
              <Rise delay={t[1]}>
                <Text style={[type.resultBody, styles.muted]}>
                  {reason ? `${reason}.` : 'Your money is still in your balance. Please try again.'}
                </Text>
              </Rise>
            </View>
          )}
        </View>

        <View>
          {phase === 'ok' ? (
            <SlideIn key="ok">
              <Button
                label="View fund"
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
