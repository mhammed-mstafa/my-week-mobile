import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useNotebook } from '../controller.js';
import { LIMITS } from '../core/config.js';
import { C, FONT } from '../core/theme.js';
import Moon from '../ui/Moon.js';

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/;
export const formError = ({ registering, name, email, password }) => {
  if (registering && !name) return 'اكتب اسمك';
  if (!(email.length <= LIMITS.MAX_EMAIL && EMAIL_RE.test(email))) return 'اكتب إيميلًا صحيحًا';
  if (!password) return 'اكتب كلمة المرور';
  if (registering && password.length < LIMITS.PASSWORD_MIN) return 'كلمة المرور ٨ أحرف على الأقل';
  return '';
};

const input = { backgroundColor: C.paper, borderWidth: 1, borderColor: C.ruleStrong, borderRadius: 12, color: C.ink, fontFamily: FONT.body, fontSize: 16, paddingHorizontal: 14, paddingVertical: 11, textAlign: 'right' };

export default function AuthScreen() {
  const nb = useNotebook();
  const [registering, setRegistering] = useState(false);
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const shown = error || nb.authError;
  async function submit() {
    const e = email.trim();
    const bad = formError({ registering, name: name.trim(), email: e, password });
    if (bad) return setError(bad);
    setError(''); setBusy(true);
    try { await (registering ? nb.signUp(name.trim(), e, password) : nb.signIn(e, password)); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }} keyboardShouldPersistTaps="handled">
        <View style={{ alignItems: 'center', marginBottom: 24 }}>
          <Moon fraction={0.62} size={92} />
          <Text style={{ color: C.ink, fontFamily: FONT.hand, fontSize: 38, marginTop: 8 }}>أسبوعي</Text>
          <Text style={{ color: C.ink2, fontFamily: FONT.body, marginTop: 2 }}>دفتر تحت ضوء القمر</Text>
        </View>
        {registering && <TextInput style={[input, { marginBottom: 10 }]} placeholder="الاسم" placeholderTextColor={C.ink2} value={name} onChangeText={setName} maxLength={LIMITS.MAX_USER_NAME} />}
        <TextInput style={[input, { marginBottom: 10 }]} placeholder="الإيميل" placeholderTextColor={C.ink2} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
        <TextInput style={[input, { marginBottom: 10 }]} placeholder="كلمة المرور" placeholderTextColor={C.ink2} value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" onSubmitEditing={submit} />
        {!!shown && <Text style={{ color: C.danger, fontFamily: FONT.body, marginBottom: 10, textAlign: 'right' }}>{shown}</Text>}
        <Pressable onPress={submit} disabled={busy} style={({ pressed }) => ({ backgroundColor: C.moon, borderRadius: 12, paddingVertical: 13, alignItems: 'center', opacity: pressed || busy ? 0.7 : 1 })}>
          {busy ? <ActivityIndicator color={C.moonInk} /> : <Text style={{ color: C.moonInk, fontFamily: FONT.bold, fontSize: 17 }}>{registering ? 'إنشاء حساب' : 'تسجيل الدخول'}</Text>}
        </Pressable>
        <Pressable onPress={() => { setRegistering(!registering); setError(''); }} style={{ padding: 14, alignItems: 'center' }}>
          <Text style={{ color: C.moon, fontFamily: FONT.body }}>{registering ? 'عندي حساب بالفعل' : 'ما عندي حساب، أنشئ واحدًا'}</Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
