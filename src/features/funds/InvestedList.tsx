import { Image } from 'expo-image';
import { StyleSheet, Text, View } from 'react-native';

import { useHoldings } from '@/api/holdings';
import { useSips } from '@/api/plans';
import { skies } from '@/constants/skies';
import { usd } from '@/lib/format';
import { colors, radii, type } from '@/theme';

import { DataCredit } from '@/components/DataCredit';

import { gainText, InvestmentRows, investments, usesCoinGecko } from './InvestmentRows';
import { useStrategies } from './strategies';

/** Auto invest · Invested (design/screens/Inv-Invested.dc.html): every position, one-time buys and stopped plans too. */
export function InvestedList() {
  const { data: holdings } = useHoldings();
  const { data: strategies } = useStrategies();
  const items = investments(holdings, useSips());
  const value = items.reduce((a, it) => a + it.value, 0);
  const putIn = items.reduce((a, it) => a + it.putIn, 0);

  return (
    <>
      <View style={styles.summary}>
        <Image source={skies.day} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '50%', top: '25%' }} />
        <Text style={[type.smallStrong, styles.ink]}>Invested</Text>
        <Text style={[type.sipsTotal, styles.ink]}>{usd(value)}</Text>
        {putIn > 0 ? (
          <Text style={[type.small, styles.ink]}>
            <Text style={styles.strong}>{gainText(value, putIn)}</Text> all time
          </Text>
        ) : null}
      </View>
      {items.length ? <InvestmentRows items={items} /> : null}
      {usesCoinGecko(items, strategies) ? <DataCredit /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  strong: { fontFamily: type.bodyStrong.fontFamily },
  summary: { borderRadius: radii.card, overflow: 'hidden', padding: 18, gap: 6, backgroundColor: colors.skyFallback },
});
