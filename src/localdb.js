// The notebook kept on the device (for offline start-up) and edits still waiting to be sent.
import AsyncStorage from '@react-native-async-storage/async-storage';
const KEY = 'mw:notebook:v1';
export const localdb = {
  async load() {
    try { const r = JSON.parse(await AsyncStorage.getItem(KEY)); return r && r.user && r.weeks ? r : null; } catch (_) { return null; }
  },
  async save(record) { try { await AsyncStorage.setItem(KEY, JSON.stringify(record)); } catch (_) { /* storage full: keep going */ } },
  async clear() { try { await AsyncStorage.removeItem(KEY); } catch (_) { /* ignore */ } },
};
