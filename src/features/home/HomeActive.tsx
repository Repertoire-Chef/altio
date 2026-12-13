import { useMe } from '@/api/queries';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { CollapsingSkyScreen } from '@/components/CollapsingSkyScreen';
import { FrostButton } from '@/components/FrostButton';
import { Icon, type IconName } from '@/components/icons/Icon';
import { RiskTag } from '@/components/RiskTag';
import { SectionHeader } from '@/components/SectionHeader';
import { SkyCard } from '@/components/SkyCard';
import { coverageNote, coverPayments, inDays, lowCashWarning } from '@/lib/coverage';
import { FEATURED, groups, useStrategies, useStrategy } from '@/features/funds/strategies';
import { dowUpper, greeting, pct, usd, usdShort } from '@/lib/format';
import { MIN_SIP } from '@/lib/sip';
import type { BalanceResponse } from '../../../shared/api';
import type { UpcomingPayment } from '@/api/activity';
import { useHoldings } from '@/api/holdings';
import { planToday, useSips, type Sip } from '@/api/plans';
import { colors, radii, shadows, sizes, spacing, type } from '@/theme';
import { Tap } from '@/components/Tap';

/** Signed-in Home — design/screens/Home.dc.html */
export function HomeActive({ balance }: { balance: BalanceResponse }) {
  // Google's first name, or a generated one ("Silver Heron") for email sign-in; blank while loading.
  const name = useMe(true).data?.name ?? '';
  const total = usd(Number(balance.totalUsd));
  const cash = Number(balance.cash.usd);
  const sips = useSips();
  const { data: holdings } = useHoldings();
  const { data: strategies } = useStrategies();
  const today = planToday();
  const upcoming = comingUp(sips, today, (id) => strategies?.find((s) => s.id === id)?.name ?? '');
  const hasSips = sips.length > 0;
  const putIn = holdings?.reduce((a, h) => a + h.putIn, 0) ?? 0;
  const earned = (holdings?.reduce((a, h) => a + h.value, 0) ?? 0) - putIn;
  const rows = coverPayments(cash, upcoming);
  const warning = lowCashWarning(rows);
  const goAddMoney = () => router.push('/add-money');
  const featured = useStrategy(FEATURED.id);
  const featuredYear = featured?.metrics?.change1yPct;

  return (
    <CollapsingSkyScreen
      heroHeight={330}
      sky="day"
      skyFocusY="25%"
      overlap={60}
      fadeOnFocus
      hero={
        <View style={styles.hero}>
          <View style={styles.heroTop}>
            <View style={styles.greet}>
              <Text style={[type.small, styles.greetLabel]}>{greeting(new Date())}</Text>
              <Text style={[type.name, styles.ink]}>{name}</Text>
            </View>
            <View style={styles.heroButtons}>
              <FrostButton icon="bell" label="Alerts" />
              <FrostButton icon="profile" label="Profile" />
            </View>
          </View>
          <View style={styles.totalBlock}>
            <Text style={[type.smallStrong, styles.ink]}>Total value</Text>
            <Text style={[type.total, styles.ink]}>{total}</Text>
            {putIn > 0 ? (
              <Text style={[type.body, styles.ink]}>
                You put in {usdShort(putIn)} ·{' '}
                <Text style={styles.strong}>
                  {earned < 0 ? `−${usd(-earned)}` : `+${usd(earned)}`} earned
                </Text>
              </Text>
            ) : null}
          </View>
        </View>
      }
      slim={
        <>
          <View style={styles.slimText}>
            <Text style={[type.slimLabel, styles.ink]}>Total value</Text>
            <Text style={[type.totalSlim, styles.ink]}>{total}</Text>
          </View>
          <Tap feedback="button" haptic="light" role="button" onPress={goAddMoney} style={[styles.slimPill]} pressedStyle={styles.darkPressed}>
            <Icon name="plus" size={16} strokeWidth={2.2} color={colors.white} />
            <Text style={[type.chipLabel, { color: colors.white }]}>Add money</Text>
          </Tap>
        </>
      }>
      <View style={styles.content}>
        {/* Cash + quick actions */}
        <View style={[styles.card, styles.cashCard]}>
          <View style={styles.cashRow}>
            <View style={styles.cashText}>
              <Text style={[type.sub, styles.ink3]}>Cash for SIPs</Text>
              <Text style={[type.cardMoney, styles.ink]}>{usd(cash)}</Text>
            </View>
            {hasSips ? <Text style={[type.sub, styles.ink3, styles.cashNote]}>{coverageNote(rows)}</Text> : null}
          </View>
          <View role="navigation" aria-label="Quick actions" style={styles.actions}>
            <QuickAction icon="plus" label="Add money" dark onPress={goAddMoney} />
            <QuickAction icon="arrowUp" label="Withdraw" onPress={() => router.push('/withdraw/amount')} />
            <QuickAction icon="repeat" label="Your SIPs" badge={hasSips ? sips.length : undefined} onPress={() => router.navigate('/funds?tab=sips')} />
            <QuickAction icon="list" label="Activity" onPress={() => router.push('/activity')} />
          </View>
        </View>

        {warning ? (
          <View role="status" style={styles.warn}>
            <View style={styles.warnIcon}>
              <Icon name="alertCircle" color={colors.paper} />
            </View>
            <View style={styles.flexText}>
              <Text style={[type.itemTitle, { color: colors.paper }]}>{warning.title}</Text>
              <Text style={[type.small, styles.warnBody]}>{warning.body}</Text>
            </View>
            <Tap feedback="button" haptic="light" role="button" onPress={goAddMoney} style={[styles.smallLight]} pressedStyle={styles.lightPressed}>
              <Text style={[type.chipLabel, styles.ink]}>Add</Text>
            </Tap>
          </View>
        ) : null}

        {upcoming.length ? (
        <View style={[styles.card, styles.upcoming]}>
          <Text style={[type.label, styles.ink2]}>COMING UP</Text>
          {rows.map((r) => (
            <View key={r.date.toISOString()} style={styles.payment}>
              <View style={styles.dateTile}>
                <Text style={[type.dateDow, styles.ink3]}>{dowUpper(r.date)}</Text>
                <Text style={[type.dateDay, styles.ink]}>{r.date.getDate()}</Text>
              </View>
              <View style={styles.flexText3}>
                <Text style={[type.itemTitle, styles.ink]}>
                  {usdShort(r.amount)} into {r.fund}
                </Text>
                <Text style={[type.sub, styles.ink3]}>
                  {inDays(today, r.date)} ·{' '}
                  <Text style={{ color: r.covered ? colors.up : colors.alert }}>
                    {r.covered ? 'Covered' : `Short ${usdShort(r.shortBy)}`}
                  </Text>
                </Text>
              </View>
            </View>
          ))}
        </View>
        ) : null}

        {/* The loop room alert (Home.dc.html) returns with loops; no loop can be held yet. */}

        {featured ? (
          <View style={styles.section}>
            <SectionHeader title="Worth a look" link="All funds" onPress={() => router.navigate('/funds')} />
            <SkyCard
              sky="dusk"
              focusY="45%"
              height={164}
              label={`${featured.name}, ${FEATURED.label}`}
              onPress={() => router.navigate(`/funds/${featured.group}`)}>
              <View style={styles.featureTop}>
                <Text style={[type.label, styles.ink]}>{FEATURED.label}</Text>
                <RiskTag risk={groups[featured.group].risk} />
              </View>
              <View style={styles.featureBottom}>
                <View style={styles.featureText}>
                  <Text style={[type.featureTitle, styles.ink]}>{featured.name}</Text>
                  <Text style={[type.small, styles.ink2]}>
                    1-year return {featuredYear != null ? pct(featuredYear, 1) : '—'} · SIP from ${MIN_SIP}
                  </Text>
                </View>
                <Text style={[type.subStrong, styles.ink]}>View →</Text>
              </View>
            </SkyCard>
          </View>
        ) : null}
      </View>
    </CollapsingSkyScreen>
  );
}

/** Payments in the next 14 days (as many as fit), soonest first: what "Coming up" and the cash note cover. */
function comingUp(sips: Sip[], today: Date, fundName: (id: string) => string): UpcomingPayment[] {
  const end = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 14);
  const out: UpcomingPayment[] = [];
  for (const s of sips) {
    if (s.status !== 'active') continue;
    for (let d = new Date(s.next); d < end; ) {
      out.push({ date: new Date(d), amount: s.amount, fund: fundName(s.fundId) });
      if (s.schedule.every === 'week') d.setDate(d.getDate() + 7);
      else d.setMonth(d.getMonth() + 1);
    }
  }
  return out.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, 3);
}

function QuickAction({
  icon,
  label,
  dark = false,
  badge,
  onPress,
}: {
  icon: IconName;
  label: string;
  dark?: boolean;
  badge?: number;
  onPress?: () => void;
}) {
  return (
    <Tap feedback="icon" role="link" accessibilityLabel={badge ? `${label}, ${badge}` : label} onPress={onPress} style={styles.qa}>
      {({ pressed }) => (
        <>
          <View style={[styles.tile, dark ? styles.tileDark : styles.tileLight, pressed && (dark ? styles.tileDarkPressed : styles.tilePressed)]}>
            <Icon name={icon} size={22} strokeWidth={1.9} color={dark ? colors.white : colors.ink} />
            {badge ? (
              <View style={styles.badge}>
                <Text style={[type.badge, { color: colors.white }]}>{badge}</Text>
              </View>
            ) : null}
          </View>
          <Text style={[type.subStrong, styles.ink]} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </Tap>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink2: { color: colors.ink2 },
  ink3: { color: colors.ink3 },
  strong: { fontFamily: type.bodyStrong.fontFamily },
  lh: { lineHeight: 17 },
  hero: {
    flex: 1,
    paddingTop: 56,
    paddingHorizontal: spacing.screenX,
    paddingBottom: 64,
    justifyContent: 'space-between',
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  greet: { gap: 2 },
  greetLabel: { color: colors.ink, opacity: 0.8 },
  heroButtons: { flexDirection: 'row', gap: 8 },
  totalBlock: { gap: 8 },
  slimText: { flex: 1, gap: 1 },
  slimPill: {
    height: sizes.buttonSm,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  darkPressed: { backgroundColor: colors.pressed },
  content: { paddingHorizontal: spacing.screenX, gap: spacing.section },
  card: { backgroundColor: colors.card, borderRadius: radii.card },
  cashCard: { paddingVertical: 16, paddingHorizontal: 12, gap: 16, boxShadow: shadows.card },
  cashRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 4,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  cashText: { gap: 3 },
  cashNote: { maxWidth: 140, textAlign: 'right', lineHeight: 17 },
  actions: { flexDirection: 'row', gap: 4 },
  qa: { flex: 1, alignItems: 'center', gap: 8, minWidth: 0 },
  tile: { width: sizes.tile, height: sizes.tile, borderRadius: radii.tile, alignItems: 'center', justifyContent: 'center' },
  tileDark: { backgroundColor: colors.ink },
  tileLight: { backgroundColor: colors.paper },
  tilePressed: { backgroundColor: colors.iconPressed },
  tileDarkPressed: { backgroundColor: colors.pressed },
  badge: {
    position: 'absolute',
    top: -2,
    right: -2,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 5,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warn: {
    borderRadius: radii.notice,
    backgroundColor: colors.ink,
    padding: 16,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  warnIcon: { paddingTop: 2 },
  flexText: { flex: 1, gap: 4 },
  flexText3: { flex: 1, gap: 3 },
  warnBody: { color: colors.ink5, lineHeight: 19 },
  smallLight: {
    height: sizes.buttonSm,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.white,
    justifyContent: 'center',
  },
  lightPressed: { backgroundColor: colors.paper },
  upcoming: { padding: 16, gap: 12 },
  payment: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dateTile: {
    width: 48,
    height: 52,
    borderRadius: radii.dateTile,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: {
    borderRadius: radii.notice,
    backgroundColor: colors.card,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    gap: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.stone,
  },
  noticePressed: { backgroundColor: colors.rowPressed },
  noticeIcon: {
    width: sizes.avatar,
    height: sizes.avatar,
    borderRadius: radii.pill,
    backgroundColor: colors.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  section: { gap: 12 },
  featureTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  featureBottom: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 },
  featureText: { gap: 4, flexShrink: 1 },
});
