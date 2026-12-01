import Svg, { Circle, Path } from 'react-native-svg';
import { C } from '../core/theme.js';

// The app's mark: a crescent with seven dots (one per day), same as the web logo symbol.
export default function Logo({ size = 42 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 64 64" fill={C.moon}>
      <Path d="M32 6A26 26 0 0 1 32 58A13.5 26 0 0 0 32 6Z" />
      {[[22.05, 7.98], [13.62, 13.62], [7.98, 22.05], [6, 32], [7.98, 41.95], [13.62, 50.38], [22.05, 56.02]].map(([x, y], i) => <Circle key={i} cx={x} cy={y} r="2.6" />)}
    </Svg>
  );
}
