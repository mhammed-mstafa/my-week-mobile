import Svg, { Path } from 'react-native-svg';
import icons from './icons.json';

// Phosphor icons (the same set the web app uses), drawn from their SVG path data.
export default function Icon({ name, size = 20, color = '#fff', bold = false }) {
  const ds = icons[`${name}:${bold ? 'bold' : 'regular'}`] || [];
  return (
    <Svg width={size} height={size} viewBox="0 0 256 256" fill={color}>
      {ds.map((d, i) => <Path key={i} d={d} />)}
    </Svg>
  );
}
