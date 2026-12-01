import { useFonts, Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold } from '@expo-google-fonts/cairo';
import { ArefRuqaa_700Bold } from '@expo-google-fonts/aref-ruqaa';
import { StatusBar } from 'expo-status-bar';
import { Component, useState } from 'react';
import { ActivityIndicator, BackHandler, I18nManager, Text, View } from 'react-native';
import { useEffect } from 'react';
import { NotebookProvider, useNotebook } from './src/controller.js';
import { C, FONT } from './src/core/theme.js';
import AuthScreen from './src/screens/AuthScreen.js';
import SettingsScreen from './src/screens/SettingsScreen.js';
import WeekScreen from './src/screens/WeekScreen.js';

I18nManager.allowRTL(false);

// A startup crash used to leave a black screen. Now any error is printed on screen so it can be read and reported.
let showFatal = null;
if (global.ErrorUtils) {
  const prev = global.ErrorUtils.getGlobalHandler && global.ErrorUtils.getGlobalHandler();
  global.ErrorUtils.setGlobalHandler((e, fatal) => { try { showFatal && showFatal(String((e && (e.stack || e.message)) || e)); } catch (_) {} if (prev) prev(e, fatal); });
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
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={C.moon} size="large" /><Text style={{ color: C.ink2, fontFamily: FONT.body, marginTop: 12 }}>جارٍ فتح دفترك…</Text></View>;
  }
  if (nb.phase === 'auth') return <AuthScreen />;
  return screen === 'settings' ? <SettingsScreen onBack={() => setScreen('week')} /> : <WeekScreen onSettings={() => setScreen('settings')} />;
}

export default function App() {
  // Fonts are also embedded natively (app.json), so they exist on the first frame; this only covers web and any miss.
  const [loaded, fontError] = useFonts({ Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, ArefRuqaa_700Bold });
  return (
    <Boundary>
      <View key={loaded ? 'f' : 'n'} style={{ flex: 1, backgroundColor: C.bg, direction: 'rtl' }}>
        <StatusBar style="light" backgroundColor={C.bg} />
        <NotebookProvider><Root /></NotebookProvider>
      </View>
    </Boundary>
  );
}
