// Share the week or one day as a picture: a card drawn with the app's own views, captured to a PNG, handed to the system share sheet.
import { useRef, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { MESSAGES } from '../core/config.js';
import { C, FONT, T } from '../core/theme.js';
import { buildShareModel, shareAlt, shareFileName } from '../core/share.js';
import { buildDayModel, logTotalText } from '../core/shareDay.js';
import { itemsOf, weekOf } from '../core/store.js';
import { prevKey } from '../core/dates.js';
import Icon from '../ui/Icon.js';
import Logo from '../ui/Logo.js';
import { MoonSmall } from '../ui/Moon.js';

const row = { flexDirection: 'row-reverse', alignItems: 'center' };
const CARD_W = 360;
const STATE = { 1: C.moon, 2: C.miss };

function Header({ sub, name }) {
  return (
    <View style={{ alignItems: 'center', gap: 6 }}>
      <View style={{ ...row, gap: 10 }}><Logo size={36} /><Text style={{ color: C.moon, fontFamily: FONT.hand, fontSize: 30 }}>أسبوعي</Text></View>
      <Text style={{ color: C.ink2, fontFamily: FONT.semi, fontSize: 12 }}>{name ? `دفتر ${name}` : 'دفتر العادات والبدايات'}</Text>
      <Text style={{ color: C.ink, fontFamily: FONT.semi, fontSize: 13 }}>{sub}</Text>
    </View>
  );
}
const Foot = () => <Text style={{ color: C.moon, fontFamily: FONT.hand, fontSize: 18, textAlign: 'center', marginTop: 14 }}>محمد مصطفى</Text>;

function WeekCard({ m }) {
  return (
    <View style={{ width: CARD_W, backgroundColor: C.bg, padding: 18 }}>
      <Header name={m.userName} sub={m.hijri ? `${m.range} · ${m.hijri}` : m.range} />
      <View style={{ ...row, justifyContent: 'center', gap: 16, marginTop: 14 }}>
        <MoonSmall fraction={m.ratio} size={64} />
        <View style={{ alignItems: 'center' }}>
          <Text style={{ color: C.moon, fontFamily: FONT.bold, fontSize: 34, lineHeight: 42 }}>{m.percent}%</Text>
          <Text style={{ color: C.ink, fontFamily: FONT.hand, fontSize: 18 }}>{m.title}</Text>
          <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 11 }}>{m.subtitle}</Text>
        </View>
      </View>
      <View style={{ ...row, marginTop: 14, borderBottomWidth: 1, borderBottomColor: C.ruleStrong, paddingBottom: 4 }}>
        {m.bars.map((b, i) => (
          <View key={i} style={{ flex: 1, alignItems: 'center', backgroundColor: i === m.todayIdx ? T.moonTint14 : 'transparent', borderRadius: 6 }}>
            <Text style={{ color: i === m.todayIdx ? C.moon : C.ink, fontFamily: FONT.semi, fontSize: 11 }}>{b.label}</Text>
            <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 9 }}>{b.date}</Text>
          </View>
        ))}
      </View>
      {m.rows.slice(0, 12).map((r, i) => (
        <View key={i} style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: C.rule }}>
          <View style={{ ...row, justifyContent: 'space-between' }}>
            <View style={{ ...row, gap: 6, flexShrink: 1 }}><View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: C.periods[r.period] }} /><Text numberOfLines={1} style={{ color: C.ink, fontFamily: FONT.semi, fontSize: 13 }}>{r.name}</Text></View>
            <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 11, writingDirection: 'ltr' }}>{r.active} / {r.done}</Text>
          </View>
          <View style={{ ...row, marginTop: 4 }}>
            {r.cells.map((c, j) => (
              <View key={j} style={{ flex: 1, alignItems: 'center' }}>
                <View style={{ width: 20, height: 20, borderRadius: 10, borderWidth: 1.2, borderColor: c === 1 ? C.periods[r.period] : C.ruleStrong, backgroundColor: c === 1 ? C.periods[r.period] : c === 2 ? T.missFill : 'transparent', opacity: c === -1 ? 0.2 : 1 }} />
              </View>
            ))}
          </View>
        </View>
      ))}
      {m.rows.length > 12 && <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 11, textAlign: 'center', marginTop: 6 }}>{`+ ${m.rows.length - 12} بنود أخرى`}</Text>}
      <Foot />
    </View>
  );
}

function DayCard({ m }) {
  const Sec = ({ t, children }) => (<View style={{ marginTop: 14 }}><Text style={{ color: C.ink2, fontFamily: FONT.semi, fontSize: 12, textAlign: 'right', marginBottom: 6 }}>{t}</Text>{children}</View>);
  return (
    <View style={{ width: CARD_W, backgroundColor: C.bg, padding: 18 }}>
      <Header name={m.userName} sub={m.hijri ? `${m.dateText} · ${m.hijri}` : m.dateText} />
      <View style={{ alignItems: 'center', marginTop: 10 }}>
        <Text style={{ color: C.moon, fontFamily: FONT.hand, fontSize: 24 }}>{m.title}</Text>
        <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 12 }}>{m.subtitle}</Text>
      </View>
      {!!m.rows.length && <Sec t="البنود">{m.rows.slice(0, 14).map((r, i) => (
        <View key={i} style={{ ...row, gap: 8, paddingVertical: 3, opacity: m.empty ? 0.5 : 1 }}>
          <View style={{ width: 14, height: 14, borderRadius: 7, borderWidth: 1.2, borderColor: r.state === 1 ? C.periods[r.period] : C.ruleStrong, backgroundColor: r.state === 1 ? C.periods[r.period] : 'transparent' }} />
          <Text style={{ color: C.ink, fontFamily: FONT.body, fontSize: 13 }}>{r.name}</Text>
        </View>))}</Sec>}
      {!!m.sessions.total && <Sec t={`الجلسات · ${m.sessions.done} من ${m.sessions.total}${m.sessions.minutes ? ` · ${m.sessions.minutes} د` : ''}`}>
        <View style={{ ...row, flexWrap: 'wrap', gap: 6 }}>{m.sessions.groups.flatMap(g => g.type === 'break' ? [{ ...g.item, b: true }] : g.items).map((s, i) => (
          <View key={i} style={{ minWidth: 38, height: 38, borderRadius: 19, borderWidth: 1.2, alignItems: 'center', justifyContent: 'center', borderColor: s.b ? C.periods.sobh : s.d === 1 ? C.moon : C.ruleStrong, backgroundColor: s.d === 1 ? C.moon : 'transparent' }}>
            <Text style={{ color: s.d === 1 ? C.moonInk : s.b ? C.periods.sobh : C.ink, fontFamily: FONT.bold, fontSize: 12 }}>{s.m}</Text></View>))}</View></Sec>}
      {!!m.log.rows.length && <Sec t={`سجل الوقت${m.log.total ? ` · ${m.log.total}` : ''}`}>{m.log.rows.map((r, i) => (
        <View key={i} style={{ ...row, gap: 8, paddingVertical: 2 }}>
          <Text style={{ color: C.moon, fontFamily: FONT.semi, fontSize: 12, writingDirection: 'ltr' }}>{r.from || '--:--'} - {r.to || '--:--'}</Text>
          <Text style={{ color: C.ink, fontFamily: FONT.body, fontSize: 12, flexShrink: 1 }}>{r.label}</Text>
        </View>))}</Sec>}
      {!!m.notes.length && <Sec t="الملاحظات">{m.notes.slice(0, 12).map((p, i) => <Text key={i} style={{ color: C.ink, fontFamily: FONT.body, fontSize: 13, textAlign: 'right', marginBottom: 3 }}>{p}</Text>)}</Sec>}
      <Foot />
    </View>
  );
}

// target: { kind: 'week' } or { kind: 'day', index }
export default function ShareSheet({ nb, target, onClose }) {
  const ref = useRef(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const { store } = nb;
  const cur = store.cur;
  const common = { items: itemsOf(store, cur), week: weekOf(store, cur), weekKey: cur, userName: store.user ? store.user.name : '' };
  const m = target.kind === 'week' ? buildShareModel({ ...common, prevWeek: weekOf(store, prevKey(cur)) }) : buildDayModel({ ...common, index: target.index });
  async function send() {
    setBusy(true); setMsg('');
    try {
      if (Platform.OS === 'web') { setMsg('المشاركة كصورة متاحة في التطبيق فقط.'); return; }
      const uri = await captureRef(ref, { format: 'png', result: 'tmpfile', quality: 1, width: 1080 });
      const name = target.kind === 'week' ? shareFileName(cur) : `my-week-${cur}-d${target.index}.png`;
      const dest = FileSystem.cacheDirectory + name;
      await FileSystem.copyAsync({ from: uri, to: dest });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(dest, { mimeType: 'image/png', dialogTitle: 'مشاركة' });
      else setMsg('تعذّرت المشاركة على هذا الجهاز.');
    } catch (_) { setMsg(MESSAGES.SHARE_FAILED); } finally { setBusy(false); }
  }
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(11,14,24,0.85)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: C.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '94%', borderWidth: 1, borderBottomWidth: 0, borderColor: C.rule }}>
          <View style={{ ...row, justifyContent: 'space-between', padding: 14 }}>
            <Text style={{ color: C.ink, fontFamily: FONT.hand, fontSize: 22 }}>{target.kind === 'week' ? 'مشاركة الأسبوع' : 'مشاركة اليوم'}</Text>
            <Pressable onPress={onClose} accessibilityLabel="إغلاق" style={{ width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: C.rule, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" bold size={20} color={C.ink} /></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ alignItems: 'center', paddingBottom: 12 }}>
            <View ref={ref} collapsable={false}>{target.kind === 'week' ? <WeekCard m={m} /> : <DayCard m={m} />}</View>
          </ScrollView>
          {!!msg && <Text style={{ color: C.danger, fontFamily: FONT.body, textAlign: 'center', paddingBottom: 6 }}>{msg}</Text>}
          <View style={{ padding: 14 }}>
            <Pressable disabled={busy} onPress={send} style={{ ...row, justifyContent: 'center', gap: 8, height: 48, borderRadius: 12, backgroundColor: C.moon, opacity: busy ? 0.6 : 1 }}>
              <Icon name="share-network" bold size={18} color={C.moonInk} /><Text style={{ color: C.moonInk, fontFamily: FONT.bold, fontSize: 16 }}>مشاركة</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
