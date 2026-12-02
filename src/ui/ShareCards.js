// The share picture, drawn as one SVG at the web canvas's own size (1080 wide) with the same positions and numbers
// (core/share.js and core/shareDay.js are shared with the site). Each helper mirrors a canvas call in the site's shareDraw.js.
import { createContext, useCallback, useContext, useEffect, useId, useLayoutEffect, useState } from 'react';
import { Text, View } from 'react-native';
import Svg, { Circle, ClipPath, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { SHARE } from '../core/config.js';
import { MOON_RADIUS, moonPath } from '../core/moon.js';
import { layoutFor, moreText } from '../core/share.js';
import { layoutDay, moreInApp } from '../core/shareDay.js';
import { formatDuration, toMinutes } from '../core/day.js';
import { C as TC } from '../core/theme.js';

const L = SHARE.LAYOUT, DL = SHARE.DAY.LAYOUT, W = SHARE.WIDTH, M = L.margin;
const C = { bg: TC.bg, rule: 'rgba(206,216,236,0.14)', ruleStrong: 'rgba(206,216,236,0.3)', ink: TC.ink, ink2: TC.ink2, moon: TC.moon, moonInk: TC.moonInk, moonDark: TC.moonDark, mare: TC.mare, moonTint: 'rgba(242,216,154,0.09)', miss: TC.miss, missFill: 'rgba(158,165,178,0.16)', periods: TC.periods };
const UI = w => (w >= 700 ? 'Cairo_700Bold' : w >= 600 ? 'Cairo_600SemiBold' : 'Cairo_400Regular');
const HAND = 'ArefRuqaa_700Bold';
const MARIA = [[38, 34, 11], [62, 48, 7], [44, 68, 9], [72, 28, 4]];
const LOGO_DOTS = [[22.05, 7.98], [13.62, 13.62], [7.98, 22.05], [6, 32], [7.98, 41.95], [13.62, 50.38], [22.05, 56.02]];

// Text is placed like the canvas does it: y is the middle of the line, align is the edge the x sits on.
const estW = (s, size) => String(s).length * size * 0.5;
// Arabic text is NOT drawn by the SVG engine: on Android it breaks the letter joining. Every T() registers its text
// with the card, which draws it as a normal native Text (the same shaper the rest of the app uses) over the shapes.
const Sink = createContext(null);
function T({ x, y, s, size, w = 500, f, color, align = 'right', maxW }) {
  const sink = useContext(Sink);
  const id = useId();
  const v = { x, y, s: String(s), size, font: f || UI(w), color, align, maxW };
  useLayoutEffect(() => { sink && sink.set(id, v); });
  useEffect(() => () => sink && sink.set(id, null), []); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
function Overlay({ t }) {
  const bw = t.maxW || (t.align === 'right' ? t.x : t.align === 'left' ? W - t.x : 2 * Math.min(t.x, W - t.x));
  const h = Math.round(t.size * 1.8);
  const left = t.align === 'right' ? t.x - bw : t.align === 'left' ? t.x : t.x - bw / 2;
  const textAlign = t.align === 'center' ? 'center' : t.align === 'left' ? 'left' : 'right';
  return (
    <Text numberOfLines={1} ellipsizeMode="tail" style={{ position: 'absolute', left, top: t.y - h / 2, width: bw, height: h, lineHeight: h, textAlign, textAlignVertical: 'center', includeFontPadding: false, color: t.color, fontFamily: t.font, fontSize: t.size }}>{t.s}</Text>
  );
}
// The card: shapes in one SVG, text on top. Text shows after the first layout pass (the sink fills in effects).
function Card({ H, children }) {
  const [texts, setTexts] = useState({});
  const set = useCallback((id, v) => setTexts(prev => {
    const old = prev[id];
    if (!v) { if (!old) return prev; const n = { ...prev }; delete n[id]; return n; }
    if (old && JSON.stringify(old) === JSON.stringify(v)) return prev;
    return { ...prev, [id]: v };
  }), []);
  const sink = useState(() => ({ set: (...a) => sinkRef.fn(...a) }))[0];
  sinkRef.fn = set;
  return (
    <Sink.Provider value={sink}>
      <View style={{ width: W, height: H }}>
        <Svg width={W} height={H} viewBox={`0 0 ${W} ${H}`}>{children}</Svg>
        {Object.entries(texts).map(([id, t]) => <Overlay key={id} t={t} />)}
      </View>
    </Sink.Provider>
  );
}
const sinkRef = { fn: () => {} };
const Ln = ({ x1, x2, y, color = C.rule, width = 2, dash }) => <Line x1={x1} x2={x2} y1={y} y2={y} stroke={color} strokeWidth={width} strokeDasharray={dash} />;

function Moon({ cx, cy, r, fraction, maria, id }) {
  const k = (r * 2) / 100;
  return (
    <G transform={`translate(${cx - r} ${cy - r}) scale(${k})`}>
      <Circle cx={50} cy={50} r={MOON_RADIUS} fill={C.moonDark} />
      {fraction > 0 && <Path d={moonPath(fraction)} fill={C.moon} />}
      {fraction > 0 && maria && (
        <>
          <Defs><ClipPath id={id}><Path d={moonPath(fraction)} /></ClipPath></Defs>
          <G clipPath={`url(#${id})`}>{MARIA.map(([x, y, rad], i) => <Circle key={i} cx={x} cy={y} r={rad} fill={C.mare} />)}</G>
        </>
      )}
    </G>
  );
}

const Logo = ({ x, y, size }) => (
  <G transform={`translate(${x} ${y}) scale(${size / 64})`} fill={C.moon}>
    <Path d="M32 6A26 26 0 0 1 32 58A13.5 26 0 0 0 32 6Z" />
    {LOGO_DOTS.map(([cx, cy], i) => <Circle key={i} cx={cx} cy={cy} r={2.6} />)}
  </G>
);

function Cell({ state, cx, cy, r, color, future }) {
  const dim = state === -1 ? 0.2 : state === 0 && future ? 0.45 : 1;
  const stroke = state === -1 ? C.rule : state === 1 ? color : C.ruleStrong;
  return (
    <G>
      <G opacity={dim}>
        <Circle cx={cx} cy={cy} r={r} fill={state === 1 ? color : state === 2 ? C.missFill : 'none'} stroke={state === 2 ? 'none' : stroke} strokeWidth={3} />
      </G>
      {state === 1 && <Path d={`M${cx - r * 0.38} ${cy + r * 0.02}L${cx - r * 0.1} ${cy + r * 0.3}L${cx + r * 0.42} ${cy - r * 0.28}`} stroke={C.moonInk} strokeWidth={r * 0.22} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
      {state === 2 && <Path d={`M${cx - r * 0.32} ${cy}L${cx + r * 0.32} ${cy}`} stroke={C.miss} strokeWidth={r * 0.22} strokeLinecap="round" fill="none" />}
    </G>
  );
}

function SessionMark({ cx, cy, r, done }) {
  return (
    <G>
      <Circle cx={cx} cy={cy} r={r} fill={done ? C.moon : 'none'} stroke={done ? 'none' : C.ruleStrong} strokeWidth={3} />
      {done && <Path d={`M${cx - r * 0.38} ${cy + r * 0.02}L${cx - r * 0.12} ${cy + r * 0.28}L${cx + r * 0.4} ${cy - r * 0.26}`} stroke={C.moonInk} strokeWidth={r * 0.21} strokeLinecap="round" strokeLinejoin="round" fill="none" />}
    </G>
  );
}

const Mug = ({ x, y, size, color }) => (
  <G transform={`translate(${x} ${y}) scale(${size / 24})`} stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none">
    <Path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z" /><Path d="M16 10h2a2.5 2.5 0 0 1 0 5h-2" /><Path d="M8 3v2M12 3v2" />
  </G>
);

function columns() {
  const areaRight = W - M - L.nameW;
  const cellW = (areaRight - (M + L.countW)) / 7;
  return { cellW, dayX: i => areaRight - cellW * (i + 0.5) };
}

// Logo + name as one unit, centred; then the owner, then the dates.
function Header({ y, byline, when }) {
  const titleW = 142, gap = 28, size = 80;
  const right = (W + size + gap + titleW) / 2;
  return (
    <G>
      <Logo x={right - size} y={y} size={size} />
      <T x={right - size - gap - titleW / 2} y={y + size / 2} s="أسبوعي" size={64} f={HAND} color={C.moon} align="center" />
      <T x={W / 2} y={y + size + 34} s={byline.text} size={28} w={byline.bold ? 600 : 500} color={C.ink2} align="center" maxW={W - 2 * M} />
      <T x={W / 2} y={y + size + 82} s={when} size={30} w={600} color={C.ink} align="center" maxW={W - 2 * M} />
    </G>
  );
}
function Summary({ y, pct, title, subtitle, ratio }) {
  const r = 100, gap = 44, cy = y + L.summary / 2;
  const textW = Math.min(W - 2 * M - 2 * r - gap, Math.max(estW(pct, 96) * 0.9, estW(title, 46) * 0.8, estW(subtitle, 26)));
  const right = (W + 2 * r + gap + textW) / 2, mid = right - 2 * r - gap - textW / 2;
  return (
    <G>
      <Moon cx={right - r} cy={cy} r={r} fraction={ratio} maria id="sm" />
      <T x={mid} y={y + 66} s={pct} size={96} w={700} color={C.moon} align="center" maxW={textW} />
      <T x={mid} y={y + 140} s={title} size={46} f={HAND} color={C.ink} align="center" maxW={textW} />
      <T x={mid} y={y + 190} s={subtitle} size={26} w={500} color={C.ink2} align="center" maxW={textW} />
    </G>
  );
}
const Footer = ({ y }) => <T x={W / 2} y={y} s="أسبوعي · دفتر العادات والبدايات" size={24} w={500} color={C.ink2} align="center" />;

export function WeekCard({ model, sizeKey }) {
  const lay = layoutFor(model, sizeKey, true);
  const { plan, blocks, y } = lay;
  const { cellW, dayX } = columns();
  const rowsEnd = y.rows + blocks.reduce((a, b) => a + b, 0) + (plan.hidden ? L.moreH : 0);
  const out = [];
  let top = y.rows;
  plan.shown.forEach((row, n) => {
    const block = blocks[n], cy = top + plan.rowH / 2, color = C.periods[row.period];
    out.push(
      <G key={'r' + n}>
        <Circle cx={W - M - 8} cy={cy} r={8} fill={color} />
        <T x={W - M - 30} y={cy + 2} s={row.name} size={30} w={600} color={C.ink} maxW={L.nameW - 46} />
        {row.cells.map((st, d) => <Cell key={d} state={st} cx={dayX(d)} cy={cy} r={Math.min(27, plan.rowH * 0.36)} color={color} future={d >= model.elapsed} />)}
        <T x={M + 6} y={cy + 2} s={`${row.done} / ${row.active}`} size={28} w={700} color={row.done ? C.ink : C.ink2} align="left" />
        {block > plan.rowH && <T x={W - M} y={top + plan.rowH + (block - plan.rowH) / 2 - 4} s={row.note} size={27} f={HAND} color={C.ink2} maxW={W - 2 * M} />}
      </G>,
    );
    top += block;
    out.push(<Ln key={'l' + n} x1={M} x2={W - M} y={top} />);
  });
  const ry = y.rhythm, rtop = ry + L.rhythmTitle;
  return (
    <Card H={lay.H}>
      <Rect x={0} y={0} width={W} height={lay.H} fill={C.bg} />
      <Header y={y.head} byline={{ text: model.userName ? `دفتر ${model.userName}` : 'دفتر العادات والبدايات', bold: !!model.userName }} when={model.hijri ? `${model.range} · ${model.hijri}` : model.range} />
      <Summary y={y.summary} pct={`${model.percent}%`} title={model.title} subtitle={model.subtitle} ratio={model.ratio} />
      {model.todayIdx >= 0 && <Rect x={dayX(model.todayIdx) - cellW / 2 + 3} y={y.dayHead} width={cellW - 6} height={rowsEnd - y.dayHead} rx={16} fill={C.moonTint} />}
      {model.bars.map((b, i) => (
        <G key={'h' + i}>
          <T x={dayX(i)} y={y.dayHead + 26} s={b.label} size={30} w={700} color={i === model.todayIdx ? C.moon : C.ink} align="center" />
          <T x={dayX(i)} y={y.dayHead + 54} s={String(b.date)} size={22} w={500} color={C.ink2} align="center" />
        </G>
      ))}
      <Ln x1={M} x2={W - M} y={y.rows} color={C.ruleStrong} />
      {out}
      {plan.hidden > 0 && <T x={W / 2} y={top + L.moreH / 2} s={moreText(plan.hidden)} size={26} w={600} color={C.ink2} align="center" />}
      <Ln x1={M} x2={W - M} y={ry + 8} color={C.ruleStrong} />
      <T x={W - M} y={rtop + 62} s="إيقاع الأسبوع" size={40} f={HAND} color={C.ink} />
      <T x={M + 6} y={rtop + 62} s={`${model.done} / ${model.total}`} size={28} w={700} color={C.ink} align="left" />
      {model.bars.map((b, i) => (
        <G key={'b' + i}>
          {b.show && b.count > 0 && <T x={dayX(i)} y={rtop + 20} s={String(b.count)} size={24} w={600} color={C.ink2} align="center" />}
          <Moon cx={dayX(i)} cy={rtop + 62} r={28} fraction={b.ratio} id={'bm' + i} />
          <T x={dayX(i)} y={rtop + 112} s={b.label} size={26} w={600} color={i === model.todayIdx ? C.moon : C.ink2} align="center" />
        </G>
      ))}
      {lay.stats && model.best ? <T x={W - M} y={rtop + L.bars + L.stat / 2} s={`الأقوى: ${model.best}`} size={27} w={600} color={C.moon} maxW={(W - 2 * M) / 2 - 12} /> : null}
      {lay.stats && model.worst ? <T x={M} y={rtop + L.bars + L.stat / 2} s={`يحتاج عناية: ${model.worst}`} size={27} w={500} color={C.ink2} align="left" maxW={(W - 2 * M) / 2 - 12} /> : null}
      <Footer y={y.footer} />
    </Card>
  );
}

const TITLE = SHARE.DAY.SECTIONS;
const more = (label, y) => <T x={W / 2} y={y + DL.moreH / 2} s={label} size={26} w={600} color={C.ink2} align="center" />;
const metaOf = (key, m) => (key === 'sessions' ? `${m.sessions.minutes} د · ${m.sessions.done} من ${m.sessions.total} تمت` : key === 'log' ? m.log.total : '');

export function DayCard({ model, sizeKey }) {
  const lay = layoutDay(model, { sizeKey, sections: { items: true, sessions: true, log: true, notes: true }, measure: s => estW(s, DL.noteSize) });
  const parts = lay.sections.map(sec => {
    const els = [];
    if (sec.heading) {
      const meta = metaOf(sec.key, model);
      els.push(<T key="h" x={W - M} y={sec.y + 26} s={TITLE[sec.key]} size={36} f={HAND} color={C.ink} />);
      if (meta) els.push(<T key="hm" x={M} y={sec.y + 30} s={meta} size={26} w={600} color={C.ink2} align="left" maxW={W - 2 * M - 40} />);
      els.push(<Ln key="hl" x1={M} x2={W - M} y={sec.y + DL.secHead - 8} color={C.ruleStrong} />);
    }
    let top = sec.y + (sec.heading ? DL.secHead : 0);
    if (sec.key === 'items') {
      els.push(<G key="it" opacity={model.empty ? 0.5 : 1}>{model.rows.slice(0, sec.shown).map((row, i) => {
        const cy = top + DL.itemRow / 2 + i * DL.itemRow, color = C.periods[row.period];
        return (<G key={i}><Circle cx={W - M - 8} cy={cy} r={8} fill={color} /><T x={W - M - 30} y={cy + 2} s={row.name} size={30} w={600} color={C.ink} maxW={W - 2 * M - 110} />
          <Cell state={row.state} cx={M + 24} cy={cy} r={24} color={color} future={false} /><Ln x1={M} x2={W - M} y={cy + DL.itemRow / 2} /></G>);
      })}</G>);
      if (sec.shown < sec.total) els.push(<G key="mo">{more(moreInApp(sec.total - sec.shown, 'item'), top + sec.shown * DL.itemRow)}</G>);
    } else if (sec.key === 'sessions') {
      const perRow = Math.max(1, Math.floor((W - 2 * M + DL.sesGapX) / (DL.sesCell + DL.sesGapX)));
      model.sessions.groups.slice(0, sec.shown).forEach((g, i) => {
        if (i) top += DL.grpPad;
        if (g.type === 'break') {
          const label = `${g.item.m} د`, boxW = 18 + 30 + 10 + estW(label, 26) * 0.9 + 18, cy = top + DL.brkH / 2, right = (W + boxW) / 2, left = right - boxW;
          els.push(<G key={'b' + i}>
            <Ln x1={M} x2={left - 16} y={cy} color={C.ruleStrong} width={3} dash="8 8" /><Ln x1={right + 16} x2={W - M} y={cy} color={C.ruleStrong} width={3} dash="8 8" />
            <Rect x={left} y={cy - 23} width={boxW} height={46} rx={23} fill="none" stroke={C.ruleStrong} strokeWidth={2} />
            <Mug x={left + 18} y={cy - 15} size={30} color={C.ink2} /><T x={right - 18} y={cy + 2} s={label} size={26} w={700} color={C.ink2} />
          </G>);
          top += DL.brkH; return;
        }
        g.items.forEach((item, n) => {
          const row = Math.floor(n / perRow), col = n % perRow, cx = W - M - DL.sesCell / 2 - col * (DL.sesCell + DL.sesGapX), cy = top + row * DL.sesRow + 32;
          els.push(<G key={`s${i}-${n}`}><SessionMark cx={cx} cy={cy} r={30} done={item.d === 1} /><T x={cx} y={cy + 52} s={`${item.m} د`} size={23} w={600} color={item.d === 1 ? C.ink : C.ink2} align="center" /></G>);
        });
        top += Math.ceil(g.items.length / perRow) * DL.sesRow;
      });
      if (sec.shown < sec.total) {
        const dropped = model.sessions.groups.slice(sec.shown), hs = dropped.reduce((n, g) => n + (g.type === 'break' ? 0 : g.items.length), 0);
        els.push(<G key="mo">{more(hs ? moreInApp(hs, 'session') : moreInApp(dropped.filter(g => g.type === 'break').length, 'break'), top)}</G>);
      }
    } else if (sec.key === 'log') {
      model.log.rows.slice(0, sec.shown).forEach((row, i) => {
        const cy = top + DL.logRow / 2, when = [row.from, row.to].filter(Boolean).join(' – '), a = toMinutes(row.from), b = toMinutes(row.to);
        els.push(<G key={'l' + i}><Rect x={W - M - 8} y={cy - 17} width={8} height={34} rx={4} fill={C.moon} />
          <T x={W - M - 26} y={cy + 2} s={row.label || '—'} size={28} w={600} color={C.ink} maxW={W - 2 * M - 300} />
          {!!when && <T x={M + 236} y={cy + 2} s={when} size={25} w={600} color={C.ink2} />}
          {a !== null && b !== null && b > a && <T x={M + 4} y={cy + 2} s={formatDuration(b - a)} size={28} w={700} color={C.ink} align="left" />}
          <Ln x1={M} x2={W - M} y={top + DL.logRow} /></G>);
        top += DL.logRow;
      });
      if (sec.shown < sec.total) els.push(<G key="mo">{more(moreInApp(sec.total - sec.shown, 'log'), top)}</G>);
    } else if (sec.key === 'notes') {
      const lines = []; lay.wrapped.forEach(p => lines.push(...p));
      let ty = top + DL.notePad / 2;
      lines.slice(0, sec.shown).forEach((str, i) => { els.push(<T key={'n' + i} x={W - M} y={ty + DL.noteLine / 2} s={str} size={DL.noteSize} f={HAND} color={C.ink} maxW={W - 2 * M} />); ty += DL.noteLine; });
      if (sec.shown < sec.total) els.push(<G key="mo">{more('الملاحظة كاملة في التطبيق', ty)}</G>);
    } else if (sec.key === 'empty') {
      els.push(<T key="e1" x={W / 2} y={sec.y + 60} s="لسه الصفحة بيضا" size={52} f={HAND} color={C.ink} align="center" maxW={W - 2 * M} />);
      els.push(<T key="e2" x={W / 2} y={sec.y + 122} s="مفيش جلسات ولا سجل وقت ولا ملاحظات اتسجلت في اليوم ده." size={28} w={500} color={C.ink2} align="center" maxW={W - 2 * M} />);
    }
    return <G key={sec.key}>{els}</G>;
  });
  return (
    <Card H={lay.H}>
      <Rect x={0} y={0} width={W} height={lay.H} fill={C.bg} />
      <Header y={lay.y.head} byline={{ text: model.userName ? `دفتر ${model.userName}` : 'دفتر العادات والبدايات', bold: !!model.userName }} when={model.hijri ? `${model.dateText} · ${model.hijri}` : model.dateText} />
      <Summary y={lay.y.summary} pct={model.percent === '—' ? '—' : `${model.percent}%`} title={model.title} subtitle={model.subtitle} ratio={model.ratio} />
      <Ln x1={M} x2={W - M} y={lay.y.rule} color={C.ruleStrong} />
      {parts}
      <Footer y={lay.y.footer} />
    </Card>
  );
}
