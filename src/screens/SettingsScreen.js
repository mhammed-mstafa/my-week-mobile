import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Switch, Text, View } from 'react-native';
import { useNotebook } from '../controller.js';
import { itemsOf } from '../core/store.js';
import { C, FONT } from '../core/theme.js';
import { DEFAULT_SETTINGS, applySettings, loadSettings, saveSettings } from '../notifications.js';

const pad = n => String(n).padStart(2, '0');

function TimeRow({ value, onChange }) {
  const set = (dh, dm) => onChange({ ...value, hour: (value.hour + dh + 24) % 24, minute: (value.minute + dm + 60) % 60 });
  const b = (t, f) => <Pressable onPress={f} hitSlop={6} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.wash, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.ink, fontFamily: FONT.bold, fontSize: 18 }}>{t}</Text></Pressable>;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 8 }}>
      {b('−', () => set(0, -15))}
      <Text style={{ color: C.moon, fontFamily: FONT.bold, fontSize: 22, marginHorizontal: 10, minWidth: 64, textAlign: 'center' }}>{pad(value.hour)}:{pad(value.minute)}</Text>
      {b('+', () => set(0, 15))}
      <View style={{ width: 16 }} />
      {b('س−', () => set(-1, 0))}
      <View style={{ width: 6 }} />
      {b('س+', () => set(1, 0))}
    </View>
  );
}

export default function SettingsScreen({ onBack }) {
  const nb = useNotebook();
  const [s, setS] = useState(DEFAULT_SETTINGS);
  const [ready, setReady] = useState(false);
  const [note, setNote] = useState('');
  useEffect(() => { loadSettings().then(v => { setS(v); setReady(true); }); }, []);
  const update = async next => {
    setS(next);
    await saveSettings(next);
    try { await applySettings(next, nb.store); setNote(next.daily.on || Object.values(next.items).some(x => x.on) ? 'التذكيرات متظبطة على الموبايل وبتشتغل من غير نت.' : ''); }
    catch (_) { setNote('تعذّر ضبط الإشعارات. تأكد إنك سمحت بالإشعارات للتطبيق.'); }
  };
  const items = itemsOf(nb.store);
  const card = { backgroundColor: C.paper, borderRadius: 16, borderWidth: 1, borderColor: C.rule, padding: 14, marginBottom: 12 };
  return (
    <View style={{ flex: 1, paddingTop: 34 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', padding: 14 }}>
        <Pressable onPress={onBack} hitSlop={10} style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: C.wash, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: C.ink, fontSize: 24, fontFamily: FONT.bold }}>›</Text></Pressable>
        <Text style={{ color: C.ink, fontFamily: FONT.hand, fontSize: 24, marginStart: 12 }}>الإشعارات</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 14, paddingTop: 0 }}>
        <View style={card}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: C.ink, fontFamily: FONT.bold, fontSize: 16 }}>تذكير يومي</Text>
              <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 12 }}>رسالة كل يوم تقولك فاضل كام بند</Text>
            </View>
            <Switch disabled={!ready} value={s.daily.on} onValueChange={v => update({ ...s, daily: { ...s.daily, on: v } })} trackColor={{ true: C.moon, false: C.ruleStrong }} thumbColor={C.ink} />
          </View>
          {s.daily.on && <TimeRow value={s.daily} onChange={d => update({ ...s, daily: { ...s.daily, ...d } })} />}
        </View>
        <Text style={{ color: C.ink2, fontFamily: FONT.bold, marginBottom: 8, textAlign: 'right' }}>تذكير لبند معين</Text>
        {items.map(it => {
          const cur = s.items[it.id] || { on: false, hour: 9, minute: 0 };
          const set = v => update({ ...s, items: { ...s.items, [it.id]: { ...cur, ...v } } });
          return (
            <View key={it.id} style={card}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Text style={{ flex: 1, color: C.ink, fontFamily: FONT.bold, fontSize: 15 }}>{it.name}</Text>
                <Switch disabled={!ready} value={cur.on} onValueChange={v => set({ on: v })} trackColor={{ true: C.moon, false: C.ruleStrong }} thumbColor={C.ink} />
              </View>
              {cur.on && <TimeRow value={cur} onChange={t => set(t)} />}
            </View>
          );
        })}
        {!!note && <Text style={{ color: C.moon, fontFamily: FONT.body, fontSize: 12, textAlign: 'right' }}>{note}</Text>}
        <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 12, marginTop: 10, textAlign: 'right' }}>الإشعارات بتتجدول على الموبايل نفسه، فبتشتغل أوفلاين وحتى لو التطبيق مقفول.</Text>
      </ScrollView>
    </View>
  );
}
