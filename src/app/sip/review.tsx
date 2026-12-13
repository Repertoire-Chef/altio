import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { Monogram } from '@/components/Monogram';
import { STRATEGY_LOGOS } from '@/features/funds/logos';
import { RiskDot, riskLabel } from '@/components/RiskTag';
import { SlideToConfirm } from '@/components/SlideToConfirm';
import { FlowHeader } from '@/components/FlowHeader';
import { onceProjection, scheduleFromParams, type SipParams } from '@/features/sip/params';
import { newIdempotencyKey } from '@/api/withdrawals';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { usd, usdWhole } from '@/lib/format';
import { firstPaymentText, scheduleShort, yearProjection } from '@/lib/sip';
import { useCash } from '@/api/queries';
import { planToday } from '@/api/plans';
import { rateOf, useStrategy } from '@/features/funds/strategies';
import { colors, radii, spacing, type } from '@/theme';

/** Start a SIP, step 2 — design/screens/SIP-Review.dc.html (+ -Monthly). With `once=1`, Invest once. */
export default function SipReview() {
  const cash = useCash();
  const params = useLocalSearchParams<SipParams>();
  const fund = useStrategy(params.fund);
  const amount = Number(params.amount) || 0;
  const schedule = scheduleFromParams(params);
  const once = params.once === '1';
  const editing = !!params.edit;
  const { paddingTop, paddingBottom } = useEdgePadding(56, spacing.bottom);

  if (!fund) return <View style={styles.screen} />;

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop }]} showsVerticalScrollIndicator={false}>
        <FlowHeader fund={fund} step={2} />
        <Text role="heading" style={[type.reviewTitle, styles.ink, styles.title]}>
          {once ? 'Review your investment' : 'Review your SIP'}
        </Text>
        <View style={styles.card}>
          <View style={[styles.row, styles.fundRow]}>
            <Monogram text={fund.mono} logo={STRATEGY_LOGOS[fund.id]} />
            <View style={styles.fundText}>
              <Text style={[type.option, styles.ink, styles.semibold]}>{fund.name}</Text>
              <RiskDot risk={fund.risk} label={riskLabel(fund.risk)} />
            </View>
          </View>
          <Row k="Amount" v={usd(amount)} />
          {once ? null : (
            <>
              <Row k="Schedule" v={scheduleShort(schedule)} />
              {/* A change applies from the next payment; the server works out which day that is. */}
              {editing ? null : <Row k="First payment" v={firstPaymentText(schedule, planToday())} />}
            </>
          )}
          <Row k="Paid from" v="[Brand] balance" sub={`${usd(cash ?? 0)} available`} />
          {/* Every buy (once or a SIP payment): we pay the network fee and add no fee of our own. */}
          <Row k="Fees" v={usd(0)} />
          <Row
            k="In 1 year"
            v={`≈ ${usdWhole(once ? onceProjection(amount, rateOf(fund) ?? 0) : yearProjection(amount, schedule, rateOf(fund) ?? 0))}`}
            sub="at today’s rate, not guaranteed"
            last
          />
        </View>
        <Text style={[type.footnote, styles.terms]}>
          {once ? 'By continuing you agree to the terms.' : 'Pause or stop anytime. By continuing you agree to the SIP terms.'}
        </Text>
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom }]}>
        <SlideToConfirm
          // "Slide to update" is placeholder copy: the design has no review for a change (DESIGN.md §6.9).
          label={once ? `Slide to invest ${usd(amount)}` : editing ? 'Slide to update' : 'Slide to start SIP'}
          // A new key per confirmed slide, so a retried request never buys twice.
          onConfirm={() => router.push({ pathname: '/sip/result', params: { ...params, key: newIdempotencyKey() } })}
        />
      </View>
    </View>
  );
}

function Row({ k, v, sub, last = false }: { k: string; v: string; sub?: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.line]}>
      <Text style={[type.body, styles.ink3]}>{k}</Text>
      <View style={styles.vBlock}>
        <Text style={[type.bodyStrong, styles.ink, styles.right]}>{v}</Text>
        {sub ? <Text style={[type.sub, styles.ink3, styles.right]}>{sub}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  semibold: { fontFamily: type.bodyStrong.fontFamily },
  right: { textAlign: 'right' },
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { paddingHorizontal: spacing.screenX, paddingBottom: 120, gap: 16 },
  title: { marginTop: 6 },
  card: { backgroundColor: colors.card, borderRadius: radii.card, paddingVertical: 8, paddingHorizontal: 18 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 14 },
  fundRow: { justifyContent: 'flex-start', paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  fundText: { gap: 2 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  vBlock: { flexShrink: 1, alignItems: 'flex-end' },
  terms: { color: colors.ink3, textAlign: 'center' },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 14,
    paddingHorizontal: spacing.screenX,
    backgroundColor: colors.paper,
  },
});
