import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { FlowHeader } from '@/components/FlowHeader';
import { Icon } from '@/components/icons/Icon';
import { SlideToConfirm } from '@/components/SlideToConfirm';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { shortAddress } from '@/lib/address';
import { usd, usdc } from '@/lib/format';
import { useCash } from '@/api/queries';
import { newIdempotencyKey } from '@/api/withdrawals';
import { colors, radii, spacing, type } from '@/theme';

/** Withdraw, step 2 — design/screens/Withdraw-Review.dc.html. */
export default function WithdrawReview() {
  const cash = useCash();
  const params = useLocalSearchParams<{ amount: string; to: string; toName?: string }>();
  const amount = Number(params.amount) || 0;
  const to = params.to ?? '';
  const { paddingTop, paddingBottom } = useEdgePadding(56, spacing.bottom);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop }]} showsVerticalScrollIndicator={false}>
        <FlowHeader step={2} />
        <Text role="heading" style={[type.reviewTitle, styles.ink, styles.title]}>
          Review withdrawal
        </Text>
        <View style={styles.card}>
          <View style={styles.top}>
            <Text style={[type.small, styles.ink3]}>You’re withdrawing</Text>
            <Text style={[type.resultTitle, styles.ink]}>{usd(amount)}</Text>
          </View>
          <Row k="You receive" v={usdc(amount)} sub="on Solana" />
          <Row k="To" v={shortAddress(to)} sub={params.toName || undefined} mono />
          <Row k="From" v="Your cash" sub={`${usd((cash ?? 0) - amount)} left after this`} />
          <Row k="Fee" v="$0.00" />
          <Row k="Arrives" v="Usually under a minute" last />
        </View>
        <View style={styles.note}>
          <Icon name="info" size={18} color={colors.ink3} />
          <Text style={[type.footnote, styles.ink3, styles.noteText]}>
            Check that this is a Solana address that accepts USDC. Withdrawals can’t be reversed.
          </Text>
        </View>
      </ScrollView>
      <View style={[styles.bottom, { paddingBottom }]}>
        <SlideToConfirm
          label="Slide to withdraw"
          onConfirm={() => router.push({ pathname: '/withdraw/result', params: { amount: String(amount), to, key: newIdempotencyKey() } })}
        />
      </View>
    </View>
  );
}

function Row({ k, v, sub, mono = false, last = false }: { k: string; v: string; sub?: string; mono?: boolean; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.line]}>
      <Text style={[type.body, styles.ink3]}>{k}</Text>
      <View style={styles.vBlock}>
        <Text style={[mono ? type.address : type.bodyStrong, styles.ink, styles.right]}>{v}</Text>
        {sub ? <Text style={[type.sub, styles.ink3, styles.right]}>{sub}</Text> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  right: { textAlign: 'right' },
  screen: { flex: 1, backgroundColor: colors.paper },
  content: { paddingHorizontal: spacing.screenX, paddingBottom: 120, gap: 16 },
  title: { marginTop: 6 },
  card: { backgroundColor: colors.card, borderRadius: radii.card, paddingTop: 20, paddingBottom: 8, paddingHorizontal: 18 },
  top: { gap: 6, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 14 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  vBlock: { flexShrink: 1, alignItems: 'flex-end' },
  note: { flexDirection: 'row', gap: 10, paddingHorizontal: 4 },
  noteText: { flex: 1 },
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
