import { useEffect, useRef, useState } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import { moonPath } from '../core/moon.js';
import { TIMING } from '../core/config.js';
import { C } from '../core/theme.js';

let uid = 0;
// The lit part grows to the new fraction (the summary moon).
export default function Moon({ fraction, size = 68 }) {
  const [f, setF] = useState(fraction);
  const from = useRef(fraction);
  const id = useRef('lit' + uid++).current;
  useEffect(() => {
    const start = Date.now(), a = from.current;
    let raf;
    const tick = () => {
      const t = Math.min(1, (Date.now() - start) / TIMING.MOON_ANIMATION_MS);
      const v = a + (fraction - a) * (1 - (1 - t) ** 4);
      from.current = v;
      setF(v);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [fraction]);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs><ClipPath id={id}><Path d={moonPath(f)} /></ClipPath></Defs>
      <Circle cx="50" cy="50" r="42" fill={C.moonDark} stroke={C.rule} strokeWidth="1" />
      <G clipPath={`url(#${id})`}>
        <Circle cx="50" cy="50" r="42" fill={C.moon} />
        <Circle cx="38" cy="34" r="11" fill={C.mare} opacity="0.45" /><Circle cx="62" cy="48" r="7" fill={C.mare} opacity="0.45" />
        <Circle cx="44" cy="68" r="9" fill={C.mare} opacity="0.45" /><Circle cx="72" cy="28" r="4" fill={C.mare} opacity="0.45" />
      </G>
    </Svg>
  );
}

// A static small moon for the week's rhythm bars.
export function MoonSmall({ fraction, size = 34 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Circle cx="50" cy="50" r="42" fill={C.moonDark} stroke={C.rule} strokeWidth="1" />
      {fraction > 0 && <Path d={moonPath(fraction)} fill={C.moon} />}
    </Svg>
  );
}
