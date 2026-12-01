import { useFonts, Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold } from '@expo-google-fonts/cairo';
import { ArefRuqaa_700Bold } from '@expo-google-fonts/aref-ruqaa';
import { StatusBar } from 'expo-status-bar';
import { useState } from 'react';
import { ActivityIndicator, BackHandler, I18nManager, Text, View } from 'react-native';
import { useEffect } from 'react';
import { NotebookProvider, useNotebook } from './src/controller.js';
import { C, FONT } from './src/core/theme.js';
import AuthScreen from './src/screens/AuthScreen.js';
import SettingsScreen from './src/screens/SettingsScreen.js';
import WeekScreen from './src/screens/WeekScreen.js';

I18nManager.allowRTL(false);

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
  const [loaded] = useFonts({ Cairo_400Regular, Cairo_600SemiBold, Cairo_700Bold, ArefRuqaa_700Bold });
  if (!loaded) return <View style={{ flex: 1, backgroundColor: C.bg }} />;
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, direction: 'rtl' }}>
      <StatusBar style="light" backgroundColor={C.bg} />
      <NotebookProvider><Root /></NotebookProvider>
    </View>
  );
}
