// Direction/layout checks. Yoga is the layout engine React Native uses on Android, so row-reverse results here are the device's.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import Yoga from 'yoga-layout';

const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const sources = [...walk('src'), 'App.js'].filter(f => f.endsWith('.js') && !f.includes('src/core/'));

test('no plain row layouts and no direction style: one mechanism only (row-reverse)', () => {
  for (const f of sources) {
    const s = fs.readFileSync(f, 'utf8');
    assert.ok(!/flexDirection: 'row'(?!-)/.test(s), `${f} has flexDirection: 'row'`);
    assert.ok(!/direction: 'rtl'/.test(s.replace(/writingDirection: 'rtl'/g, '')), `${f} sets direction: rtl`);
  }
});

test('android manifest turns system RTL off', () => {
  const m = fs.readFileSync('android/app/src/main/AndroidManifest.xml', 'utf8');
  assert.match(m, /android:supportsRtl="false"/);
});

test('Yoga: LTR container with row-reverse puts the first day (Saturday) on the right edge', () => {
  const root = Yoga.Node.create();
  root.setWidth(350); root.setHeight(50); root.setFlexDirection(Yoga.FLEX_DIRECTION_ROW_REVERSE); root.setDirection(Yoga.DIRECTION_LTR);
  const kids = Array.from({ length: 7 }, () => { const k = Yoga.Node.create(); k.setFlex(1); root.insertChild(k, root.getChildCount()); return k; });
  root.calculateLayout(350, 50, Yoga.DIRECTION_LTR);
  const xs = kids.map(k => k.getComputedLeft());
  assert.equal(xs[0], 300);                       // Saturday: rightmost
  assert.equal(xs[6], 0);                         // Friday: leftmost
  assert.deepEqual([...xs].sort((a, b) => b - a), xs); // strictly right to left
});

test('Yoga: header row puts the logo on the right and the gear on the left', () => {
  const root = Yoga.Node.create();
  root.setWidth(390); root.setHeight(60); root.setFlexDirection(Yoga.FLEX_DIRECTION_ROW_REVERSE); root.setJustifyContent(Yoga.JUSTIFY_SPACE_BETWEEN);
  const logo = Yoga.Node.create(); logo.setWidth(120); logo.setHeight(40);
  const gear = Yoga.Node.create(); gear.setWidth(44); gear.setHeight(44);
  root.insertChild(logo, 0); root.insertChild(gear, 1);
  root.calculateLayout(390, 60, Yoga.DIRECTION_LTR);
  assert.equal(logo.getComputedLeft() + 120, 390);
  assert.equal(gear.getComputedLeft(), 0);
});
