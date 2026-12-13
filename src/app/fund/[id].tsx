import { router, useLocalSearchParams } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { canInvestOnce } from '@/api/investments';
import { Button } from '@/components/Button';
import { CollapsingSkyScreen } from '@/components/CollapsingSkyScreen';
import { FrostButton } from '@/components/FrostButton';
import { Icon } from '@/components/icons/Icon';
import { Monogram } from '@/components/Monogram';
import { STRATEGY_LOGOS } from '@/features/funds/logos';
import { riskLabel, RiskTag } from '@/components/RiskTag';
import { SectionHeader } from '@/components/SectionHeader';
import { EstimateCard } from '@/features/funds/EstimateCard';
import { BottomBar, Footnote, HowItWorks, LeverageNote, StatsCard } from '@/features/funds/parts';
import { PaymentsSection, RoomCard, ValueChart, YourSipCard } from '@/features/funds/SipSections';
import { groups, kindRisk as kindRiskOf, sourceLine, strategyFootnote, strategySteps, strategyStats, useStrategy } from '@/features/funds/strategies';
import { useHolding } from '@/api/holdings';
import { useSip } from '@/api/plans';
import { paymentRows } from '@/lib/sip';
import { colors, spacing, type } from '@/theme';

/**
 * Strategy page — Fund-Etf / -Vault / -Loop (before investing) and the Fund-*-SIP versions (after).
 * Fund-Etf is the template for Core funds and Top companies (and 3× Nasdaq), Fund-Vault for Managed income
 * and Direct lending, Fund-Loop for the PRIME loop. Shows the "after" page (your SIP) when the user has a SIP
 * or holds the fund (Invest once), unless `?view=about` (the "How it works" link on that page).
 */
export default function FundScreen() {
  const { id, view } = useLocalSearchParams<{ id: string; view?: string }>();
  const fund = useStrategy(id);
  const plan = useSip(id);
  const holding = useHolding(id);
  // Strategies come from the server; until they load (or for an unknown id) there is nothing to show.
  if (!fund) return <View style={styles.loading} />;
  const group = groups[fund.group];
  const about = view === 'about';
  const sip = about ? undefined : plan;
  const held = !about && (!!plan || (holding?.buys.length ?? 0) > 0);
  const startSip = () => router.push({ pathname: '/sip/amount', params: { fund: fund.id } });
  const investOnce = () => router.push({ pathname: '/sip/amount', params: { fund: fund.id, once: '1' } });
  const payments = paymentRows(holding, sip);
  const loop = fund.kind === 'loop';
  const night = group.sky === 'night';
  const fg = night ? colors.white : colors.ink;
  const muted = night ? colors.nightMuted : colors.ink2;
  const kindRisk = kindRiskOf(fund);
  const back = () => (router.canGoBack() ? router.back() : router.navigate(`/funds/${fund.group}`));

  return (
    <CollapsingSkyScreen
      key={`${fund.id}-${held ? 'held' : 'about'}`}
      heroHeight={230}
      sky={group.sky}
      skyFocusY={group.key === 'income' ? '25%' : group.focusY}
      night={night}
      gap={20}
      bottomPadding={120}
      hero={
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <FrostButton icon="chevronLeft" label="Back" iconSize={18} strokeWidth={2} onDark={night} onPress={back} />
            <RiskTag risk={fund.risk} onDark={night} size="lg" label={kindRisk} />
          </View>
          <View style={styles.titleRow}>
            <Monogram text={fund.mono} logo={STRATEGY_LOGOS[fund.id]} onDark={night} />
            <View style={styles.titleText}>
              <Text role="heading" style={[type.collectionTitle, { color: fg }]}>
                {fund.name}
              </Text>
              <Text style={[type.small, styles.byline, { color: fg }]}>{fund.kind === 'pool' ? sourceLine(fund) : fund.byline}</Text>
            </View>
          </View>
        </View>
      }
      slim={
        <>
          <FrostButton icon="chevronLeft" label="Back" size={40} iconSize={18} strokeWidth={2} onPress={back} />
          <Monogram text={fund.mono} logo={STRATEGY_LOGOS[fund.id]} size={32} onDark={night} />
          <View style={styles.slimText}>
            <Text style={[type.slimTitle, { color: fg }]} numberOfLines={1}>
              {fund.name}
            </Text>
            <Text style={[type.slimLabel, styles.regular, { color: muted }]}>
              {held ? `${sip ? 'Your SIP' : 'Your fund'} · ${riskLabel(fund.risk)}` : kindRisk}
            </Text>
          </View>
        </>
      }
      overlay={
        <BottomBar>
          {held ? (
            <>
              {/* The designed Withdraw flow sends cash out; there is no design for leaving a fund. */}
              <Button
                label="Withdraw"
                variant="outline"
                style={styles.barBtn}
                onPress={() => router.push('/withdraw/amount')}
              />
              <Button
                label="Invest extra"
                style={styles.barBtn}
                disabled={!canInvestOnce(fund)}
                onPress={investOnce}
                leading={<Icon name="plus" size={18} strokeWidth={2} color={colors.white} />}
              />
            </>
          ) : (
            <>
              <Button
                label="Invest once"
                variant="outline"
                style={styles.barBtn}
                disabled={!canInvestOnce(fund)}
                onPress={investOnce}
              />
              <Button
                label="Start a SIP"
                style={styles.barBtn}
                onPress={startSip}
              />
            </>
          )}
        </BottomBar>
      }>
      <View style={styles.content}>
        {held ? (
          <>
            <YourSipCard sip={sip} holding={holding} onStartSip={startSip} />
            {holding && holding.putIn > 0 ? (
              <ValueChart
                sip={{
                  fundId: fund.id,
                  value: holding.value,
                  putIn: holding.putIn,
                  amount: sip?.amount ?? holding.putIn / holding.buys.length,
                  every: sip?.schedule.every ?? 'week',
                }}
              />
            ) : null}
            {loop ? <RoomCard /> : null}
            {payments.length ? <PaymentsSection payments={payments} /> : null}
            <View style={styles.section}>
              <SectionHeader
                title="About this fund"
                link="How it works"
                onPress={() => router.push({ pathname: '/fund/[id]', params: { id: fund.id, view: 'about' } })}
              />
              <StatsCard stats={strategyStats(fund)} />
            </View>
            {loop ? <LeverageNote /> : null}
          </>
        ) : (
          <>
            {loop ? <LeverageNote /> : null}
            <StatsCard stats={strategyStats(fund)} />
            <EstimateCard fund={fund} />
            <HowItWorks steps={strategySteps(fund)} />
          </>
        )}
        <Footnote>{strategyFootnote(fund)}</Footnote>
      </View>
    </CollapsingSkyScreen>
  );
}

const styles = StyleSheet.create({
  loading: { flex: 1, backgroundColor: colors.paper },
  regular: { fontFamily: type.sub.fontFamily },
  hero: {
    flex: 1,
    paddingTop: 56,
    paddingHorizontal: spacing.screenX,
    paddingBottom: 22,
    justifyContent: 'space-between',
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  titleText: { flex: 1, gap: 4 },
  byline: { opacity: 0.85 },
  slimText: { flex: 1, minWidth: 0, gap: 1 },
  content: { paddingHorizontal: spacing.screenX, gap: 20 },
  section: { gap: 12 },
  barBtn: { flex: 1 },
});
