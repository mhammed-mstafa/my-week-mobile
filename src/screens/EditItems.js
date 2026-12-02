import { useEffect, useState } from 'react';
import { Animated, Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useNotebook } from '../controller.js';
import { DAYS, DAYS_SHORT, LIMITS, PERIODS } from '../core/config.js';
import { weekRangeText } from '../core/dates.js';
import { editableItems } from '../core/store.js';
import { C, FONT, T, hand } from '../core/theme.js';
import { allDaysOn, dayOn, moveInPlace, newItem, periodOf, toggleAllDays, toggleDay } from '../core/week.js';
import Icon from '../ui/Icon.js';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { Platform, Switch } from 'react-native';
import { isSoundOn, loadSound, setSoundOn } from '../sound.js';
import { keyOf } from '../core/dates.js';
import { useSwipeDown } from '../ui/swipeDown.js';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import TimeButton from '../ui/TimeButton.js';
import { DEFAULT_SETTINGS, applySettings, loadSettings, saveSettings } from '../notifications.js';

const KEYS = Object.keys(PERIODS);

const Btn = ({ children, onPress, disabled, danger, primary, style }) => (
  <Pressable onPress={onPress} disabled={disabled}
    style={({ pressed }) => [{ height: 44, paddingHorizontal: 18, borderRadius: 10, borderWidth: 1, borderColor: primary ? C.moon : danger ? C.danger : C.ruleStrong, backgroundColor: primary ? C.moon : 'transparent',
      flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'center', gap: 8, opacity: disabled ? 0.6 : pressed ? 0.8 : 1 }, style]}>
    {children}
  </Pressable>
);
const H4 = ({ children }) => <Text style={{ marginTop: 8, color: C.ink2, fontFamily: FONT.semi, fontSize: 13 }}>{children}</Text>;

// The edit sheet (web: "تعديل الدفتر"): account, and the rows of the week on screen.
export default function EditItems({ visible, onClose, onSettings }) {
  const nb = useNotebook();
  const swipe = useSwipeDown(onClose);
  const { store, sync } = nb;
  const [pick, setPick] = useState(null);     // item id whose period list is open
  const [sound, setSound] = useState(isSoundOn());
  useEffect(() => { loadSound().then(setSound); }, []);
  const [busy, setBusy] = useState(false);
  const say = msg => setAsk({ msg, ok: 'تم' });
  async function exportFile() {
    setBusy(true);
    try {
      const data = await nb.exportData();
      const name = `my-week-${keyOf(new Date())}.json`;
      const json = JSON.stringify(data, null, 2);
      if (Platform.OS === 'web') { say('التصدير للملفات متاح في التطبيق فقط.'); return; }
      const uri = FileSystem.cacheDirectory + name;
      await FileSystem.writeAsStringAsync(uri, json);
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'نسخة احتياطية', UTI: 'public.json' });
      else say('تعذّرت المشاركة على هذا الجهاز.');
    } catch (err) { say(err.message); } finally { setBusy(false); }
  }
  async function importFile() {
    try {
      const res = await DocumentPicker.getDocumentAsync({ type: ['application/json', 'text/plain', '*/*'], copyToCacheDirectory: true });
      if (res.canceled || !res.assets || !res.assets[0]) return;
      let parsed; try { parsed = JSON.parse(await FileSystem.readAsStringAsync(res.assets[0].uri)); } catch (_) { return say('الملف غير صالح.'); }
      setAsk({ msg: 'سيُستبدل دفترك الحالي بالنسخة المستوردة. متابعة؟', ok: 'استبدال الدفتر', danger: true, run: async () => {
        setBusy(true);
        try { await nb.importData(parsed); say('تم استيراد الدفتر.'); } catch (err) { say(err.message); } finally { setBusy(false); }
      } });
    } catch (err) { say(err.message); }
  }
  const eraseAll = () => setAsk({ msg: 'سيتم مسح كل البيانات نهائيًا. هل أنت متأكد؟', ok: 'مسح نهائيًا', danger: true, run: async () => {
    setBusy(true);
    try { await nb.eraseAll(); say('تم مسح كل البيانات.'); } catch (err) { say(err.message); } finally { setBusy(false); }
  } });
  // Per-item reminders live in each row; they share the notification settings (same storage as before).
  const [notif, setNotif] = useState(DEFAULT_SETTINGS);
  const remOf = id => ({ on: false, hour: 9, minute: 0, ...((notif.items || {})[id] || {}) });
  const setRem = async (id, patch) => {
    const next = { ...notif, items: { ...(notif.items || {}), [id]: { ...remOf(id), ...patch } } };
    setNotif(next);
    try { await saveSettings(next); await applySettings(next, store); } catch (_) { say('تعذّر ضبط التذكير. تأكد إنك سمحت بالإشعارات للتطبيق.'); }
  };
  useEffect(() => { if (visible) loadSettings().then(setNotif).catch(() => {}); }, [visible]);
  const [ask, setAsk] = useState(null);       // { msg, ok, danger, run }
  const [weekKey, setWeekKey] = useState(store.cur);
  useEffect(() => { nb.setEditing(visible); if (visible) setWeekKey(store.cur); }, [visible]);
  if (!visible) return null;
  const items = editableItems(store, weekKey);
  const changed = () => { sync.markItemsDirty(weekKey); nb.bump(); };
  const full = items.length >= LIMITS.MAX_ITEMS;
  const user = store.user;

  async function applyForward() {
    try { await sync.applyForward(); setAsk({ msg: 'تم تطبيق بنود هذا الأسبوع على الأسابيع القادمة.', ok: 'تم' }); }
    catch (err) { setAsk({ msg: err.message, ok: 'تم' }); }
  }

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={{ flex: 1, backgroundColor: 'rgba(11,14,24,0.7)', justifyContent: 'flex-end' }}>
        <GestureDetector gesture={swipe.pan}><Animated.View style={{ backgroundColor: C.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '92%', borderWidth: 1, borderBottomWidth: 0, borderColor: C.rule, transform: [{ translateY: swipe.dy }] }}>
          <GestureDetector gesture={swipe.headerPan}><View>
          <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 4, backgroundColor: C.ruleStrong, marginTop: 8 }} />
          <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingTop: 4, paddingBottom: 8, borderBottomWidth: 1, borderBottomColor: C.rule }}>
            <Text style={{ color: C.ink, ...hand(22) }}>تعديل الدفتر</Text>
            <Pressable onPress={onClose} accessibilityLabel="إغلاق" style={{ width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: C.rule, alignItems: 'center', justifyContent: 'center' }}>
              <Icon name="x" bold size={20} color={C.ink} />
            </Pressable>
          </View>
          </View></GestureDetector>
          <ScrollView {...swipe.scrollProps} contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: 24, gap: 10 }} keyboardShouldPersistTaps="handled">
            <H4>الحساب</H4>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', gap: 10, paddingVertical: 8 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: C.ink, fontFamily: FONT.bold, fontSize: 16 }}>{user ? user.name : ''}</Text>
                <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 13, textAlign: 'right', writingDirection: 'ltr' }}>{user ? user.email : ''}</Text>
              </View>
              <Btn onPress={() => { onClose(); nb.signOut(); }}><Text style={{ color: C.ink, fontFamily: FONT.semi }}>خروج</Text><View style={{ transform: [{ rotate: '180deg' }] }}><Icon name="sign-out" size={20} color={C.ink} /></View></Btn>
            </View>
            <H4>الصوت</H4>
            <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 4 }}>
              <Text style={{ color: C.ink, fontFamily: FONT.body, fontSize: 15 }}>المؤثرات الصوتية</Text>
              <Switch value={sound} onValueChange={v => { setSound(v); setSoundOn(v); }} trackColor={{ false: C.ruleStrong, true: C.moon }} thumbColor={sound ? C.moonInk : C.ink2} />
            </View>
            <H4>البنود (تظهر كصفوف في الشبكة)</H4>
            <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 13, lineHeight: 21 }}>التعديلات هنا تخص أسبوع {weekRangeText(weekKey)} فقط، ولا تغيّر الأسابيع السابقة.</Text>
            <View>
              {items.map((it, i) => !it ? null : (
                <View key={it.id} style={{ paddingVertical: 12, gap: 8, borderBottomWidth: 1, borderBottomColor: C.rule }}>
                  <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
                    <TextInput value={it.name} maxLength={LIMITS.MAX_NAME} onChangeText={v => { it.name = v; changed(); }} placeholderTextColor={C.ink2}
                      style={{ flex: 1, height: 44, borderRadius: 10, borderWidth: 1, borderColor: C.rule, backgroundColor: C.wash, paddingHorizontal: 10, color: C.ink, fontFamily: FONT.body, fontSize: 16, textAlign: 'right' }} />
                    <Pressable onPress={() => setPick(pick === it.id ? null : it.id)} style={{ width: 104, height: 44, borderRadius: 10, borderWidth: 1, borderColor: C.rule, backgroundColor: C.wash, paddingHorizontal: 10, flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
                      <Text style={{ color: C.ink, fontFamily: FONT.body, fontSize: 16 }}>{PERIODS[periodOf(it.period)]}</Text>
                      <Icon name="caret-down" bold size={12} color={C.ink} />
                    </Pressable>
                  </View>
                  {pick === it.id && (
                    <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', gap: 6 }}>
                      {KEYS.map(k => (
                        <Pressable key={k} onPress={() => { it.period = k; setPick(null); changed(); }}
                          style={{ paddingHorizontal: 14, height: 36, justifyContent: 'center', borderRadius: 999, borderWidth: 1, borderColor: C.periods[k], backgroundColor: periodOf(it.period) === k ? C.periods[k] : 'transparent' }}>
                          <Text style={{ color: periodOf(it.period) === k ? C.moonInk : C.periods[k], fontFamily: FONT.semi, fontSize: 14 }}>{PERIODS[k]}</Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                  <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                    <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 13 }}>أيام المتابعة</Text>
                    <Pressable onPress={() => { it.days = toggleAllDays(it); changed(); }} style={{ height: 32, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, borderColor: C.rule, backgroundColor: C.wash, flexDirection: 'row-reverse', alignItems: 'center', gap: 6 }}>
                      <Icon name={allDaysOn(it) ? 'x' : 'check'} bold size={14} color={C.moon} />
                      <Text style={{ color: C.ink, fontFamily: FONT.semi, fontSize: 13 }}>{allDaysOn(it) ? 'إلغاء الكل' : 'تحديد الكل'}</Text>
                    </Pressable>
                  </View>
                  <View style={{ flexDirection: 'row-reverse', gap: 6 }}>
                    {DAYS_SHORT.map((d, day) => {
                      const on = dayOn(it, day);
                      return (
                        <Pressable key={day} accessibilityLabel={DAYS[day]} onPress={() => { it.days = toggleDay(it, day); changed(); }}
                          style={{ flex: 1, height: 44, borderRadius: 10, borderWidth: 1, borderColor: on ? C.moon : C.rule, backgroundColor: on ? T.moonTint : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                          <Text style={{ color: on ? C.moon : C.ink2, fontFamily: FONT.semi, fontSize: 15 }}>{d}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                  <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10, minHeight: 44 }}>
                    <Icon name="bell" bold size={20} color={remOf(it.id).on ? C.moon : C.ink2} />
                    <Switch accessibilityLabel={`تذكير ${it.name}`} value={remOf(it.id).on} onValueChange={v => setRem(it.id, { on: v })} trackColor={{ false: C.ruleStrong, true: C.moon }} thumbColor={remOf(it.id).on ? C.moonInk : C.ink2} />
                    {remOf(it.id).on && <TimeButton label={`وقت تذكير ${it.name}`} value={`${String(remOf(it.id).hour).padStart(2, '0')}:${String(remOf(it.id).minute).padStart(2, '0')}`} style={{ width: 110 }} textStyle={{ color: C.moon, fontFamily: FONT.bold, fontSize: 18 }}
                      onChange={v => { const [h, m] = v.split(':').map(Number); setRem(it.id, { hour: h, minute: m }); }} />}
                  </View>
                  <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Pressable onPress={() => { it.track = !it.track; changed(); }} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 8, minHeight: 44, flex: 1 }}>
                      <View style={{ width: 20, height: 20, borderRadius: 4, backgroundColor: it.track ? C.moon : 'transparent', borderWidth: it.track ? 0 : 1.5, borderColor: C.ruleStrong, alignItems: 'center', justifyContent: 'center' }}>
                        {it.track && <Icon name="check" bold size={14} color={C.moonInk} />}
                      </View>
                      <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 13 }}>تتبّع البداية والنهاية</Text>
                    </Pressable>
                    <View style={{ flexDirection: 'row-reverse', gap: 4 }}>
                      {[['arrow-up', i === 0, () => { if (moveInPlace(items, i, -1)) changed(); }, 'أعلى'],
                        ['arrow-down', i === items.length - 1, () => { if (moveInPlace(items, i, 1)) changed(); }, 'أسفل'],
                        ['trash', false, () => setAsk({ msg: 'حذف هذا البند من هذا الأسبوع؟ (بياناته السابقة تبقى محفوظة)', ok: 'حذف البند', danger: true, run: () => { const j = items.findIndex(x => x.id === it.id); if (j >= 0) { items.splice(j, 1); changed(); } } }), 'حذف']].map(([ic, dis, fn, label]) => (
                        <Pressable key={ic} disabled={dis} onPress={fn} accessibilityLabel={label} style={{ width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: C.rule, alignItems: 'center', justifyContent: 'center', opacity: dis ? 0.35 : 1 }}>
                          <Icon name={ic} bold size={20} color={ic === 'trash' ? C.danger : C.ink} />
                        </Pressable>
                      ))}
                    </View>
                  </View>
                </View>
              ))}
            </View>
            <Btn disabled={full} onPress={() => { items.push(newItem()); changed(); }}><Icon name="plus" bold size={18} color={C.ink} /><Text style={{ color: C.ink, fontFamily: FONT.semi }}>إضافة بند</Text></Btn>
            <Btn onPress={() => setAsk({ msg: 'ستصبح بنود هذا الأسبوع وأيام تتبّعها هي بنود كل الأسابيع القادمة. بياناتها لا تُمسح. متابعة؟', ok: 'تطبيق', run: applyForward })}><Text style={{ color: C.ink, fontFamily: FONT.semi }}>طبّق على الأسابيع القادمة</Text></Btn>
            <H4>الإشعارات والبيانات</H4>
            <Btn onPress={onSettings}><Icon name="bell" size={20} color={C.moon} /><Text style={{ color: C.ink, fontFamily: FONT.semi }}>التذكيرات والإشعارات</Text></Btn>
            <View style={{ flexDirection: 'row-reverse', gap: 8 }}>
              <Btn style={{ flex: 1, paddingHorizontal: 8 }} disabled={busy} onPress={exportFile}><Icon name="download-simple" size={18} color={C.ink} /><Text style={{ color: C.ink, fontFamily: FONT.semi, fontSize: 14 }}>نسخة احتياطية</Text></Btn>
              <Btn style={{ flex: 1, paddingHorizontal: 8 }} disabled={busy} onPress={importFile}><Icon name="upload-simple" size={18} color={C.ink} /><Text style={{ color: C.ink, fontFamily: FONT.semi, fontSize: 14 }}>استيراد نسخة</Text></Btn>
            </View>
            <View style={{ height: 1, backgroundColor: C.rule, marginVertical: 6 }} />
            <Btn danger disabled={busy} onPress={eraseAll}><Icon name="trash" size={18} color={C.danger} /><Text style={{ color: C.danger, fontFamily: FONT.semi }}>مسح كل البيانات</Text></Btn>
            {full && <Text style={{ textAlign: 'center', color: C.ink2, fontFamily: FONT.body, fontSize: 13 }}>وصلت للحد الأقصى ({LIMITS.MAX_ITEMS} بند). احذف بندًا لإضافة غيره.</Text>}
          </ScrollView>
          {ask && (
            <View style={{ position: 'absolute', top: 0, bottom: 0, start: 0, end: 0, backgroundColor: 'rgba(11,14,24,0.7)', justifyContent: 'flex-end' }}>
              <View style={{ backgroundColor: C.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderWidth: 1, borderColor: C.rule }}>
                <Text style={{ padding: 24, paddingBottom: 16, color: C.ink, fontFamily: FONT.body, fontSize: 16, lineHeight: 27 }}>{ask.msg}</Text>
                <View style={{ flexDirection: 'row-reverse', gap: 8, padding: 16, paddingTop: 0 }}>
                  <Btn primary danger={ask.danger} style={{ flex: 1, backgroundColor: ask.danger ? C.danger : C.moon, borderColor: ask.danger ? C.danger : C.moon }} onPress={() => { const r = ask.run; setAsk(null); r && r(); }}><Text style={{ color: C.moonInk, fontFamily: FONT.bold }}>{ask.ok}</Text></Btn>
                  {ask.run && <Btn style={{ flex: 1 }} onPress={() => setAsk(null)}><Text style={{ color: C.ink, fontFamily: FONT.semi }}>رجوع</Text></Btn>}
                </View>
              </View>
            </View>
          )}
        </Animated.View></GestureDetector>
      </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
