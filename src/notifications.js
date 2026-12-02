// Local notifications: scheduled on the device, so they fire with no connection and with the app closed.
// Settings live on the device. Content is rebuilt each time the notebook changes or the app opens.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { checksOf, dayOn } from './core/week.js';
import { dayIndex } from './core/dates.js';
import { CHECK_DONE } from './core/config.js';
import { itemsOf, weekOf } from './core/store.js';
import { weekKeyOf } from './core/dates.js';
import { elapsedDays, summarize } from './core/week.js';

const KEY = 'mw:notify:v1';
const CHANNEL = 'reminders2';
export const DEFAULT_SETTINGS = { daily: { on: false, hour: 21, minute: 0 }, weekly: { on: false, hour: 20, minute: 0 }, items: {} }; // items: id -> { on, hour, minute }

export async function loadSettings() {
  try { return { ...DEFAULT_SETTINGS, ...(JSON.parse(await AsyncStorage.getItem(KEY)) || {}) }; } catch (_) { return DEFAULT_SETTINGS; }
}
export async function saveSettings(s) { await AsyncStorage.setItem(KEY, JSON.stringify(s)); }

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowAlert: true, shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function ensurePermission() {
  if (Platform.OS === 'android') {
    // Android never updates an existing channel's sound/importance, so the loud one gets a new id and the old one goes away.
    await Notifications.deleteNotificationChannelAsync('reminders').catch(() => {});
    await Notifications.setNotificationChannelAsync(CHANNEL, { name: 'تذكيرات', importance: Notifications.AndroidImportance.HIGH, sound: 'default', enableVibrate: true, vibrationPattern: [0, 250, 150, 250], lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC });
  }
  const cur = await Notifications.getPermissionsAsync();
  if (cur.granted) return true;
  const asked = await Notifications.requestPermissionsAsync();
  return !!asked.granted;
}

// How many boxes are still open today, for the evening message.
export function remainingToday(store, now = new Date()) {
  const items = itemsOf(store, weekKeyOf(now));
  const week = weekOf(store, weekKeyOf(now));
  const d = dayIndex(now);
  const tracked = items.filter(i => dayOn(i, d));
  const open = tracked.filter(i => checksOf(week, i.id)[d] !== CHECK_DONE);
  return { total: tracked.length, open: open.length };
}

const daily = (hour, minute) => ({ type: Notifications.SchedulableTriggerInputTypes.DAILY, hour, minute, channelId: CHANNEL });

// Replaces every scheduled reminder with the ones the settings ask for.
export async function applySettings(settings, store) {
  await Notifications.cancelAllScheduledNotificationsAsync();
  const weeklyOn = !!(settings.weekly && settings.weekly.on);
  if (!settings.daily.on && !weeklyOn && !Object.values(settings.items).some(x => x.on)) return;
  if (!(await ensurePermission())) return;
  if (settings.daily.on) {
    const { total, open } = store ? remainingToday(store) : { total: 0, open: 0 };
    const body = total && open ? `فاضل ${open} من ${total} بنود النهاردة. افتح أسبوعك.` : 'وقت تراجع أسبوعك وتسجل اللي خلصته.';
    await Notifications.scheduleNotificationAsync({
      content: { sound: 'default', title: 'أسبوعي', body },
      trigger: daily(settings.daily.hour, settings.daily.minute),
    });
  }
  if (weeklyOn) {
    // Friday evening (the week ends on Friday): how the week is going, from the device's own copy of the notebook.
    let body = 'وقت تراجع أسبوعك قبل ما يخلص.';
    try {
      const k = weekKeyOf(new Date()), it = itemsOf(store, k), wk = weekOf(store, k);
      const sm = summarize(it, wk, elapsedDays(k));
      if (sm.total) body = `أنجزت ${sm.done} من ${sm.total} خانة هذا الأسبوع (${sm.percent}%). راجع أسبوعك قبل ما يخلص.`;
    } catch (_) { /* generic text */ }
    await Notifications.scheduleNotificationAsync({
      content: { sound: 'default', title: 'ملخص أسبوعك', body },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: 6, hour: settings.weekly.hour, minute: settings.weekly.minute, channelId: CHANNEL },
    });
  }
  const items = store ? itemsOf(store) : [];
  for (const [id, s] of Object.entries(settings.items)) {
    if (!s.on) continue;
    const item = items.find(i => i.id === id);
    if (!item) continue;
    await Notifications.scheduleNotificationAsync({
      content: { sound: 'default', title: 'تذكير', body: item.name },
      trigger: daily(s.hour, s.minute),
    });
  }
}

// One-off test notification, arrives a few seconds after the button is pressed.
export async function sendTestNotification() {
  if (!(await ensurePermission())) throw new Error('no-permission');
  await Notifications.scheduleNotificationAsync({
    content: { sound: 'default', title: 'أسبوعي', body: 'ده إشعار تجريبي. لو وصلك، التذكيرات شغالة على موبايلك.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: 5, channelId: CHANNEL },
  });
}

let lastStamp = '';
export async function refreshNotifications(store) {
  // The text of the evening message depends on today's boxes, so it is rebuilt after changes (at most once a minute per change set).
  try {
    const s = await loadSettings();
    const sm = summarize(itemsOf(store, weekKeyOf(new Date())), weekOf(store, weekKeyOf(new Date())), elapsedDays(weekKeyOf(new Date())));
    const stamp = JSON.stringify([s, remainingToday(store), sm.done, sm.total]);
    if (stamp === lastStamp) return;
    lastStamp = stamp;
    await applySettings(s, store);
  } catch (_) { /* notifications are optional */ }
}
