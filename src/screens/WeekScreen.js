import * as Haptics from 'expo-haptics';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Dimensions, Easing, PanResponder, Pressable, ScrollView, StatusBar as RNStatusBar, Text, TextInput, View } from 'react-native';
import { useNotebook } from '../controller.js';
import { CHECK_DONE, CHECK_LABELS, CHECK_MISSED, DAYS, DAYS_SHORT, LIMITS, PERIODS } from '../core/config.js';
import { MOON_RADIUS } from '../core/moon.js';
import { addDays, fromKey, prevKey, todayKey, weekHijriText, weekRangeText } from '../core/dates.js';
import { C, FONT, T } from '../core/theme.js';
import { activeDays, activeOnDay, summarize, checkState, checksOf, dayOn, doneByDay, doneIn, ensureChecks, nextCheck, periodOf, startValue, summaryTitle, summarySubtitle, todayIndexIn } from '../core/week.js';
import { weekOf } from '../core/store.js';
import EditItems from './EditItems.js';
import DayBook from './DayBook.js';
import ShareSheet from './ShareSheet.js';
import { elapsedDays } from '../core/week.js';
import { play, loadSound } from '../sound.js';
import Moon, { MoonSmall } from '../ui/Moon.js';
import Icon from '../ui/Icon.js';
import Logo from '../ui/Logo.js';
import { Backdrop, IconBtn, SignFooter } from '../ui/chrome.js';

// A swipe is clearly horizontal and long enough (or a quick flick). Right = next week (RTL: it lies to the left).
const SWIPE = { MIN: 64, FLICK_MIN: 36, FLICK_V: 0.5, RATIO: 1.6, DRAG_MAX: 56 };


const notesPreview = (start, end) => {
  if (!start && !end) return 'أين بدأت؟ أين وصلت؟';
  return [start && `بدأت: ${start}`, end && `وصلت: ${end}`].filter(Boolean).join(' · ');
};

// .dc + .cb: a 48px cell holding a 32px circle in the period's colour.
function Cell({ state, off, today, future, pc, onPress, label }) {
  const done = state === CHECK_DONE, missed = state === CHECK_MISSED;
  const ring = done ? pc : missed ? 'transparent' : today && !off ? C.moon : C.ruleStrong;
  return (
    <View style={{ flex: 1, borderRadius: 10, backgroundColor: today && !off ? T.moonTint : 'transparent' }}>
      <Pressable disabled={off} onPress={onPress} accessibilityLabel={label} style={{ height: 48, alignItems: 'center', justifyContent: 'center' }}>
        <View style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 1.5, borderColor: ring, alignItems: 'center', justifyContent: 'center',
          backgroundColor: done ? pc : missed ? T.missFill : 'transparent', opacity: off ? 0.2 : future && !done && !missed ? 0.45 : 1 }}>
          {done && <Icon name="check" bold size={15} color={C.moonInk} />}
          {missed && <Icon name="minus" bold size={15} color={C.miss} />}
        </View>
      </Pressable>
    </View>
  );
}

const Dot = ({ kind }) => (
  <View style={{ width: 10, height: 10, borderRadius: 5, borderWidth: kind === 0 ? 1.5 : 0, borderColor: C.ruleStrong, backgroundColor: kind === 1 ? C.moon : kind === 2 ? T.missLegend : 'transparent' }} />
);
const legendTxt = { color: C.ink2, fontFamily: FONT.body, fontSize: 12, lineHeight: 19 };

export default function WeekScreen({ onSettings }) {
  const nb = useNotebook();
  const { store, sync, summary: s } = nb;
  const [editing, setEditing] = useState(false);
  const [shareTarget, setShareTarget] = useState(null);
  useEffect(() => { loadSound(); }, []);
  const [open, setOpen] = useState({});
  const dx = useRef(new Animated.Value(0)).current;
  const stepRef = useRef(nb.step);
  stepRef.current = nb.step;

  // The page follows the finger, slides off on a real swipe, and the next week slides in from the other side.
  const pan = useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > SWIPE.RATIO * Math.abs(g.dy),
    onPanResponderTerminationRequest: () => false,
    onPanResponderMove: (_, g) => dx.setValue(g.dx * 0.85),
    onPanResponderRelease: (_, g) => {
      const W = Dimensions.get('window').width;
      const far = Math.abs(g.dx) >= SWIPE.MIN || (Math.abs(g.dx) >= SWIPE.FLICK_MIN && Math.abs(g.vx) >= SWIPE.FLICK_V);
      if (far && Math.abs(g.dx) > SWIPE.RATIO * Math.abs(g.dy)) {
        const dir = g.dx > 0 ? 1 : -1;
        Haptics.selectionAsync().catch(() => {});
        Animated.timing(dx, { toValue: dir * W, duration: 140, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => {
          stepRef.current(dir);
          dx.setValue(-dir * W * 0.6);
          Animated.timing(dx, { toValue: 0, duration: 200, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
        });
      } else {
        Animated.spring(dx, { toValue: 0, useNativeDriver: true, bounciness: 0 }).start();
      }
    },
    onPanResponderTerminate: () => Animated.spring(dx, { toValue: 0, useNativeDriver: true }).start(),
  }), []);

  const cur = store.cur;
  const todayIdx = todayIndexIn(cur);
  const first = fromKey(cur);
  const prev = weekOf(store, prevKey(cur));
  const items = s.items;
  const week = s.week;
  const counts = doneByDay(items, week);

  function cycle(item, day) {
    if (!dayOn(item, day)) return;
    const w = nb.ensureWeek(cur);
    const checks = ensureChecks(w, item.id);
    const before = s.percent;
    checks[day] = nextCheck(checks[day]);
    sync.markDirty(cur, 'checks', item.id);
    Haptics.impactAsync(checks[day] === CHECK_DONE ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    nb.bump();
    // Same rules as the site: emptying a cell is silent; the full-moon fanfare replaces the tick when the week hits 100% now.
    const nowPct = summarize(items, w, s.elapsed).percent;
    if (nowPct === 100 && before < 100 && items.length) play('celebrate');
    else if (checks[day] === CHECK_DONE) play('check');
    else if (checks[day] === CHECK_MISSED) play('missed');
  }
  function note(item, field, value) {
    nb.ensureWeek(cur)[field][item.id] = value;
    sync.markDirty(cur, field, item.id);
    nb.bump();
  }

  const banner = nb.status.saveFailed ? 'تعذّر الحفظ على الخادم. سنعيد المحاولة تلقائيًا.' : nb.status.loadFailed ? 'تعذّر تحميل هذا الأسبوع، تحقق من الإنترنت.' : nb.status.limitHit ? 'رُفض آخر تعديل لأنه تجاوز الحدود.' : nb.offline ? 'بدون اتصال. تعديلاتك محفوظة على الجهاز وهتتبعت لما النت يرجع.' : '';
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    if (!nb.savedAt) return undefined;
    setSaved(true);
    const t = setTimeout(() => setSaved(false), 1400);
    return () => clearTimeout(t);
  }, [nb.savedAt]);
  const W = { marginHorizontal: 12 };
  let lastPeriod = null;

  const rows = [];
  items.forEach((item, index) => {
    const period = periodOf(item.period);
    const pc = C.periods[period];
    const checks = checksOf(week, item.id);
    const st = item.track ? startValue(week, prev, item.id) : null;
    const end = (week && week.end[item.id]) || '';
    const isOpen = !!open[item.id];
    if (period !== lastPeriod) {
      rows.push(
        <View key={'p' + period + index} style={[W, { flexDirection: 'row-reverse', alignItems: 'center', gap: 8, marginTop: index === 0 ? 8 : 16 }]}>
          <Text style={{ color: pc, fontFamily: FONT.hand, fontSize: 17, lineHeight: 24 }}>{PERIODS[period]}</Text>
          <View style={{ flex: 1, height: 1, backgroundColor: pc + '47' }} />
        </View>);
    }
    lastPeriod = period;
    rows.push(
      <View key={item.id} style={[W, { paddingTop: 8, paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: C.rule }]}>
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ flex: 1, color: C.ink, fontFamily: FONT.bold, fontSize: 16, lineHeight: 26 }}>{item.name}</Text>
          <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 12, lineHeight: 26, writingDirection: 'ltr' }}>
            {activeDays(item)} / <Text style={{ color: C.ink, fontFamily: FONT.bold, fontSize: 16 }}>{doneIn(item, checks)}</Text>
          </Text>
        </View>
        <View style={{ flexDirection: 'row-reverse', marginTop: 2 }}>
          {checks.map((v, day) => (
            <Cell key={day} pc={pc} state={checkState(v)} off={!dayOn(item, day)} today={day === todayIdx} future={day >= s.elapsed}
              label={`${item.name} — ${DAYS[day]}: ${CHECK_LABELS[checkState(v)]}`} onPress={() => cycle(item, day)} />
          ))}
        </View>
        {item.track && (
          <>
            <Pressable onPress={() => setOpen({ ...open, [item.id]: !isOpen })} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, minHeight: 44 }}>
              <Icon name="pencil-simple-line" size={13} color={C.ink2} />
              <Text numberOfLines={1} style={{ flex: 1, color: C.ink2, fontFamily: FONT.body, fontSize: 13 }}>{notesPreview(st.value, end)}</Text>
              <View style={{ transform: [{ rotate: isOpen ? '180deg' : '0deg' }] }}><Icon name="caret-down" bold size={12} color={C.ink2} /></View>
            </Pressable>
            {isOpen && (
              <View style={{ flexDirection: 'row-reverse', paddingBottom: 8 }}>
                <View style={{ flex: 1, paddingEnd: 8 }}>
                  <Text style={lbl}>بداية الأسبوع</Text>
                  <TextInput style={[fld, !st.value && fldEmpty, st.inherited && { color: C.ink2 }]} value={st.value} maxLength={LIMITS.MAX_TEXT} placeholder="أين بدأت؟" placeholderTextColor={PH} onChangeText={v => note(item, 'start', v)} />
                </View>
                <View style={{ flex: 1, paddingStart: 8 }}>
                  <Text style={lbl}>نهاية الأسبوع</Text>
                  <TextInput style={[fld, !end && fldEmpty]} value={end} maxLength={LIMITS.MAX_TEXT} placeholder="أين وصلت؟" placeholderTextColor={PH} onChangeText={v => note(item, 'end', v)} />
                </View>
              </View>
            )}
          </>
        )}
      </View>);
  });

  const stat = (label, value, good) => (
    <View key={label} style={{ flexDirection: 'row-reverse', alignItems: 'baseline', justifyContent: 'space-between', gap: 16, paddingVertical: 10, borderTopWidth: 1, borderTopColor: C.rule }}>
      <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 13 }}>{label}</Text>
      <Text numberOfLines={1} style={{ flex: 1, textAlign: 'left', color: good ? C.moon : C.ink, fontFamily: FONT.semi, fontSize: 14 }}>{value}</Text>
    </View>
  );

  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <Animated.View style={{ flex: 1, transform: [{ translateX: dx }] }} {...pan.panHandlers}>
        <ScrollView stickyHeaderIndices={[3]} contentContainerStyle={{ paddingTop: RNStatusBar.currentHeight || 0, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          {/* header.top */}
          <View style={[W, { paddingTop: 16, paddingBottom: 8 }]}>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 12, flexShrink: 1 }}>
                <Logo size={42} />
                <View>
                  <Text style={{ color: C.moon, fontFamily: FONT.hand, fontSize: 28, lineHeight: 34 }}>أسبوعي</Text>
                  <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 12, lineHeight: 17 }}>دفتر العادات والبدايات</Text>
                </View>
              </View>
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
                <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, opacity: saved ? 1 : 0 }}>
                  <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.moon }} />
                  <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 12 }}>تم الحفظ</Text>
                </View>
                <IconBtn icon="share-network" label="مشاركة الأسبوع كصورة" onPress={() => { if (elapsedDays(cur) > 0) setShareTarget({ kind: 'week' }); }} />
                <IconBtn icon="gear-six" label="تعديل البنود والإعدادات" onPress={() => setEditing(true)} />
              </View>
            </View>
            <View style={{ marginTop: 16, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
              <View style={{ flexShrink: 1 }}>
                <Text style={{ color: C.ink, fontFamily: FONT.hand, fontSize: 24, lineHeight: 31 }}>{weekRangeText(cur)}</Text>
                <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 13, lineHeight: 21 }}>{weekHijriText(cur)}</Text>
              </View>
              <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
                {cur !== todayKey() && (
                  <Pressable onPress={() => nb.goTo(todayKey())} style={{ height: 44, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: C.rule, justifyContent: 'center' }}>
                    <Text style={{ color: C.ink, fontFamily: FONT.bold, fontSize: 14 }}>هذا الأسبوع</Text>
                  </Pressable>
                )}
                <IconBtn icon="caret-right" bold label="الأسبوع السابق" onPress={() => nb.step(-1)} />
                <IconBtn icon="caret-left" bold label="الأسبوع التالي" onPress={() => nb.step(1)} />
              </View>
            </View>
            {!!banner && (
              <View style={{ marginTop: 12, paddingVertical: 10, paddingHorizontal: 14, borderRadius: 10, backgroundColor: T.alertBg, borderWidth: 1, borderColor: T.alertBorder }}>
                <Text style={{ color: C.ink, fontFamily: FONT.body, fontSize: 14 }}>{banner}</Text>
              </View>
            )}
          </View>

          {/* summary */}
          <View style={[W, { marginTop: 12, flexDirection: 'row-reverse', alignItems: 'center', gap: 16 }]}>
            <Moon fraction={s.ratio} size={68} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontFamily: FONT.hand, fontSize: 21, lineHeight: 28 }}>{summaryTitle(s.percent, s.elapsed)}</Text>
              <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 13, marginTop: 2, lineHeight: 21 }}>
                <Text style={{ color: C.moon, fontFamily: FONT.bold }}>{s.percent}%</Text> · {summarySubtitle(s, items.length, s.elapsed)}
              </Text>
            </View>
          </View>

          {/* legend */}
          <View style={[W, { marginTop: 12, marginBottom: 4, flexDirection: 'row-reverse', flexWrap: 'wrap', alignItems: 'center', columnGap: 6 }]}>
            <Text style={legendTxt}>اضغط الدائرة:</Text>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}><Dot kind={1} /><Text style={legendTxt}>أنجزت</Text></View>
            <Text style={legendTxt}>←</Text>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}><Dot kind={2} /><Text style={legendTxt}>فاتني</Text></View>
            <Text style={legendTxt}>←</Text>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 4 }}><Dot kind={0} /><Text style={legendTxt}>فارغة</Text></View>
          </View>

          {/* days head (sticky) */}
          <View style={{ backgroundColor: C.bg }}>
            <View style={[W, { flexDirection: 'row-reverse', borderBottomWidth: 1, borderBottomColor: C.ruleStrong }]}>
              {DAYS_SHORT.map((d, i) => (
                <View key={i} style={{ flex: 1, alignItems: 'center', paddingTop: 6, paddingBottom: 4, borderTopStartRadius: 10, borderTopEndRadius: 10, backgroundColor: i === todayIdx ? T.moonTint14 : 'transparent' }}>
                  <Text style={{ color: i === todayIdx ? C.moon : C.ink2, fontFamily: FONT.semi, fontSize: 13, lineHeight: 17 }}>{d}</Text>
                  <Text style={{ color: i === todayIdx ? C.moon : C.ink2, fontFamily: FONT.body, fontSize: 11, lineHeight: 15, opacity: 0.8 }}>{addDays(first, i).getDate()}</Text>
                </View>
              ))}
            </View>
          </View>

          {!items.length && (
            <View style={{ alignItems: 'center', padding: 32, gap: 12 }}>
              <Logo size={56} />
              <Text style={{ color: C.ink2, fontFamily: FONT.body, textAlign: 'center' }}>دفترك فارغ. أضف أول بند، وليكن شيئًا صغيرًا تفعله كل يوم.</Text>
              <Pressable onPress={() => setEditing(true)} style={{ height: 44, paddingHorizontal: 18, borderRadius: 10, backgroundColor: C.moon, flexDirection: 'row-reverse', alignItems: 'center', gap: 8 }}>
                <Icon name="plus" bold size={16} color={C.moonInk} /><Text style={{ color: C.moonInk, fontFamily: FONT.bold }}>أضف أول بند</Text>
              </Pressable>
            </View>
          )}
          {rows}
          {!!items.length && <DayBook onShareDay={i => setShareTarget({ kind: 'day', index: i })} />}

          {/* the week's rhythm */}
          {items.length > 0 && (
            <View style={[W, { marginTop: 32 }]}>
              <Text style={{ color: C.ink, fontFamily: FONT.hand, fontSize: 20, lineHeight: 28, marginBottom: 12 }}>إيقاع الأسبوع</Text>
              <View style={{ flexDirection: 'row-reverse' }}>
                {DAYS.map((name, day) => {
                  const count = counts[day], tracked = activeOnDay(items, day);
                  return (
                    <View key={day} style={{ flex: 1, alignItems: 'center', gap: 4, paddingVertical: 8, borderRadius: 10, backgroundColor: day === todayIdx ? T.moonTint : 'transparent' }}>
                      <Text style={{ color: C.ink, fontFamily: FONT.bold, fontSize: 13, minHeight: 20 }}>{day >= s.elapsed && !count ? '' : count}</Text>
                      <MoonSmall fraction={tracked ? count / tracked : 0} />
                      <Text style={{ color: day === todayIdx ? C.moon : C.ink2, fontFamily: day === todayIdx ? FONT.bold : FONT.body, fontSize: 11 }}>{name}</Text>
                    </View>
                  );
                })}
              </View>
              <View style={{ marginTop: 16 }}>
                {s.best ? stat('الأقوى', s.best.name, true) : null}
                {s.worst ? stat('يحتاج عناية', s.worst.name) : null}
                {s.trackedCount ? stat('نهايات مكتوبة', `${s.endsWritten} من ${s.trackedCount}`) : null}
              </View>
            </View>
          )}
          <SignFooter />
        </ScrollView>
      </Animated.View>
      {shareTarget && <ShareSheet nb={nb} target={shareTarget} onClose={() => setShareTarget(null)} />}
      <EditItems visible={editing} onClose={() => setEditing(false)} onSettings={() => { setEditing(false); onSettings(); }} />
    </View>
  );
}

const PH = 'rgba(176,184,200,0.7)';
const fldEmpty = { fontFamily: FONT.body, fontSize: 14 };
const lbl = { color: C.ink2, fontFamily: FONT.body, fontSize: 12 };
const fld = { width: '100%', minWidth: 0, height: 44, padding: 0, borderBottomWidth: 1, borderBottomColor: C.ruleStrong, color: C.ink, fontFamily: FONT.hand, fontSize: 18, textAlign: 'right' };
