import { Modal, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { useEffect } from 'react';
import { useNotebook } from '../controller.js';
import { LIMITS, PERIODS } from '../core/config.js';
import { editableItems } from '../core/store.js';
import { C, FONT } from '../core/theme.js';
import { newItem } from '../core/week.js';

const KEYS = Object.keys(PERIODS);

// Edit the rows of the week on screen (add, rename, move to another part of the day, tracking, delete).
export default function EditItems({ visible, onClose }) {
  const nb = useNotebook();
  const { store, sync } = nb;
  useEffect(() => { nb.setEditing(visible); }, [visible]);
  if (!visible) return null;
  const items = editableItems(store);
  const changed = () => { sync.markItemsDirty(store.cur); nb.bump(); };
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end', direction: 'rtl' }}>
        <View style={{ backgroundColor: C.bg, borderTopLeftRadius: 22, borderTopRightRadius: 22, maxHeight: '88%', borderWidth: 1, borderColor: C.rule }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16 }}>
            <Text style={{ flex: 1, color: C.ink, fontFamily: FONT.hand, fontSize: 22 }}>تعديل البنود</Text>
            <Pressable onPress={onClose} style={{ backgroundColor: C.moon, borderRadius: 10, paddingHorizontal: 16, paddingVertical: 7 }}><Text style={{ color: C.moonInk, fontFamily: FONT.bold }}>تم</Text></Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 0 }} keyboardShouldPersistTaps="handled">
            {items.map((it, i) => (
              <View key={it.id} style={{ backgroundColor: C.paper, borderRadius: 14, padding: 10, marginBottom: 10, borderWidth: 1, borderColor: C.rule }}>
                <TextInput value={it.name} maxLength={LIMITS.MAX_NAME} onChangeText={v => { it.name = v; changed(); }}
                  style={{ color: C.ink, fontFamily: FONT.bold, fontSize: 16, textAlign: 'right', borderBottomWidth: 1, borderBottomColor: C.rule, paddingVertical: 4 }} />
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginTop: 8 }}>
                  {KEYS.map(k => (
                    <Pressable key={k} onPress={() => { it.period = k; changed(); }}
                      style={{ marginEnd: 6, marginBottom: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 14, borderWidth: 1, borderColor: C.periods[k], backgroundColor: it.period === k ? C.periods[k] : 'transparent' }}>
                      <Text style={{ color: it.period === k ? C.moonInk : C.periods[k], fontFamily: FONT.body, fontSize: 12 }}>{PERIODS[k]}</Text>
                    </Pressable>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <Text style={{ flex: 1, color: C.ink2, fontFamily: FONT.body, fontSize: 13 }}>بداية ونهاية الأسبوع (متابعة)</Text>
                  <Switch value={!!it.track} onValueChange={v => { it.track = v; changed(); }} trackColor={{ true: C.moon, false: C.ruleStrong }} thumbColor={C.ink} />
                </View>
                <View style={{ flexDirection: 'row', marginTop: 6 }}>
                  <Pressable disabled={i === 0} onPress={() => { items.splice(i - 1, 2, items[i], items[i - 1]); changed(); }} style={mini}><Text style={miniT}>↑</Text></Pressable>
                  <Pressable disabled={i === items.length - 1} onPress={() => { items.splice(i, 2, items[i + 1], items[i]); changed(); }} style={mini}><Text style={miniT}>↓</Text></Pressable>
                  <View style={{ flex: 1 }} />
                  <Pressable onPress={() => { items.splice(i, 1); changed(); }} style={mini}><Text style={[miniT, { color: C.danger }]}>حذف</Text></Pressable>
                </View>
              </View>
            ))}
            <Pressable disabled={items.length >= LIMITS.MAX_ITEMS} onPress={() => { items.push(newItem()); changed(); }}
              style={{ borderWidth: 1, borderStyle: 'dashed', borderColor: C.moon, borderRadius: 14, padding: 12, alignItems: 'center', marginBottom: 20 }}>
              <Text style={{ color: C.moon, fontFamily: FONT.bold }}>+ بند جديد</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
const mini = { paddingHorizontal: 12, paddingVertical: 4, marginEnd: 6, borderRadius: 8, backgroundColor: C.wash };
const miniT = { color: C.ink, fontFamily: FONT.body, fontSize: 13 };
