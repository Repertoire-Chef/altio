import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { useHolding } from '@/api/holdings';
import { unitWord, useSaleQuote, type SellParams } from '@/api/sales';
import { newIdempotencyKey } from '@/api/withdrawals';
import { FlowHeader } from '@/components/FlowHeader';
import { Icon } from '@/components/icons/Icon';
import { SlideToConfirm } from '@/components/SlideToConfirm';
import { useStrategy } from '@/features/funds/strategies';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { usd } from '@/lib/format';
import { colors, radii, spacing, type } from '@/theme';

/** Sell, step 2 — design/screens/Sell-Review.dc.html. "~" values are Titan's live quote. */
export default function SellReview() {
  const params = useLocalSearchParams<SellParams>();
  const fund = useStrategy(params.fund);
  const holding = useHolding(params.fund);
  const all = params.all === '1';
  const quote = useSaleQuote(params.fund, params.amount, all);
  const { paddingTop, paddingBottom } = useEdgePadding(56, spacing.bottom);

  if (!fund) return <View style={styles.screen} />;
  const q = quote.data;
  const selling = all ? (holding?.value ?? 0) : Number(params.amount) || 0;
  const price = q?.priceUsd != null ? Number(q.priceUsd) : fund.metrics?.priceUsd ?? null;
  const shares = q ? Number(q.shares) : price ? selling / price : null;
  const left = q ? Number(q.leftUsd) : Math.max(0, (holding?.value ?? 0) - selling);
  const pending = '—';

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop }]} showsVerticalScrollIndicator={false}>
        <FlowHeader fund={fund} title={`Sell ${fund.name}`} step={2} />
        <Text role="heading" style={[type.reviewTitle, styles.ink, styles.title]}>
          Review sale
        </Text>
        <View style={styles.card}>
          <View style={styles.top}>
            <Text style={[type.small, styles.ink3]}>You’re selling</Text>
            <Text style={[type.screenTitle, styles.ink]}>{usd(q ? Number(q.amountUsd) : selling)}</Text>
            <Text style={[type.small, styles.ink3]}>of {fund.name}</Text>
          </View>
          <Row k="You get" v={q ? `~${usd(Number(q.getUsd))}` : pending} />
          <Row k={unitWord(fund.id) === 'oz' ? 'Ounces' : 'Shares'} v={shares != null ? `~${shares.toFixed(4)}` : pending} />
          <Row k="Price" v={price != null ? usd(price) : pending} />
          {/* We pay the network fee and add no fee of our own; the swap's price is in "You get". */}
          <Row k="Fee" v={usd(0)} />
          <Row k={`Left in ${fund.name}`} v={usd(left)} last />
        </View>
        <View style={styles.note}>
          <Icon name="info" size={16} color={colors.ink3} />
          <Text style={[type.footnote, styles.ink3, styles.flex]}>
            {quote.error ? quote.error.message : 'Final amount may differ slightly.'}
          </Text>
        </View>
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom }]}>
        <SlideToConfirm
          label="Slide to sell"
          // A new key per confirmed slide, so a retried request never sells twice.
          onConfirm={() => router.push({ pathname: '/sell/result', params: { ...params, key: newIdempotencyKey() } })}
        />
      </View>
    </View>
  );
}

function Row({ k, v, last = false }: { k: string; v: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.line]}>
      <Text style={[type.body, styles.ink3]}>{k}</Text>
      <Text style={[type.bodyStrong, styles.ink, styles.right]}>{v}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  flex: { flex: 1 },
  right: { textAlign: 'right', flexShrink: 1 },
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { paddingHorizontal: spacing.screenX, paddingBottom: 120, gap: 16 },
  title: { marginTop: 6 },
  card: { backgroundColor: colors.card, borderRadius: radii.card, paddingTop: 20, paddingBottom: 8, paddingHorizontal: 18 },
  top: { gap: 6, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 14 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  note: { flexDirection: 'row', gap: 10, paddingHorizontal: 4 },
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
