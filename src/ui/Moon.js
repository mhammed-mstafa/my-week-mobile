import { useEffect, useRef, useState } from 'react';
import Svg, { Circle, ClipPath, Defs, G, Path } from 'react-native-svg';
import { moonPath } from '../core/moon.js';
import { TIMING } from '../core/config.js';
import { C } from '../core/theme.js';

// The lit part grows to the new fraction.
export default function Moon({ fraction, size = 72 }) {
  const [f, setF] = useState(fraction);
  const from = useRef(fraction);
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
      <Defs><ClipPath id="lit"><Path d={moonPath(f)} /></ClipPath></Defs>
      <Circle cx="50" cy="50" r="42" fill={C.moonDark} />
      <G clipPath="url(#lit)">
        <Circle cx="50" cy="50" r="42" fill={C.moon} />
        <Circle cx="38" cy="34" r="11" fill={C.mare} opacity="0.55" /><Circle cx="62" cy="48" r="7" fill={C.mare} opacity="0.55" />
        <Circle cx="44" cy="68" r="9" fill={C.mare} opacity="0.55" /><Circle cx="72" cy="28" r="4" fill={C.mare} opacity="0.55" />
      </G>
    </Svg>
  );
}
