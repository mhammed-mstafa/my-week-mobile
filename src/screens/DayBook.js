// "قسم اليوم": pick a day, pick what it holds (notes, time log or work sessions). Rules live in core/day.js, shared with the site.
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useNotebook } from '../controller.js';
import { BREAK_DEFAULT_MIN, BREAK_STEP_MIN, DAY_TYPES, DAYS, DAYS_SHORT, LIMITS, SESSION_DEFAULT_MIN, SESSION_STEP_MIN } from '../core/config.js';
import { addDays, fromKey } from '../core/dates.js';
import { C, FONT, T } from '../core/theme.js';
import { ensureWeek, weekOf } from '../core/store.js';
import {
  BOX, BULLET, LOG_ERRORS, addToList, checkLogEdit, continueList, dayId, dayOf, daySummary, defaultDay, ensureDay, formatDuration,
  groupSessions, isTime, logMinutes, newBreak, newLogRow, newSession, sessionStats, toggleMark, toggleSession, toggleTick,
} from '../core/day.js';
import { elapsedDays, todayIndexIn } from '../core/week.js';
import Icon from '../ui/Icon.js';
import { play } from '../sound.js';

const PRESETS = { s: [15, 25, 45, 60, 90], b: [5, 10, 15, 20] };
const STEP = { s: SESSION_STEP_MIN, b: BREAK_STEP_MIN };
const row = { flexDirection: 'row-reverse', alignItems: 'center' };
const chip = on => ({ flex: 1, height: 40, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: on ? C.moon : C.rule, backgroundColor: on ? T.moonTint : 'transparent' });
const txt = (extra) => ({ color: C.ink, fontFamily: FONT.body, fontSize: 14, ...extra });
const smBtn = { width: 40, height: 40, borderRadius: 10, borderWidth: 1, borderColor: C.rule, alignItems: 'center', justifyContent: 'center' };

export default function DayBook({ onShareDay }) {
  const nb = useNotebook();
  const { store, sync } = nb;
  const cur = store.cur;
  const [selected, setSelected] = useState(defaultDay(todayIndexIn(cur)));
  const [pend, setPend] = useState({ s: SESSION_DEFAULT_MIN, b: BREAK_DEFAULT_MIN });
  const [pick, setPick] = useState(null);
  const [error, setError] = useState('');
  const shown = useRef(cur);
  const sel = useRef({ start: 0, end: 0 });
  useEffect(() => {
    if (shown.current !== cur) { shown.current = cur; setSelected(defaultDay(todayIndexIn(cur))); setPick(null); }
  }, [cur]);
  useEffect(() => { if (!error) return undefined; const t = setTimeout(() => setError(''), 4000); return () => clearTimeout(t); }, [error]);

  const week = weekOf(store, cur);
  const day = dayOf(week, selected);
  const first = fromKey(cur);
  const today = todayIndexIn(cur);
  const edit = () => ensureDay(nb.ensureWeek(cur), selected);
  const saved = () => { sync.markDirty(cur, 'day', dayId(selected)); nb.bump(); };
  const future = selected >= elapsedDays(cur);

  function addSession(kind) {
    const d = edit();
    if (kind === 'b' && !d.w.length) return;
    if (!addToList(d.w, kind === 'b' ? newBreak(pend.b) : newSession(pend.s))) return;
    setPick(null); saved();
  }
  const step = (k, delta) => setPend({ ...pend, [k]: Math.min(LIMITS.MAX_SESSION_MIN, Math.max(1, pend[k] + delta * STEP[k])) });

  // ---- notes ----
  const fmt = change => { if (!change) return; edit().n = change.text; sel.current = { start: change.caret, end: change.caret }; saved(); };
  const notes = (
    <View>
      <View style={{ ...row, gap: 8, marginBottom: 8 }}>
        <Pressable style={smBtn} onPress={() => fmt(toggleMark(day.n, sel.current.start, BULLET))} accessibilityLabel="نقطة"><Icon name="list-bullets" bold size={18} color={C.ink} /></Pressable>
        <Pressable style={smBtn} onPress={() => fmt(toggleMark(day.n, sel.current.start, BOX))} accessibilityLabel="خانة اختيار"><Icon name="check-square" bold size={18} color={C.ink} /></Pressable>
        <Pressable style={smBtn} onPress={() => fmt(toggleTick(day.n, sel.current.start))} accessibilityLabel="تحديد الخانة"><Icon name="checks" bold size={18} color={C.ink} /></Pressable>
      </View>
      <TextInput multiline value={day.n} maxLength={LIMITS.MAX_DAY_NOTES} placeholder="اكتب ملاحظات يومك هنا…" placeholderTextColor="rgba(176,184,200,0.7)"
        onChangeText={t => {
          const prev = day.n, at = sel.current.start;
          // Enter on a list line continues the list (same rule as the site).
          if (t.length === prev.length + 1 && t[at] === '\n') { const c = continueList(prev, at); if (c) { fmt(c); return; } }
          edit().n = t; saved();
        }}
        onSelectionChange={e => { sel.current = e.nativeEvent.selection; }}
        style={{ minHeight: 160, textAlignVertical: 'top', borderWidth: 1, borderColor: C.rule, borderRadius: 10, padding: 12, color: C.ink, fontFamily: FONT.body, fontSize: 15, backgroundColor: T.moonTint ? C.wash : 'transparent', textAlign: 'right' }} />
    </View>
  );

  // ---- time log ----
  const setLog = (i, field, value) => {
    const d = edit();
    if (field !== 'x') {
      if (value !== '' && !isTime(value)) { setError('اكتب الوقت بصيغة 14:30'); return false; }
      const problem = checkLogEdit(d.l, i, field, value);
      if (problem) { setError(LOG_ERRORS[problem]); return false; }
    }
    d.l[i][field] = value; saved(); return true;
  };
  const TimeField = ({ r, i, field, label }) => {
    const [v, setV] = useState(r[field] || '');
    useEffect(() => setV(r[field] || ''), [r[field]]);
    const commit = () => { if (v === (r[field] || '')) return; const ok = setLog(i, field, v); if (!ok) setV(r[field] || ''); };
    return (
      <View style={{ flex: 1 }}>
        <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 11, textAlign: 'right' }}>{label}</Text>
        <TextInput value={v} placeholder="--:--" placeholderTextColor="rgba(176,184,200,0.5)" keyboardType="numbers-and-punctuation" maxLength={5}
          onChangeText={t => { const digits = t.replace(/[^0-9]/g, '').slice(0, 4); setV(digits.length > 2 ? digits.slice(0, 2) + ':' + digits.slice(2) : digits); }}
          onEndEditing={commit} onBlur={commit}
          style={{ height: 40, borderWidth: 1, borderColor: C.rule, borderRadius: 10, color: C.ink, fontFamily: FONT.body, fontSize: 15, textAlign: 'center', writingDirection: 'ltr', backgroundColor: C.wash }} />
      </View>
    );
  };
  const mins = logMinutes(day.l);
  const log = (
    <View>
      <View style={{ gap: 10 }}>
        {day.l.map((r, i) => (
          <View key={i} style={{ gap: 6 }}>
            <View style={{ ...row, gap: 8, alignItems: 'flex-end' }}>
              <TimeField r={r} i={i} field="s" label="من" />
              <TimeField r={r} i={i} field="e" label="إلى" />
              <Pressable style={smBtn} onPress={() => { edit().l.splice(i, 1); saved(); }} accessibilityLabel="حذف الفترة"><Icon name="trash" size={18} color={C.ink2} /></Pressable>
            </View>
            <TextInput defaultValue={r.x || ''} maxLength={LIMITS.MAX_LOG_TEXT} placeholder="ماذا فعلت؟" placeholderTextColor="rgba(176,184,200,0.7)"
              onChangeText={t => setLog(i, 'x', t)}
              style={{ height: 40, borderWidth: 1, borderColor: C.rule, borderRadius: 10, paddingHorizontal: 10, color: C.ink, fontFamily: FONT.body, fontSize: 15, textAlign: 'right', backgroundColor: C.wash }} />
          </View>
        ))}
      </View>
      {!!error && <Text style={{ color: C.danger, fontFamily: FONT.body, fontSize: 13, marginTop: 8, textAlign: 'right' }}>{error}</Text>}
      <View style={{ ...row, justifyContent: 'space-between', marginTop: 14 }}>
        <Pressable disabled={day.l.length >= LIMITS.MAX_LOG_ROWS} onPress={() => { const d = edit(); d.l.push(newLogRow(d.l)); saved(); }}
          style={{ ...row, gap: 6, height: 40, paddingHorizontal: 14, borderRadius: 10, borderWidth: 1, borderColor: C.ruleStrong, opacity: day.l.length >= LIMITS.MAX_LOG_ROWS ? 0.4 : 1 }}>
          <Icon name="plus" bold size={14} color={C.ink} /><Text style={txt({ fontFamily: FONT.semi })}>إضافة فترة</Text>
        </Pressable>
        <Text style={{ color: C.ink2, fontFamily: FONT.semi, fontSize: 13 }}>{mins ? `المجموع: ${formatDuration(mins)} ساعة` : ''}</Text>
      </View>
    </View>
  );

  // ---- work sessions ----
  const stats = sessionStats(day.w);
  const Sess = ({ r }) => (
    <View style={{ margin: 4 }}>
      <Pressable onPress={() => { const d = edit(); if (toggleSession(d.w, r.index)) { if (d.w[r.index].d === 1) play('check'); Haptics.selectionAsync().catch(() => {}); saved(); } }}
        accessibilityLabel={`جلسة ${r.m} دقيقة`}
        style={{ width: 58, height: 58, borderRadius: 29, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', borderColor: r.d === 1 ? C.moon : C.ruleStrong, backgroundColor: r.d === 1 ? C.moon : 'transparent' }}>
        <Text style={{ color: r.d === 1 ? C.moonInk : C.ink, fontFamily: FONT.bold, fontSize: 17, lineHeight: 22 }}>{r.m}</Text>
        <Text style={{ color: r.d === 1 ? C.moonInk : C.ink2, fontFamily: FONT.body, fontSize: 10, lineHeight: 12 }}>دقيقة</Text>
      </Pressable>
      <Pressable onPress={() => { edit().w.splice(r.index, 1); saved(); }} accessibilityLabel="حذف الجلسة" hitSlop={8}
        style={{ position: 'absolute', top: -4, right: -4, width: 20, height: 20, borderRadius: 10, backgroundColor: C.paper, borderWidth: 1, borderColor: C.rule, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="x" bold size={10} color={C.ink2} />
      </Pressable>
    </View>
  );
  const Arrows = ({ k }) => (
    <View style={{ gap: 3 }}>
      {['up', 'down'].map(dir => (
        <Pressable key={dir} onPress={() => step(k, dir === 'up' ? 1 : -1)} hitSlop={6} accessibilityLabel={dir === 'up' ? 'زيادة' : 'إنقاص'}
          style={{ width: 26, height: 20, borderRadius: 6, borderWidth: 1, borderColor: C.rule, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name={dir === 'up' ? 'caret-up' : 'caret-down'} bold size={10} color={C.ink2} />
        </Pressable>
      ))}
    </View>
  );
  const Picker = ({ k }) => (
    <View style={{ ...row, flexWrap: 'wrap', gap: 8, marginTop: 8, padding: 8, borderWidth: 1, borderColor: C.rule, borderRadius: 12, backgroundColor: C.wash }}>
      {PRESETS[k].map(m => (
        <Pressable key={m} onPress={() => { setPend({ ...pend, [k]: m }); setPick(null); }}
          style={{ flex: 1, minWidth: 44, height: 38, borderRadius: 8, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: m === pend[k] ? (k === 'b' ? C.periods.sobh : C.moon) : C.rule, backgroundColor: m === pend[k] ? (k === 'b' ? C.periods.sobh : C.moon) : 'transparent' }}>
          <Text style={{ color: m === pend[k] ? C.moonInk : C.ink, fontFamily: FONT.semi, fontSize: 14 }}>{m}</Text>
        </Pressable>
      ))}
    </View>
  );
  const full = day.w.length >= LIMITS.MAX_SESSIONS;
  const ghostSession = (
    <View style={{ ...row, gap: 8, margin: 4 }}>
      <View style={{ width: 58, height: 58, borderRadius: 29, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', borderColor: pick === 's' ? C.moon : C.ruleStrong, backgroundColor: pick === 's' ? T.moonTint : 'transparent' }}>
        <Pressable disabled={full} onPress={() => addSession('s')} accessibilityLabel={`أضف جلسة ${pend.s} دقيقة`} style={{ width: 40, height: 26, alignItems: 'center', justifyContent: 'center', opacity: full ? 0.35 : 1 }}><Icon name="plus" bold size={18} color={C.ink} /></Pressable>
        <Pressable onPress={() => setPick(pick === 's' ? null : 's')} style={{ ...row, gap: 2, height: 22, justifyContent: 'center' }}>
          <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 11, lineHeight: 14 }}>{pend.s} د</Text><Icon name="caret-down" bold size={9} color={C.ink2} />
        </Pressable>
      </View>
      <Arrows k="s" />
    </View>
  );
  const brk = (r, ghost) => (
    <View style={{ ...row, gap: 8, minHeight: 44, width: '100%' }}>
      <View style={{ flex: 1, height: 1, backgroundColor: C.periods.sobh, opacity: 0.55 }} />
      {ghost ? (
        <>
          <View style={{ ...row, gap: 4, height: 34, paddingHorizontal: 10, borderRadius: 17, borderWidth: 1, borderStyle: 'dashed', borderColor: pick === 'b' ? C.periods.sobh : C.ruleStrong }}>
            <Pressable disabled={full} onPress={() => addSession('b')} accessibilityLabel={`أضف استراحة ${pend.b} دقيقة`} style={{ ...row, gap: 2, height: 34, opacity: full ? 0.35 : 1 }}><Icon name="coffee" bold size={14} color={C.periods.sobh} /><Icon name="plus" bold size={12} color={C.periods.sobh} /></Pressable>
            <Pressable onPress={() => setPick(pick === 'b' ? null : 'b')} style={{ ...row, gap: 2, height: 34 }}><Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 13 }}>{pend.b} د</Text><Icon name="caret-down" bold size={10} color={C.ink2} /></Pressable>
          </View>
          <Arrows k="b" />
        </>
      ) : (
        <View style={{ ...row, gap: 4, height: 34, paddingHorizontal: 10, borderRadius: 17, borderWidth: 1, borderColor: C.periods.sobh }}>
          <Icon name="coffee" bold size={14} color={C.periods.sobh} />
          <Text style={{ color: C.periods.sobh, fontFamily: FONT.bold, fontSize: 13 }}>{r.m}</Text><Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 11 }}>د</Text>
          <Pressable onPress={() => { edit().w.splice(r.index, 1); saved(); }} hitSlop={8} accessibilityLabel="حذف الاستراحة"><Icon name="x" bold size={10} color={C.ink2} /></Pressable>
        </View>
      )}
      <View style={{ flex: 1, height: 1, backgroundColor: C.periods.sobh, opacity: 0.55 }} />
    </View>
  );
  const segs = groupSessions(day.w);
  const endsWithSet = segs.length > 0 && segs[segs.length - 1].type === 'set';
  if (!endsWithSet) segs.push({ type: 'set', items: [] });
  const lastSet = segs.length - 1;
  const sessions = (
    <View>
      {!!error && <Text style={{ color: C.danger, fontFamily: FONT.body, fontSize: 13, textAlign: 'right' }}>{error}</Text>}
      <View style={{ gap: 4, marginTop: 8 }}>
        {segs.map((g, n) => {
          if (g.type === 'break') return <View key={n}>{brk(g.item, false)}</View>;
          const last = n === lastSet;
          return (
            <View key={n}>
              <View style={{ ...row, flexWrap: 'wrap', padding: 4, borderRadius: 14, backgroundColor: C.wash }}>{g.items.map(r => <Sess key={r.index} r={r} />)}{last && ghostSession}</View>
              {last && pick === 's' && <Picker k="s" />}
              {last && !!day.w.length && <View>{brk(null, true)}{pick === 'b' && <Picker k="b" />}</View>}
            </View>
          );
        })}
      </View>
      <Text style={{ color: C.ink2, fontFamily: FONT.semi, fontSize: 13, marginTop: 8, textAlign: 'right' }}>{stats.total ? `أنجزت ${stats.done} من ${stats.total} جلسات${stats.minutes ? ` · ${stats.minutes} دقيقة` : ''}` : ''}</Text>
    </View>
  );

  return (
    <View style={{ marginHorizontal: 12, marginTop: 28, paddingTop: 20, borderTopWidth: 1, borderTopColor: C.rule }}>
      <View style={{ ...row, justifyContent: 'space-between', marginBottom: 14 }}>
        <Text style={{ color: C.ink, fontFamily: FONT.hand, fontSize: 24 }}>قسم اليوم</Text>
        <Pressable disabled={future} onPress={() => onShareDay && onShareDay(selected)} style={{ ...row, gap: 6, height: 40, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: C.ruleStrong, opacity: future ? 0.4 : 1 }}>
          <Icon name="share-network" size={16} color={C.ink} /><Text style={txt({ fontFamily: FONT.semi, fontSize: 13 })}>مشاركة اليوم</Text>
        </Pressable>
      </View>
      <View style={{ ...row, gap: 4, marginBottom: 8 }}>
        {DAYS.map((name, i) => (
          <Pressable key={i} onPress={() => { setSelected(i); setPick(null); }} accessibilityLabel={name}
            style={{ flex: 1, minHeight: 56, borderRadius: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center', borderColor: i === selected ? C.moon : C.rule, backgroundColor: i === selected ? T.moonTint : 'transparent' }}>
            <Text style={{ color: i === selected ? C.moon : C.ink, fontFamily: FONT.semi, fontSize: 12 }}>{DAYS_SHORT[i]}</Text>
            <Text style={{ color: i === today ? C.moon : C.ink2, fontFamily: i === today ? FONT.bold : FONT.body, fontSize: 10 }}>{addDays(first, i).getDate()}</Text>
            <View style={{ position: 'absolute', bottom: 4, width: 5, height: 5, borderRadius: 3, backgroundColor: daySummary(dayOf(week, i)) ? C.moon : 'transparent' }} />
          </Pressable>
        ))}
      </View>
      <View style={{ ...row, gap: 4 }}>
        {Object.entries(DAY_TYPES).map(([k, label]) => (
          <Pressable key={k} style={chip(day.t === k)} onPress={() => { if (day.t !== k) { edit().t = k; saved(); } }}>
            <Text style={{ color: day.t === k ? C.moon : C.ink, fontFamily: FONT.body, fontSize: 13 }}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <View style={{ marginTop: 16 }}>
        {day.t === 'notes' ? notes : day.t === 'log' ? log : day.t === 'sessions' ? sessions
          : <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 13, textAlign: 'right' }}>اختر ما تريد تسجيله في هذا اليوم.</Text>}
      </View>
    </View>
  );
}
