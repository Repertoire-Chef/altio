import { SeekerConnect, SeekerConnectError } from '@solana-mobile/seeker-connect-react-native';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useBalance } from '@/api/queries';
import { configureSeeker, useSeekerAvailable } from '@/auth/seeker';
import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { FlowHeader } from '@/components/FlowHeader';
import { Spinner } from '@/components/Feedback';
import { Icon } from '@/components/icons/Icon';
import { Keypad, useAmountInput } from '@/components/Keypad';
import { Tap } from '@/components/Tap';
import { Toast } from '@/components/Toast';
import { useDestinations, type Choice, type SavedAddress } from '@/features/withdraw/destinations';
import { useEdgePadding } from '@/hooks/useEdgePadding';
import { useRefreshOnFocus } from '@/hooks/useRefreshOnFocus';
import { shortAddress } from '@/lib/address';
import { usd, usdc } from '@/lib/format';
import { colors, radii, spacing, type } from '@/theme';

const MIN_WITHDRAW = 1;
const TOAST_MS = 3000;

const savedName = (s: SavedAddress) => s.name || 'Saved wallet';

/** Withdraw, step 1 — design/screens/Withdraw-Seeker*.dc.html (the "Send to" row and sheet, DESIGN.md §6.12). */
export default function WithdrawAmount() {
  const amount = useAmountInput();
  const { paddingTop, paddingBottom } = useEdgePadding(56, spacing.bottom);
  useFocusEffect(useCallback(() => setStatusBarStyle('dark'), []));

  const balance = useBalance();
  useRefreshOnFocus(balance.refetch);
  // Until the balance loads, nothing can be withdrawn. The server checks the chain again before sending.
  const cash = balance.data ? Number(balance.data.cash.usd) : 0;
  const n = amount.value;
  const over = n > cash;
  const amountOk = n >= MIN_WITHDRAW && !over;
  const hint = over
    ? `You have ${usd(cash)} in cash`
    : n < MIN_WITHDRAW
      ? `Withdraw at least $${MIN_WITHDRAW}`
      : `You’ll receive ${usdc(n)}`;

  const { saved, last, ready, choose } = useDestinations();
  const seekerAvailable = useSeekerAvailable();
  // The Seeker wallet's address once connected (authorization held), else null.
  const [seekerAddress, setSeekerAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<'sheet' | 'button' | null>(null);
  const [sheet, setSheet] = useState(false);
  const [toast, setToast] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!seekerAvailable) return;
      let live = true;
      configureSeeker()
        .then(() => SeekerConnect.restore())
        .then((a) => live && setSeekerAddress(a?.accounts[0]?.address ?? null))
        .catch(() => {});
      return () => {
        live = false;
      };
    }, [seekerAvailable]),
  );
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(false), TOAST_MS);
    return () => clearTimeout(t);
  }, [toast]);

  // What is chosen: a saved address, or the Seeker wallet (only on Seeker phones).
  const pickedSaved = last?.kind === 'address' ? saved.find((s) => s.id === last.id) ?? null : null;
  const seekerPicked = last?.kind === 'seeker' && seekerAvailable;
  const none = !pickedSaved && !seekerPicked;
  const toAddress = pickedSaved?.address ?? (seekerPicked ? seekerAddress : null);
  const needsConnect = seekerPicked && !seekerAddress;

  /** Opens the wallet to connect. A decline leaves the previous choice and says "Not connected". */
  const connect = async (from: 'sheet' | 'button'): Promise<string | null> => {
    setConnecting(from);
    try {
      await configureSeeker();
      const a = await SeekerConnect.connect();
      const address = a.accounts[0]?.address ?? null;
      setSeekerAddress(address);
      return address;
    } catch (e) {
      if (__DEV__ && !(e instanceof SeekerConnectError)) console.warn('Seeker connect failed', e);
      setToast(true);
      return null;
    } finally {
      setConnecting(null);
    }
  };

  const pickSeeker = async () => {
    if (connecting) return;
    if (!seekerAddress && !(await connect('sheet'))) return setSheet(false);
    await choose({ kind: 'seeker' });
    setSheet(false);
  };
  const pickSaved = async (s: SavedAddress) => {
    await choose({ kind: 'address', id: s.id } satisfies Choice);
    setSheet(false);
  };

  const goReview = (to: string, name?: string) =>
    router.push({ pathname: '/withdraw/review', params: { amount: String(n), to, ...(name ? { toName: name } : {}) } });

  const title = pickedSaved ? `To ${savedName(pickedSaved)}` : seekerPicked ? 'To Seeker wallet' : 'Choose where to send';
  const sub = pickedSaved
    ? `${shortAddress(pickedSaved.address)} · USDC`
    : seekerPicked
      ? seekerAddress
        ? `${shortAddress(seekerAddress)} · USDC`
        : 'Connect to continue'
      : ready
        ? 'No wallet added yet'
        : ' ';

  return (
    <View style={styles.screen}>
      <View style={[styles.body, { paddingTop }]}>
        <FlowHeader step={1} />
        <View style={styles.amountBlock}>
          <Text style={[type.body, styles.ink3]}>Amount to withdraw</Text>
          <Text style={[type.amount, styles.ink]} adjustsFontSizeToFit numberOfLines={1} aria-live="polite">
            ${amount.text}
          </Text>
          <Text style={[type.small, styles.ink3]}>{hint}</Text>
        </View>
        <View style={styles.pillRow}>
          <Tap feedback="button" haptic="light" role="button" onPress={() => amount.setText(String(cash))} style={styles.pill} pressedStyle={styles.pillPressed}>
            <Text style={[type.bodyStrong, styles.ink]}>Use max · {usd(cash)}</Text>
          </Tap>
        </View>
        <View style={styles.flex} />
        <View style={styles.dest}>
          <View style={styles.walletIcon}>{seekerPicked ? <SolanaMark /> : <Icon name="walletOut" />}</View>
          <View style={styles.destText}>
            <Text style={[type.bodyStrong, styles.ink]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={[pickedSaved || (seekerPicked && seekerAddress) ? type.numeral : type.sub, styles.ink3]}>{sub}</Text>
          </View>
          <Tap
            feedback="button"
            haptic="light"
            role="button"
            onPress={() => setSheet(true)}
            style={[styles.small, none && styles.smallDark]}
            pressedStyle={none ? styles.darkPressed : styles.pillPressed}>
            <Text style={[type.smallStrong, styles.semibold, none ? styles.white : styles.ink]}>{none ? 'Choose' : 'Change'}</Text>
          </Tap>
        </View>
        <Keypad onKey={amount.press} />
      </View>

      <View style={[styles.bottom, { paddingBottom }]}>
        {needsConnect && amountOk ? (
          <Button
            label="Connect Seeker"
            status={connecting === 'button' ? 'busy' : 'idle'}
            busyLabel="Opening your wallet"
            onPress={async () => {
              const to = await connect('button');
              if (to) goReview(to);
            }}
          />
        ) : (
          <Button label="Continue" disabled={!amountOk || !toAddress} onPress={() => toAddress && goReview(toAddress, pickedSaved?.name)} />
        )}
      </View>

      <BottomSheet open={sheet} onClose={() => setSheet(false)} label="Send to">
        <Text role="heading" style={[type.itemTitle, styles.ink, styles.sheetTitle]}>
          Send to
        </Text>
        {seekerAvailable ? (
          <SheetRow
            leading={connecting === 'sheet' ? <Spinner tone="dark" /> : <SolanaMark />}
            title="Seeker wallet"
            sub={connecting === 'sheet' ? 'Opening your wallet' : seekerAddress ? 'Connected' : 'Connect to use'}
            selected={seekerPicked && !!seekerAddress}
            onPress={pickSeeker}
          />
        ) : null}
        {saved.map((s) => (
          <SheetRow
            key={s.id}
            leading={<Icon name="walletOut" />}
            title={savedName(s)}
            sub={shortAddress(s.address)}
            mono
            selected={pickedSaved?.id === s.id}
            onPress={() => pickSaved(s)}
          />
        ))}
        <SheetRow
          leading={<Icon name="plus" size={20} strokeWidth={2} />}
          title="Add wallet address"
          onPress={() => {
            setSheet(false);
            router.push('/withdraw/add-address');
          }}
        />
      </BottomSheet>

      {toast ? <Toast message="Not connected" top={Math.max(60, paddingTop + 4)} icon="alertCircle" /> : null}
    </View>
  );
}

function SolanaMark() {
  return <Image source={require('@/assets/images/logos/solana-mark.png')} style={styles.mark} contentFit="contain" />;
}

function SheetRow({
  leading,
  title,
  sub,
  mono = false,
  selected = false,
  onPress,
}: {
  leading: ReactNode;
  title: string;
  sub?: string;
  mono?: boolean;
  selected?: boolean;
  onPress: () => void;
}) {
  return (
    <Tap feedback="row" role="button" onPress={onPress} style={styles.sheetRow} pressedStyle={styles.sheetRowPressed}>
      <View style={styles.walletIcon}>{leading}</View>
      <View style={styles.destText}>
        <Text style={[type.bodyStrong, styles.ink]} numberOfLines={1}>
          {title}
        </Text>
        {sub ? <Text style={[mono ? type.numeral : type.sub, styles.ink3]}>{sub}</Text> : null}
      </View>
      {selected ? <Icon name="check" size={20} strokeWidth={2.2} /> : null}
    </Tap>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  ink3: { color: colors.ink3 },
  white: { color: colors.white },
  semibold: { fontFamily: type.bodyStrong.fontFamily },
  flex: { flex: 1 },
  screen: { flex: 1, backgroundColor: colors.paper },
  body: { flex: 1, paddingHorizontal: spacing.screenX, paddingBottom: 100 },
  amountBlock: { alignItems: 'center', gap: 6, paddingTop: 56 },
  pillRow: { alignItems: 'center', paddingTop: 22 },
  pill: {
    height: 44,
    paddingHorizontal: 16,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    backgroundColor: colors.card,
    flexDirection: 'row',
    alignItems: 'center',
  },
  pillPressed: { borderColor: colors.ink, backgroundColor: colors.outlinePressed },
  dest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.line2,
  },
  walletIcon: {
    width: 40,
    height: 40,
    borderRadius: radii.pill,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mark: { width: 18, height: 18 },
  destText: { flex: 1, minWidth: 0, gap: 2 },
  small: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  smallDark: { backgroundColor: colors.ink, borderColor: colors.ink },
  darkPressed: { backgroundColor: colors.pressed },
  bottom: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 14,
    paddingHorizontal: spacing.screenX,
    backgroundColor: colors.paper,
  },
  sheetTitle: { paddingHorizontal: spacing.screenX, paddingBottom: 6 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: spacing.screenX },
  sheetRowPressed: { backgroundColor: colors.outlinePressed },
});
