import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Icon } from '@/components/icons/Icon';
import { Monogram } from '@/components/Monogram';
import { STRATEGY_LOGOS } from '@/features/funds/logos';
import { skies } from '@/constants/skies';
import { dayMonth, usd, usdShort, usdSigned } from '@/lib/format';
import { scheduleText } from '@/lib/sip';
import { useSips } from '@/api/plans';

import { useStrategies } from './strategies';
import { colors, radii, type } from '@/theme';
import { Tap } from '@/components/Tap';

/** Auto invest · Recurring (design/screens/Inv-Recurring.dc.html): plans that are on or paused, "New recurring plan". */
export function SipList({ onStartAnother }: { onStartAnother: () => void }) {
  const sips = useSips();
  const { data: strategies } = useStrategies();
  const fundById = (id: string) => strategies?.find((s) => s.id === id);
  const value = sips.reduce((a, s) => a + s.value, 0);
  const putIn = sips.reduce((a, s) => a + s.putIn, 0);
  const earned = value - putIn;
  const next = [...sips].filter((s) => s.status === 'active').sort((a, b) => a.next.getTime() - b.next.getTime())[0];
  const nextFund = next ? fundById(next.fundId) : undefined;

  return (
    <>
      <View style={styles.summary}>
        <Image source={skies.day} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '50%', top: '25%' }} />
        <View style={styles.summaryText}>
          <Text style={[type.smallStrong, styles.ink]}>Recurring</Text>
          <Text style={[type.sipsTotal, styles.ink]}>{usd(value)}</Text>
          <Text style={[type.small, styles.ink, styles.strong]}>
            {earned < 0 ? `−${usd(-earned)}` : `+${usd(earned)}`} earned
          </Text>
        </View>
        {next && nextFund ? (
          <View style={styles.nextPill}>
            <Text style={[type.small, styles.ink]}>
              Next:{' '}
              <Text style={styles.strong}>
                {usdShort(next.amount)} into {nextFund.name}
              </Text>
            </Text>
            <Text style={[type.small, { color: colors.ink3 }]}>{dayMonth(next.next)}</Text>
          </View>
        ) : null}
      </View>

      {sips.map((sip) => {
        const fund = fundById(sip.fundId);
        if (!fund) return null;
        return (
          <Tap feedback="row"
            key={sip.fundId}
            role="link"
            onPress={() => router.push(`/fund/${fund.id}`)}
            style={[styles.pos]} pressedStyle={styles.posPressed}>
            <View style={styles.posTop}>
              <Monogram text={fund.mono} logo={STRATEGY_LOGOS[fund.id]} />
              <View style={styles.posName}>
                <Text style={[type.itemTitle, styles.ink]}>{fund.name}</Text>
                <Text style={[type.sub, { color: colors.ink3 }]}>{scheduleText(sip.amount, sip.schedule)}</Text>
              </View>
              <Icon name="chevronRight" size={16} strokeWidth={2} color={colors.ink4} />
            </View>
            <View style={styles.kvRow}>
              <KV k="Value" v={usd(sip.value)} />
              <KV k="Earned" v={usdSigned(sip.value - sip.putIn)} tone={sip.value < sip.putIn ? 'down' : 'up'} />
              <KV k="Next payment" v={sip.status === 'paused' ? 'Paused' : dayMonth(sip.next)} plain muted={sip.status === 'paused'} />
            </View>
            {sip.roomLeft !== undefined ? (
              <View style={styles.room}>
                <Text style={[type.subStrong, styles.ink]}>Room before auto-close: {sip.roomLeft}%</Text>
              </View>
            ) : null}
          </Tap>
        );
      })}

      <Tap feedback="row" role="button" onPress={onStartAnother} style={[styles.addRow]} pressedStyle={styles.addPressed}>
        <View style={styles.addIcon}>
          <Icon name="plus" size={18} strokeWidth={2} color={colors.white} />
        </View>
        <Text style={[type.itemTitle, styles.ink, styles.flex]}>New recurring plan</Text>
        <Icon name="chevronRight" size={16} strokeWidth={2} color={colors.ink4} />
      </Tap>
    </>
  );
}

function KV({
  k,
  v,
  tone,
  plain = false,
  muted = false,
}: {
  k: string;
  v: string;
  tone?: 'up' | 'down';
  plain?: boolean;
  muted?: boolean;
}) {
  const color = tone === 'up' ? colors.up : tone === 'down' ? colors.down : muted ? colors.ink3 : colors.ink;
  return (
    <View style={styles.kv}>
      <Text style={[type.slimLabel, styles.kvKey]}>{k}</Text>
      <Text style={[plain ? type.smallStrong : type.metric, { color }]}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  flex: { flex: 1 },
  strong: { fontFamily: type.bodyStrong.fontFamily },
  summary: { borderRadius: radii.card, overflow: 'hidden', padding: 18, gap: 14, backgroundColor: colors.skyFallback },
  summaryText: { gap: 6 },
  nextPill: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    backgroundColor: colors.chipStrong,
  },
  pos: {
    padding: 16,
    gap: 14,
    borderRadius: radii.card,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  posPressed: { backgroundColor: colors.rowPressed },
  posTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  posName: { flex: 1, gap: 3 },
  kvRow: { flexDirection: 'row', gap: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  kv: { flex: 1, gap: 3 },
  kvKey: { fontFamily: type.sub.fontFamily, color: colors.ink3 },
  room: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: radii.dateTile,
    backgroundColor: colors.paper,
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: radii.card,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.outline,
  },
  addPressed: { backgroundColor: colors.rowPressed },
  addIcon: {
    width: 32,
    height: 32,
    borderRadius: radii.pill,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
