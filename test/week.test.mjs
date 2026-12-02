import test from 'node:test';
import assert from 'node:assert/strict';
import { shiftWeek, todayKey, prevKey } from '../src/core/dates.js';
import { dayOf, ensureDay, newSession, newBreak, addToList, groupSessions, toggleSession, sessionStats, checkLogEdit, continueList, toggleMark, BOX } from '../src/core/day.js';

test('week switching: next then previous returns to the same week, prevKey is one week back', () => {
  const k = todayKey();
  assert.equal(shiftWeek(shiftWeek(k, 1), -1), k);
  assert.equal(shiftWeek(k, -1), prevKey(k));
  assert.notEqual(shiftWeek(k, 1), k);
});
test('day section: sessions group around breaks and count done', () => {
  const week = {}; const d = ensureDay(week, 2);
  addToList(d.w, newSession(25)); addToList(d.w, newSession(25)); addToList(d.w, newBreak(5)); addToList(d.w, newSession(45));
  toggleSession(d.w, 0); toggleSession(d.w, 3);
  assert.deepEqual(groupSessions(d.w).map(g => g.type), ['set', 'break', 'set']);
  assert.deepEqual(sessionStats(d.w), { total: 3, done: 2, minutes: 70 });
  assert.equal(dayOf(week, 2).w.length, 4);
});
test('day section: time log refuses overlap and notes continue lists', () => {
  const rows = [{ s: '09:00', e: '10:00', x: '' }, { s: '', e: '', x: '' }];
  assert.equal(checkLogEdit(rows, 1, 's', '09:30'), 'start');
  assert.equal(checkLogEdit(rows, 1, 's', '10:00'), null);
  const t = toggleMark('', 0, BOX);
  assert.equal(t.text, '☐ ');
  assert.equal(continueList('☐ شغل', 5).text, '☐ شغل\n☐ ');
});

import { moveInPlace, toggleDay, toggleAllDays, newItem } from '../src/core/week.js';

test('item reorder: edge moves are no-ops and never insert empty slots', () => {
  const a = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  assert.equal(moveInPlace(a, 0, -1), false);
  assert.equal(moveInPlace(a, 2, 1), false);
  assert.equal(moveInPlace(a, 5, 1), false);
  assert.equal(moveInPlace(a, -1, -1), false);
  assert.deepEqual(a.map(x => x.id), ['a', 'b', 'c']);
  assert.equal(moveInPlace(a, 1, 1), true);
  assert.deepEqual(a.map(x => x.id), ['a', 'c', 'b']);
  assert.equal(moveInPlace(a, 2, -1), true);
  assert.deepEqual(a.map(x => x.id), ['a', 'b', 'c']);
  assert.ok(a.every(x => x && typeof x.id === 'string'));
});
test('day masks: the last tracked day cannot be switched off, select-all toggles to one day', () => {
  const it = newItem('x');
  assert.equal(toggleAllDays({ ...it, days: 127 }), 1); // all on -> only Saturday stays
  it.days = 1;
  assert.equal(toggleDay(it, 0), 1); // last day stays on
  assert.equal(toggleDay(it, 3), 9);
  assert.equal(toggleAllDays(it) >= 1, true);
});
