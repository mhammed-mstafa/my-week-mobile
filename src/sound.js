// Sound effects (check / missed / celebrate). Everything fails quietly, so audio can never break saving.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer } from 'expo-audio';

const KEY = 'mw_sound';
const FILES = { check: require('../assets/sounds/check.mp3'), missed: require('../assets/sounds/missed.mp3'), celebrate: require('../assets/sounds/celebrate.mp3') };
let enabled = true, loaded = false, last = 0;
const players = {};

export async function loadSound() {
  if (loaded) return enabled;
  loaded = true;
  try { enabled = (await AsyncStorage.getItem(KEY)) !== '0'; } catch (_) { /* keep default: on */ }
  return enabled;
}
export const isSoundOn = () => enabled;
export async function setSoundOn(v) {
  enabled = !!v;
  try { await AsyncStorage.setItem(KEY, enabled ? '1' : '0'); } catch (_) { /* still holds for this run */ }
  if (enabled) play('check');
}
export function play(name) {
  try {
    if (!enabled || !FILES[name]) return;
    const t = Date.now();
    if (t - last < 60) return;
    last = t;
    const p = players[name] || (players[name] = createAudioPlayer(FILES[name]));
    p.seekTo(0); p.play();
  } catch (_) { /* never let a sound break the app */ }
}
