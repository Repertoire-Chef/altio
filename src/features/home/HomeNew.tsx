import { useMe } from '@/api/queries';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '@/components/Button';
import { FrostButton } from '@/components/FrostButton';
import { Icon } from '@/components/icons/Icon';
import { RiskTag } from '@/components/RiskTag';
import { SectionHeader } from '@/components/SectionHeader';
import { SkyCard } from '@/components/SkyCard';
import { TabScreen } from '@/components/TabScreen';
import { skies } from '@/constants/skies';
import { countLabel, groups, homeGroups, inGroup, useStrategies } from '@/features/funds/strategies';
import { colors, radii, shadows, spacing, type } from '@/theme';

const STEPS = [
  { title: 'Add money', body: 'Your SIPs are paid from this cash. Start with as little as $10.' },
  { title: 'Pick a fund', body: 'Tokenized ETFs, real-world income or RWA loops.' },
  { title: 'Start your SIP', body: 'Choose an amount and a day. Pause or stop any time.' },
];

/** Home before any money is in — design/screens/Home-New.dc.html */
export function HomeNew() {
  // Google's first name, or a generated one ("Silver Heron") for email sign-in; blank while loading.
  const name = useMe(true).data?.name ?? '';
  const { data: strategies } = useStrategies();
  return (
    <TabScreen>
      <View style={styles.hero}>
        <Image source={skies.day} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition={{ left: '50%', top: '25%' }} />
        <View style={styles.heroInner}>
          <View style={styles.heroTop}>
            <View style={styles.greet}>
              <Text style={[type.small, styles.greetLabel]}>Welcome</Text>
              <Text style={[type.name, styles.ink]}>{name}</Text>
            </View>
            <View style={styles.heroButtons}>
              <FrostButton icon="bell" label="Alerts" />
              <FrostButton icon="profile" label="Profile" />
            </View>
          </View>
          <View style={styles.heroCopy}>
            <Text role="heading" style={[type.welcomeTitle, styles.ink]}>
              Start small.{'\n'}Let it grow.
            </Text>
            <Text style={[type.body, styles.ink, styles.heroBody]}>
              Put a few dollars into real-world assets every week or month.
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.content}>
        <View style={styles.card}>
          {STEPS.map((s, i) => (
            <View key={s.title} style={[styles.step, i < STEPS.length - 1 && styles.stepLine]}>
              <View style={[styles.num, i === 0 && styles.numOn]}>
                <Text style={[type.numeral, { color: i === 0 ? colors.white : colors.ink }]}>{i + 1}</Text>
              </View>
              <View style={styles.stepText}>
                <Text style={[type.itemTitle, styles.ink]}>{s.title}</Text>
                <Text style={[type.sub, styles.ink3, styles.lh]}>{s.body}</Text>
              </View>
            </View>
          ))}
          <Button
            label="Add money"
            onPress={() => router.push('/add-money')}
            leading={<Icon name="plus" size={18} strokeWidth={2} color={colors.white} />}
            textType="buttonSm"
            style={styles.addBtn}
          />
        </View>

        <View style={styles.section}>
          <SectionHeader title="Where to start" link="All funds" onPress={() => router.navigate('/funds')} />
          {homeGroups.map((key) => {
            const g = groups[key];
            const night = g.sky === 'night';
            const fg = night ? colors.white : colors.ink;
            const count = strategies ? countLabel(g, inGroup(strategies, key).length) : '';
            return (
              <SkyCard
                key={key}
                sky={g.sky}
                focusY={g.homeFocusY}
                height={132}
                label={count ? `${g.name}, ${count}` : g.name}
                onPress={() => router.push(`/funds/${key}`)}>
                <View style={styles.groupTop}>
                  <RiskTag risk={g.risk} onDark={night} />
                </View>
                <View style={styles.groupBottom}>
                  <Text style={[type.groupTitle, { color: fg }]}>{g.name}</Text>
                  <Text style={[type.subStrong, { color: fg }]}>{count ? `${count} →` : '→'}</Text>
                </View>
              </SkyCard>
            );
          })}
        </View>
      </View>
    </TabScreen>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  lh: { lineHeight: 17 },
  hero: {
    height: 330,
    overflow: 'hidden',
    borderBottomLeftRadius: radii.skyHeader,
    borderBottomRightRadius: radii.skyHeader,
    backgroundColor: colors.skyFallback,
  },
  heroInner: {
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
  heroCopy: { gap: 10 },
  heroBody: { maxWidth: 280, lineHeight: 20 },
  content: { marginTop: -60, paddingHorizontal: spacing.screenX, gap: spacing.section },
  card: {
    backgroundColor: colors.card,
    borderRadius: radii.card,
    paddingTop: 6,
    paddingHorizontal: 16,
    paddingBottom: 16,
    boxShadow: shadows.card,
  },
  step: { flexDirection: 'row', gap: 14, alignItems: 'flex-start', paddingVertical: 14 },
  stepLine: { borderBottomWidth: 1, borderBottomColor: colors.line },
  num: {
    width: 28,
    height: 28,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numOn: { backgroundColor: colors.ink },
  stepText: { flex: 1, gap: 4 },
  addBtn: { height: 48, marginTop: 6 },
  section: { gap: 12 },
  groupTop: { flexDirection: 'row', justifyContent: 'flex-end' },
  groupBottom: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
});
