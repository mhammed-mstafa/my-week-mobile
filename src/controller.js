// Holds the notebook (the shared store + sync from src/core) and exposes what the screens need.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import * as api from './core/api.js';
import { MESSAGES, TIMING } from './core/config.js';
import { prevKey, shiftWeek, todayKey } from './core/dates.js';
import { createStore, emptyNotebook, ensureWeek, itemsOf, startNotebook, weekOf } from './core/store.js';
import { createSync } from './core/sync.js';
import { defaultItems, elapsedDays, isNotebook, summarize } from './core/week.js';
import { localdb } from './localdb.js';
import { refreshNotifications } from './notifications.js';

const Ctx = createContext(null);
export const useNotebook = () => useContext(Ctx);

export function NotebookProvider({ children }) {
  const [phase, setPhase] = useState('boot'); // boot | auth | ready
  const [, setVersion] = useState(0);
  const [authError, setAuthError] = useState('');
  const [status, setStatus] = useState({});
  const [offline, setOffline] = useState(false);
  const [savedAt, setSavedAt] = useState(0);
  const ref = useRef(null);
  const bump = useCallback(() => setVersion(v => v + 1), []);

  if (!ref.current) {
    const store = createStore();
    const r = { store, editing: false, persistTimer: 0, offline: false };
    r.persist = () => {
      clearTimeout(r.persistTimer);
      r.persistTimer = setTimeout(async function save() {
        if (!store.user) return;
        const pending = r.sync.exportPending();
        if (pending === null) { r.persistTimer = setTimeout(save, 400); return; }
        await localdb.save({ user: store.user, weeks: store.state.weeks, pending });
        Promise.resolve(refreshNotifications(store)).catch(() => {});
      }, 300);
    };
    r.sync = createSync(store, {
      onSaved: () => setSavedAt(Date.now()),
      onStatus: st => setStatus({ ...st }),
      onExpired: () => r.lock(api.takeAuthNotice() || MESSAGES.SESSION_EXPIRED),
      onRemoteChange: () => r.bump && r.bump(),
      onPersist: r.persist,
      isEditingItems: () => r.editing,
      isOffline: () => r.offline,
    });
    ref.current = r;
  }
  const r = ref.current, { store, sync } = r;
  r.bump = bump;

  r.lock = (message = '') => {
    store.user = null;
    store.state = emptyNotebook();
    sync.clear();
    localdb.clear();
    setAuthError(message);
    setPhase('auth');
  };

  const load = async weekKey => {
    const keys = [weekKey, prevKey(weekKey)];
    const session = await api.fetchSession(keys);
    sync.adoptSession(keys);
    store.user = session.user;
    store.state = { weeks: session.weeks };
    return session;
  };

  const keepNearby = async () => {
    const t = todayKey();
    const keys = [shiftWeek(t, 1), shiftWeek(t, 2), shiftWeek(t, -1), shiftWeek(t, -2), shiftWeek(t, -3)];
    for (const k of keys) { try { await sync.loadWeeks([k, prevKey(k)]); } catch (_) { return; } }
    r.persist();
  };

  const enter = async () => {
    const thisWeek = todayKey();
    const session = await load(thisWeek);
    if (!session.items) {
      const items = defaultItems();
      startNotebook(store, [thisWeek, prevKey(thisWeek)], items);
      sync.markBaseDirty(items);
    }
    store.cur = store.target = thisWeek;
    sync.setLoadFailed(false);
    setPhase('ready');
    r.persist();
    keepNearby();
  };

  const startFromDevice = async () => {
    const record = await localdb.load();
    const thisWeek = todayKey();
    if (!record || !record.weeks[thisWeek]) return false;
    sync.adoptSession([]);
    store.user = record.user;
    store.state = { weeks: record.weeks };
    sync.restorePending(record.pending);
    store.cur = store.target = thisWeek;
    setPhase('ready');
    return true;
  };

  const boot = async () => {
    try {
      await enter();
    } catch (e) {
      if (e.status === 401) { setPhase('auth'); return; }
      if (!(await startFromDevice())) { setAuthError(e.status ? e.message : MESSAGES.OFFLINE); setPhase('auth'); }
    }
  };

  useEffect(() => {
    api.onNetworkResult(ok => {
      const wasOffline = r.offline;
      r.offline = !ok;
      setOffline(!ok);
      sync.refreshStatus();
      if (ok && wasOffline && store.user) sync.flush().then(() => sync.resync(true)).then(keepNearby).catch(() => {});
    });
    boot();
    const probe = setInterval(() => { if (store.user && r.offline) sync.resync(true); }, 15000);
    const sub = AppState.addEventListener('change', s => {
      if (s === 'active') { if (store.user) sync.resync().then(bump).catch(() => {}); } else sync.pushOnHide();
    });
    return () => { clearInterval(probe); sub.remove(); };
  }, []);

  const goTo = async key => {
    const seq = ++store.navSeq, epoch = sync.epoch();
    store.target = key;
    let error;
    try { await sync.loadWeeks([key, prevKey(key)]); } catch (e) { error = e; }
    const latest = seq === store.navSeq;
    if (epoch !== sync.epoch()) { if (latest) store.target = store.cur; return; }
    if (error) {
      if (error.status === 401) return r.lock(api.takeAuthNotice() || MESSAGES.SESSION_EXPIRED);
      if (latest) { store.target = store.cur; sync.setLoadFailed(true); }
      return;
    }
    if (!latest) return;
    sync.setLoadFailed(false);
    store.cur = key;
    bump();
  };
  const step = direction => {
    const key = shiftWeek(store.target, direction);
    goTo(key);
    const ahead = shiftWeek(key, direction);
    sync.loadWeeks([ahead, prevKey(ahead)]).catch(() => {});
  };

  const actions = useMemo(() => ({
    async signIn(email, password) { await api.login(email, password); setAuthError(''); setPhase('boot'); await enter(); },
    async signUp(name, email, password) { await api.register(name, email, password); setAuthError(''); setPhase('boot'); await enter(); },
    async signOut() { try { await sync.flush(); await api.logout(); } catch (_) { /* leave anyway */ } r.lock(''); },
    async exportData() {
      await sync.flush();
      if (sync.hasDirty()) throw new Error('تعذّر حفظ آخر تعديلاتك قبل التصدير، حاول مرة أخرى.');
      return api.exportNotebook();
    },
    async importData(notebook) {
      if (!isNotebook(notebook)) throw new Error(MESSAGES.BAD_FILE);
      await sync.whilePaused(async () => { await api.importNotebook(notebook); sync.discardPending(); await load(store.cur); });
      bump(); r.persist();
    },
    async eraseAll() {
      await sync.whilePaused(async () => { await api.deleteNotebook(); sync.discardPending(); });
      const items = defaultItems(), keys = [store.cur, prevKey(store.cur)];
      startNotebook(store, keys, items); sync.setLoaded(keys); sync.markBaseDirty(items);
      bump(); r.persist();
    },
    retry: () => { setPhase('boot'); boot(); },
    goTo, step, bump,
    setEditing: v => { r.editing = v; },
  }), []);

  const items = itemsOf(store);
  const week = weekOf(store, store.cur);
  const elapsed = elapsedDays(store.cur);
  const summary = { items, week, elapsed, ...summarize(items, week, elapsed) };
  const value = { phase, authError, status, offline, savedAt, store, sync, summary, ensureWeek: k => ensureWeek(store, k), ...actions };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
