// Share the week or one day as a picture: a card drawn with the app's own views, captured to a PNG, handed to the system share sheet.
import { useRef, useState } from 'react';
import { Animated, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { captureRef } from 'react-native-view-shot';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { MESSAGES } from '../core/config.js';
import { C, FONT, T, hand } from '../core/theme.js';
import { buildShareModel, shareAlt, shareFileName } from '../core/share.js';
import { buildDayModel, logTotalText } from '../core/shareDay.js';
import { itemsOf, weekOf } from '../core/store.js';
import { prevKey } from '../core/dates.js';
import Icon from '../ui/Icon.js';
import { WeekCard, DayCard } from '../ui/ShareCards.js';
import { chooseSize } from '../core/share.js';
import { chooseDaySize, DEFAULT_SECTIONS } from '../core/shareDay.js';
import { Dimensions } from 'react-native';
import { useSwipeDown } from '../ui/swipeDown.js';
import { GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';

const row = { flexDirection: 'row-reverse', alignItems: 'center' };

// target: { kind: 'week' } or { kind: 'day', index }
export default function ShareSheet({ nb, target, onClose }) {
  const ref = useRef(null);
  const swipe = useSwipeDown(onClose);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const { store } = nb;
  const cur = store.cur;
  const common = { items: itemsOf(store, cur), week: weekOf(store, cur), weekKey: cur, userName: store.user ? store.user.name : '' };
  const m = target.kind === 'week' ? buildShareModel({ ...common, prevWeek: weekOf(store, prevKey(cur)) }) : buildDayModel({ ...common, index: target.index });
  const sizeKey = target.kind === 'week' ? chooseSize(m, true) : chooseDaySize(m, DEFAULT_SECTIONS, str => String(str).length * 16);
  const H = sizeKey === 'story' ? 1920 : 1350;
  const scale = Math.min(1, (Dimensions.get('window').width - 32) / 1080);
  async function send() {
    setBusy(true); setMsg('');
    try {
      if (Platform.OS === 'web') { setMsg('المشاركة كصورة متاحة في التطبيق فقط.'); return; }
      const uri = await captureRef(ref, { format: 'png', result: 'tmpfile', quality: 1, width: 1080, height: H });
      const name = target.kind === 'week' ? shareFileName(cur) : `my-week-${cur}-d${target.index}.png`;
      const dest = FileSystem.cacheDirectory + name;
      await FileSystem.copyAsync({ from: uri, to: dest });
      if (await Sharing.isAvailableAsync()) await Sharing.shareAsync(dest, { mimeType: 'image/png', dialogTitle: 'مشاركة' });
      else setMsg('تعذّرت المشاركة على هذا الجهاز.');
    } catch (_) { setMsg(MESSAGES.SHARE_FAILED); } finally { setBusy(false); }
  }
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <GestureHandlerRootView style={{ flex: 1 }}>
      <View style={{ flex: 1, backgroundColor: 'rgba(11,14,24,0.85)', justifyContent: 'flex-end' }}>
        <GestureDetector gesture={swipe.pan}><Animated.View style={{ backgroundColor: C.paper, borderTopLeftRadius: 20, borderTopRightRadius: 20, maxHeight: '94%', borderWidth: 1, borderBottomWidth: 0, borderColor: C.rule, transform: [{ translateY: swipe.dy }] }}>
          <GestureDetector gesture={swipe.headerPan}><View>
            <View style={{ alignSelf: 'center', width: 40, height: 4, borderRadius: 4, backgroundColor: C.ruleStrong, marginTop: 8 }} />
            <View style={{ ...row, justifyContent: 'space-between', padding: 14 }}>
              <Text style={{ color: C.ink, ...hand(22) }}>{target.kind === 'week' ? 'مشاركة الأسبوع' : 'مشاركة اليوم'}</Text>
              <Pressable onPress={onClose} accessibilityLabel="إغلاق" style={{ width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: C.rule, alignItems: 'center', justifyContent: 'center' }}><Icon name="x" bold size={20} color={C.ink} /></Pressable>
            </View>
          </View></GestureDetector>
          <ScrollView {...swipe.scrollProps} contentContainerStyle={{ alignItems: 'center', paddingBottom: 12 }}>
            <View style={{ width: 1080 * scale, height: H * scale }}>
              <View style={{ width: 1080, height: H, transform: [{ scale }], transformOrigin: 'top left' }}>
                <View ref={ref} collapsable={false} style={{ width: 1080, height: H }}>{target.kind === 'week' ? <WeekCard model={m} sizeKey={sizeKey} /> : <DayCard model={m} sizeKey={sizeKey} />}</View>
              </View>
            </View>
          </ScrollView>
          {!!msg && <Text style={{ color: C.danger, fontFamily: FONT.body, textAlign: 'center', paddingBottom: 6 }}>{msg}</Text>}
          <View style={{ padding: 14 }}>
            <Pressable disabled={busy} onPress={send} style={{ ...row, justifyContent: 'center', gap: 8, height: 48, borderRadius: 12, backgroundColor: C.moon, opacity: busy ? 0.6 : 1 }}>
              <Icon name="share-network" bold size={18} color={C.moonInk} /><Text style={{ color: C.moonInk, fontFamily: FONT.bold, fontSize: 16 }}>مشاركة</Text>
            </Pressable>
          </View>
        </Animated.View></GestureDetector>
      </View>
      </GestureHandlerRootView>
    </Modal>
  );
}
