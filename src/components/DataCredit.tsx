import * as WebBrowser from 'expo-web-browser';
import { StyleSheet } from 'react-native';

import { TextLink } from '@/components/TextLink';

const COINGECKO_URL = 'https://www.coingecko.com?utm_source=altio&utm_medium=referral';

/**
 * "Price data by CoinGecko", as CoinGecko's attribution guide asks (brand.coingecko.com/resources/attribution-guide):
 * a linked credit just below data that comes from them. Only for token funds (stocks, ETFs, gold): vault and pool
 * figures come from Kamino, and the guide forbids crediting CoinGecko for another provider's data.
 */
export function DataCredit() {
  return (
    <TextLink
      prefix="Price data by"
      link="CoinGecko"
      onPress={() => WebBrowser.openBrowserAsync(COINGECKO_URL)}
      style={styles.row}
    />
  );
}

const styles = StyleSheet.create({
  row: { justifyContent: 'center' },
});
