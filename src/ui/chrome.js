import { Linking, Pressable, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg';
import { C, FONT, LINKS, T } from '../core/theme.js';
import Icon from './Icon.js';

// Moonlight from the top of the page (body::before in the web CSS).
export function Backdrop() {
  const { width } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, start: 0, end: 0, height: 420 }}>
      <Svg width="100%" height="100%">
        <Defs>
          <RadialGradient id="g" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="1" fx="0" fy="0" gradientTransform={`translate(${width * 0.78} -126) scale(${width * 0.9} 420)`}>
            <Stop offset="0" stopColor="#283050" stopOpacity="0.7" />
            <Stop offset="1" stopColor="#283050" stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#g)" />
      </Svg>
    </View>
  );
}

export function SignFooter({ style }) {
  return (
    <View style={[{ marginHorizontal: 12, marginTop: 32, paddingTop: 16, borderTopWidth: 1, borderTopColor: C.rule, alignItems: 'center', gap: 4 }, style]}>
      <Text style={{ color: C.moon, fontFamily: FONT.hand, fontSize: 20, lineHeight: 28 }}>محمد مصطفى</Text>
      <View style={{ flexDirection: 'row-reverse', flexWrap: 'wrap', justifyContent: 'center', columnGap: 16 }}>
        {LINKS.map(([icon, label, url]) => (
          <Pressable key={url} onPress={() => Linking.openURL(url).catch(() => {})} style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 6, minHeight: 44 }}>
            <Icon name={icon} size={18} color={C.ink2} />
            <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 13 }}>{label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

// .icon-btn: 44px square, 10px radius, hairline border.
export function IconBtn({ icon, bold, onPress, label, size = 20 }) {
  return (
    <Pressable onPress={onPress} accessibilityLabel={label} style={({ pressed }) => ({ width: 44, height: 44, borderRadius: 10, borderWidth: 1, borderColor: C.rule, alignItems: 'center', justifyContent: 'center', backgroundColor: pressed ? C.wash : 'transparent' })}>
      <Icon name={icon} bold={bold} size={size} color={C.ink} />
    </Pressable>
  );
}
