import * as Haptics from 'expo-haptics';
import { useMemo, useRef, useState } from 'react';
import { Animated, PanResponder, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useNotebook } from '../controller.js';
import { CHECK_DONE, CHECK_LABELS, CHECK_MISSED, DAYS, DAYS_SHORT, LIMITS, PERIODS } from '../core/config.js';
import { addDays, fromKey, prevKey, todayKey, weekHijriText, weekRangeText } from '../core/dates.js';
import { C, FONT } from '../core/theme.js';
import { checkState, checksOf, dayOn, ensureChecks, nextCheck, periodOf, startValue, summaryTitle, summarySubtitle, todayIndexIn } from '../core/week.js';
import { weekOf } from '../core/store.js';
import EditItems from './EditItems.js';
import Moon from '../ui/Moon.js';

// A swipe is clearly horizontal and long enough (or a quick flick). Right = next week (RTL: it lies to the left).
const SWIPE = { MIN: 64, FLICK_MIN: 36, FLICK_V: 0.5, RATIO: 1.6, DRAG_MAX: 56 };

function Cell({ state, off, today, future, onPress, label }) {
  const done = state === CHECK_DONE, missed = state === CHECK_MISSED;
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingVertical: 5, backgroundColor: today ? 'rgba(242,216,154,0.07)' : 'transparent' }}>
      <Pressable disabled={off} onPress={onPress} accessibilityLabel={label} hitSlop={4}
        style={{ width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.2 : future && !done ? 0.55 : 1,
          borderWidth: done ? 0 : 1.5, borderColor: C.ruleStrong, backgroundColor: done ? C.moon : missed ? 'rgba(158,165,178,0.22)' : 'transparent' }}>
        {done && <Text style={{ color: C.moonInk, fontFamily: FONT.bold, fontSize: 16, lineHeight: 20 }}>✓</Text>}
        {missed && <Text style={{ color: C.miss, fontFamily: FONT.bold, fontSize: 18, lineHeight: 22 }}>–</Text>}
      </Pressable>
    </View>
  );
}

export default function WeekScreen({ onSettings }) {
  const nb = useNotebook();
  const { store, sync, summary: s } = nb;
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState({});
  const [menu, setMenu] = useState(false);
  const dx = useRef(new Animated.Value(0)).current;
  const stepRef = useRef(nb.step);
  stepRef.current = nb.step;

  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > SWIPE.RATIO * Math.abs(g.dy),
    onPanResponderMove: (_, g) => dx.setValue(Math.max(-SWIPE.DRAG_MAX, Math.min(SWIPE.DRAG_MAX, g.dx * 0.4))),
    onPanResponderRelease: (_, g) => {
      Animated.spring(dx, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
      const far = Math.abs(g.dx) >= SWIPE.MIN || (Math.abs(g.dx) >= SWIPE.FLICK_MIN && Math.abs(g.vx) >= SWIPE.FLICK_V);
      if (far && Math.abs(g.dx) > SWIPE.RATIO * Math.abs(g.dy)) { Haptics.selectionAsync().catch(() => {}); stepRef.current(g.dx > 0 ? 1 : -1); }
    },
    onPanResponderTerminate: () => Animated.spring(dx, { toValue: 0, useNativeDriver: true }).start(),
  }), []);

  const cur = store.cur;
  const todayIdx = todayIndexIn(cur);
  const first = fromKey(cur);
  const prev = weekOf(store, prevKey(cur));
  const items = s.items;
  const week = s.week;

  function cycle(item, day) {
    if (!dayOn(item, day)) return;
    const w = nb.ensureWeek(cur);
    const checks = ensureChecks(w, item.id);
    checks[day] = nextCheck(checks[day]);
    sync.markDirty(cur, 'checks', item.id);
    Haptics.impactAsync(checks[day] === CHECK_DONE ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    nb.bump();
  }
  function note(item, field, value) {
    nb.ensureWeek(cur)[field][item.id] = value;
    sync.markDirty(cur, field, item.id);
    nb.bump();
  }

  const banner = nb.status.saveFailed ? 'تعذّر الحفظ على الخادم. سنعيد المحاولة تلقائيًا.' : nb.status.loadFailed ? 'تعذّر تحميل هذا الأسبوع، تحقق من الإنترنت.' : nb.status.limitHit ? 'رُفض آخر تعديل لأنه تجاوز الحدود.' : '';
  const saved = Date.now() - nb.savedAt < 1400;
  let lastPeriod = null;

  return (
    <View style={{ flex: 1, paddingTop: 34 }}>
      {/* header */}
      <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingBottom: 8 }}>
        <Pressable onPress={() => nb.step(-1)} hitSlop={10} style={btn}><Text style={arrow}>›</Text></Pressable>
        <Pressable onPress={() => nb.goTo(todayKey())} style={{ flex: 1, alignItems: 'center' }}>
          <Text style={{ color: C.ink, fontFamily: FONT.hand, fontSize: 24 }}>{weekRangeText(cur)}</Text>
          <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 12 }}>{weekHijriText(cur)}{cur !== todayKey() ? '  ·  اضغط للرجوع لليوم' : ''}</Text>
        </Pressable>
        <Pressable onPress={() => nb.step(1)} hitSlop={10} style={btn}><Text style={arrow}>‹</Text></Pressable>
        <Pressable onPress={() => setMenu(!menu)} hitSlop={10} style={[btn, { marginStart: 6 }]}><Text style={[arrow, { fontSize: 22 }]}>⋯</Text></Pressable>
      </View>
      {menu && (
        <View style={{ position: 'absolute', top: 78, start: 14, zIndex: 10, backgroundColor: C.paper, borderRadius: 12, borderWidth: 1, borderColor: C.ruleStrong, minWidth: 190 }}>
          {[['تعديل البنود', () => { setMenu(false); setEditing(true); }], ['الإشعارات والإعدادات', () => { setMenu(false); onSettings(); }], ['تسجيل الخروج', () => { setMenu(false); nb.signOut(); }]].map(([t, f]) => (
            <Pressable key={t} onPress={f} style={{ padding: 13 }}><Text style={{ color: C.ink, fontFamily: FONT.body }}>{t}</Text></Pressable>
          ))}
        </View>
      )}
      {(nb.offline || !!banner || saved) && (
        <View style={{ marginHorizontal: 14, marginBottom: 6, paddingVertical: 5, paddingHorizontal: 10, borderRadius: 10, backgroundColor: banner || nb.offline ? 'rgba(240,165,86,0.14)' : 'rgba(242,216,154,0.12)' }}>
          <Text style={{ color: banner || nb.offline ? '#f0a556' : C.moon, fontFamily: FONT.body, fontSize: 12, textAlign: 'right' }}>
            {banner || (nb.offline ? 'بدون اتصال. تعديلاتك محفوظة على الجهاز وهتتبعت لما النت يرجع.' : 'تم الحفظ')}
          </Text>
        </View>
      )}

      <Animated.View style={{ flex: 1, transform: [{ translateX: dx }] }} {...pan.panHandlers}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 12, paddingBottom: 90 }} keyboardShouldPersistTaps="handled">
          {/* summary */}
          <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.paper, borderRadius: 18, borderWidth: 1, borderColor: C.rule, padding: 14, marginBottom: 12 }}>
            <Moon fraction={s.ratio} size={68} />
            <View style={{ flex: 1, marginStart: 14 }}>
              <Text style={{ color: C.ink, fontFamily: FONT.hand, fontSize: 21 }}>{summaryTitle(s.percent, s.elapsed)}</Text>
              <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 13 }}><Text style={{ color: C.moon, fontFamily: FONT.bold }}>{s.percent}%</Text> · {summarySubtitle(s, items.length, s.elapsed)}</Text>
            </View>
          </View>

          {/* day header */}
          <View style={{ flexDirection: 'row', alignItems: 'flex-end', paddingBottom: 4 }}>
            <Text style={{ width: 96, color: C.ink2, fontFamily: FONT.body, fontSize: 12 }}>البند</Text>
            <View style={{ flex: 1, flexDirection: 'row' }}>
              {DAYS_SHORT.map((d, i) => (
                <View key={i} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ color: i === todayIdx ? C.moon : C.ink2, fontFamily: FONT.bold, fontSize: 13 }}>{d}</Text>
                  <Text style={{ color: i === todayIdx ? C.moon : C.ink2, fontFamily: FONT.body, fontSize: 11 }}>{addDays(first, i).getDate()}</Text>
                </View>
              ))}
            </View>
          </View>

          {!items.length && (
            <View style={{ alignItems: 'center', padding: 30 }}>
              <Text style={{ color: C.ink2, fontFamily: FONT.body, textAlign: 'center', marginBottom: 14 }}>دفترك فارغ. أضف أول بند، وليكن شيئًا صغيرًا تفعله كل يوم.</Text>
              <Pressable onPress={() => setEditing(true)} style={{ backgroundColor: C.moon, borderRadius: 12, paddingHorizontal: 18, paddingVertical: 10 }}><Text style={{ color: C.moonInk, fontFamily: FONT.bold }}>+ أضف أول بند</Text></Pressable>
            </View>
          )}

          {items.map(item => {
            const period = periodOf(item.period);
            const heading = period !== lastPeriod;
            lastPeriod = period;
            const checks = checksOf(week, item.id);
            const st = item.track ? startValue(week, prev, item.id) : null;
            const end = (week && week.end[item.id]) || '';
            const isOpen = !!open[item.id];
            return (
              <View key={item.id}>
                {heading && <Text style={{ color: C.periods[period], fontFamily: FONT.bold, fontSize: 13, marginTop: 12, marginBottom: 2 }}>● {PERIODS[period]}</Text>}
                <View style={{ borderBottomWidth: 1, borderBottomColor: C.rule }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                    <Pressable onPress={() => item.track && setOpen({ ...open, [item.id]: !isOpen })} style={{ width: 96, paddingEnd: 6, borderEndWidth: 0 }}>
                      <Text numberOfLines={2} style={{ color: C.ink, fontFamily: FONT.bold, fontSize: 14, textAlign: 'right' }}>{item.name}</Text>
                      {item.track && <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 10 }}>{isOpen ? '▲ ملاحظات' : '▼ ملاحظات'}</Text>}
                    </Pressable>
                    <View style={{ flex: 1, flexDirection: 'row' }}>
                      {checks.map((v, day) => (
                        <Cell key={day} state={checkState(v)} off={!dayOn(item, day)} today={day === todayIdx} future={day >= s.elapsed}
                          label={`${item.name} — ${DAYS[day]}: ${CHECK_LABELS[checkState(v)]}`} onPress={() => cycle(item, day)} />
                      ))}
                    </View>
                  </View>
                  {item.track && isOpen && (
                    <View style={{ paddingBottom: 10 }}>
                      <Text style={lbl}>بداية الأسبوع</Text>
                      <TextInput style={[fld, st.inherited && { color: C.ink2 }]} value={st.value} maxLength={LIMITS.MAX_TEXT} placeholder="أين بدأت؟" placeholderTextColor={C.ink2} onChangeText={v => note(item, 'start', v)} />
                      <Text style={lbl}>نهاية الأسبوع</Text>
                      <TextInput style={fld} value={end} maxLength={LIMITS.MAX_TEXT} placeholder="أين وصلت؟" placeholderTextColor={C.ink2} onChangeText={v => note(item, 'end', v)} />
                    </View>
                  )}
                </View>
              </View>
            );
          })}
        </ScrollView>
      </Animated.View>
      <EditItems visible={editing} onClose={() => setEditing(false)} />
    </View>
  );
}

const btn = { width: 40, height: 40, borderRadius: 20, backgroundColor: C.wash, alignItems: 'center', justifyContent: 'center' };
const arrow = { color: C.ink, fontFamily: FONT.bold, fontSize: 26, lineHeight: 30 };
const lbl = { color: C.ink2, fontFamily: FONT.body, fontSize: 11, marginTop: 6, marginBottom: 2, textAlign: 'right' };
const fld = { backgroundColor: C.paper, borderWidth: 1, borderColor: C.rule, borderRadius: 10, color: C.ink, fontFamily: FONT.body, fontSize: 14, paddingHorizontal: 10, paddingVertical: 7, textAlign: 'right' };
