import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { BottomSheet } from '@/components/BottomSheet';
import { Button } from '@/components/Button';
import { firstPaymentText, WEEKDAYS, weekdayShort } from '@/lib/sip';
import { MOCK_TODAY } from '@/mock/account';
import type { Schedule } from '@/mock/funds';
import { colors, radii, type } from '@/theme';
import { Tap } from '@/components/Tap';

/** "Choose SIP schedule" sheet: Monthly (day 1–28) or Weekly (Mon–Fri). */
export function ScheduleSheet({
  open,
  value,
  onClose,
  onApply,
}: {
  open: boolean;
  value: Schedule;
  onClose: () => void;
  onApply: (s: Schedule) => void;
}) {
  // Draft choices; both are remembered while switching between the two options.
  const [every, setEvery] = useState(value.every);
  const [weekday, setWeekday] = useState(value.every === 'week' ? value.weekday : 1);
  const [day, setDay] = useState(value.every === 'month' ? value.day : 20);
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setEvery(value.every);
      if (value.every === 'week') setWeekday(value.weekday);
      else setDay(value.day);
    }
  }
  const draft: Schedule = every === 'week' ? { every, weekday } : { every, day };

  return (
    <BottomSheet open={open} onClose={onClose} label="Choose SIP schedule">
      <Text role="heading" style={[type.sheetTitle, styles.ink, styles.title]}>
        Choose SIP schedule
      </Text>

      <Option label="Monthly" on={every === 'month'} onPress={() => setEvery('month')} line />
      {every === 'month' ? (
        <View style={styles.monthBlock}>
          <Text style={[type.sub, styles.pick]}>Pick a date</Text>
          <View role="radiogroup" aria-label="Day of month" style={styles.cal}>
            {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => {
              const on = d === day;
              return (
                <Tap feedback="chip" haptic="selection"
                  key={d}
                  role="radio"
                  aria-checked={on}
                  onPress={() => setDay(d)}
                  style={[styles.cd, on && styles.cdOn]}
                  pressedStyle={!on && styles.cdPressed}>
                  <Text style={[on ? type.calDayOn : type.calDay, { color: on ? colors.white : colors.ink }]}>{d}</Text>
                </Tap>
              );
            })}
          </View>
        </View>
      ) : null}

      <Option label="Weekly" on={every === 'week'} onPress={() => setEvery('week')} />
      {every === 'week' ? (
        <View role="radiogroup" aria-label="Day of week" style={styles.week}>
          {WEEKDAYS.map((w) => {
            const on = w === weekday;
            return (
              <Tap feedback="chip" haptic="selection" key={w} role="radio" aria-checked={on} onPress={() => setWeekday(w)} style={[styles.wd, on && styles.wdOn]}>
                <Text style={[on ? type.segmentOn : type.segment, styles.ink]}>{weekdayShort(w)}</Text>
              </Tap>
            );
          })}
        </View>
      ) : null}

      <Text style={[type.body, styles.next]}>
        Next SIP payment on <Text style={styles.strong}>{firstPaymentText(draft, MOCK_TODAY)}</Text>
      </Text>
      <Button label="Update" onPress={() => onApply(draft)} />
    </BottomSheet>
  );
}

function Option({ label, on, onPress, line = false }: { label: string; on: boolean; onPress: () => void; line?: boolean }) {
  return (
    <Tap feedback="row" haptic="selection" role="radio" aria-checked={on} onPress={onPress} style={[styles.opt, line && styles.line]}>
      <View style={[styles.rad, on && styles.radOn]}>{on ? <View style={styles.radDot} /> : null}</View>
      <Text style={[type.option, styles.ink]}>{label}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  ink: { color: colors.ink },
  strong: { fontFamily: type.bodyStrong.fontFamily, color: colors.ink },
  title: { marginBottom: 6 },
  opt: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 16 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  rad: {
    width: 22,
    height: 22,
    borderRadius: radii.pill,
    borderWidth: 2,
    borderColor: colors.ink5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radOn: { borderColor: colors.ink },
  radDot: { width: 10, height: 10, borderRadius: radii.pill, backgroundColor: colors.ink },
  monthBlock: { paddingTop: 12, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.line },
  pick: { color: colors.ink3, marginBottom: 8 },
  cal: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 4 },
  cd: { width: `${100 / 7}%`, height: 38, borderRadius: radii.calDay, alignItems: 'center', justifyContent: 'center' },
  cdOn: { backgroundColor: colors.ink },
  cdPressed: { backgroundColor: colors.rowPressed },
  week: { flexDirection: 'row', gap: 6, paddingBottom: 16 },
  wd: {
    flex: 1,
    height: 44,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.line2Stronger,
    backgroundColor: colors.card,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wdOn: { borderWidth: 2, borderColor: colors.ink },
  next: {
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    textAlign: 'center',
    color: colors.ink2,
  },
});
