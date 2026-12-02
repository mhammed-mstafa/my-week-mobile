import { useFonts, Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold } from '@expo-google-fonts/cairo';
import { ArefRuqaa_700Bold } from '@expo-google-fonts/aref-ruqaa';
import { StatusBar } from 'expo-status-bar';
import { Component, useRef, useState } from 'react';
import { ActivityIndicator, Animated, BackHandler, I18nManager, Platform, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useEffect } from 'react';
import { NotebookProvider, useNotebook } from './src/controller.js';
import { C, FONT } from './src/core/theme.js';
import AuthScreen from './src/screens/AuthScreen.js';
import SettingsScreen from './src/screens/SettingsScreen.js';
import WeekScreen from './src/screens/WeekScreen.js';

I18nManager.allowRTL(false);
// One mechanism only: layout is LTR at the platform level and every row is row-reverse. Android picks each text's direction
// from its first strong letter; this makes the web preview do the same so it can stand in for the device.
if (Platform.OS === 'web' && typeof document !== 'undefined') {
  const st = document.createElement('style'); st.textContent = 'div[dir=auto],div{unicode-bidi:plaintext}'; document.head.appendChild(st);
}

// A startup crash used to leave a black screen. Now any error is printed on screen so it can be read and reported.
let showFatal = null;
if (global.ErrorUtils) {
  const prev = global.ErrorUtils.getGlobalHandler && global.ErrorUtils.getGlobalHandler();
  global.ErrorUtils.setGlobalHandler((e, fatal) => { try { showFatal && showFatal(String((e && (e.stack || e.message)) || e)); } catch (_) {} if (prev) prev(e, fatal); });
}
// Boot placeholder shaped like the week page (header, moon, day strip, rows), pulsing, instead of a lone spinner.
function Skeleton() {
  const o = useRef(new Animated.Value(0.35)).current;
  useEffect(() => {
    const l = Animated.loop(Animated.sequence([Animated.timing(o, { toValue: 0.8, duration: 700, useNativeDriver: true }), Animated.timing(o, { toValue: 0.35, duration: 700, useNativeDriver: true })]));
    l.start(); return () => l.stop();
  }, []);
  const B = ({ w, h, r = 8, style }) => <View style={[{ width: w, height: h, borderRadius: r, backgroundColor: C.wash }, style]} />;
  return (
    <Animated.View style={{ flex: 1, padding: 16, paddingTop: 48, opacity: o, backgroundColor: C.bg }}>
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 10 }}><B w={40} h={40} r={20} /><B w={110} h={26} /></View>
        <B w={44} h={44} r={12} />
      </View>
      <View style={{ alignItems: 'flex-end', marginTop: 20 }}><B w={190} h={30} /></View>
      <View style={{ flexDirection: 'row-reverse', alignItems: 'center', gap: 14, marginTop: 24 }}><B w={72} h={72} r={36} /><View style={{ gap: 8 }}><B w={150} h={18} /><B w={110} h={12} /></View></View>
      <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 28 }}>{[0,1,2,3,4,5,6].map(i => <B key={i} w={40} h={44} r={10} />)}</View>
      {[0,1,2].map(i => (
        <View key={i} style={{ marginTop: 26 }}>
          <View style={{ alignItems: 'flex-end' }}><B w={140} h={18} /></View>
          <View style={{ flexDirection: 'row-reverse', justifyContent: 'space-between', marginTop: 12 }}>{[0,1,2,3,4,5,6].map(j => <B key={j} w={32} h={32} r={16} />)}</View>
        </View>
      ))}
    </Animated.View>
  );
}
class Boundary extends Component {
  state = { err: '' };
  static getDerivedStateFromError(e) { return { err: String((e && (e.stack || e.message)) || e) }; }
  componentDidMount() { showFatal = err => this.setState({ err }); }
  render() {
    if (!this.state.err) return this.props.children;
    return (
      <View style={{ flex: 1, backgroundColor: C.bg, padding: 24, paddingTop: 60 }}>
        <Text style={{ color: C.moon, fontSize: 20, marginBottom: 10 }}>حصل خطأ في التطبيق</Text>
        <Text selectable style={{ color: C.ink2, fontSize: 12 }}>{this.state.err.slice(0, 1500)}</Text>
      </View>
    );
  }
}

function Root() {
  const nb = useNotebook();
  const [screen, setScreen] = useState('week');
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (screen !== 'week') { setScreen('week'); return true; }
      return false;
    });
    return () => sub.remove();
  }, [screen]);
  if (nb.phase === 'boot') {
    return <Skeleton />;
  }
  if (nb.phase === 'auth') return <AuthScreen />;
  return screen === 'settings' ? <SettingsScreen onBack={() => setScreen('week')} /> : <WeekScreen onSettings={() => setScreen('settings')} />;
}

export default function App() {
  // Fonts are also embedded natively (app.json), so they exist on the first frame; this only covers web and any miss.
  const [loaded, fontError] = useFonts({ Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, ArefRuqaa_700Bold });
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
    <Boundary>
      <View key={loaded ? 'f' : 'n'} style={{ flex: 1, backgroundColor: C.bg }}>
        <StatusBar style="light" backgroundColor={C.bg} />
        <NotebookProvider><Root /></NotebookProvider>
      </View>
    </Boundary>
    </GestureHandlerRootView>
  );
}
