import { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { useNotebook } from '../controller.js';
import { LIMITS } from '../core/config.js';
import { C, FONT, T } from '../core/theme.js';
import Logo from '../ui/Logo.js';
import { Backdrop, SignFooter } from '../ui/chrome.js';

const EMAIL_RE = /^[^\s@]{1,64}@[^\s@.]+(\.[^\s@.]+)+$/;
export const formError = ({ registering, name, email, password }) => {
  if (registering && !name) return 'اكتب اسمك';
  if (!(email.length <= LIMITS.MAX_EMAIL && EMAIL_RE.test(email))) return 'اكتب إيميلًا صحيحًا';
  if (!password) return 'اكتب كلمة المرور';
  if (registering && password.length < LIMITS.PASSWORD_MIN) return 'كلمة المرور ٨ أحرف على الأقل';
  return '';
};

function Field({ label, focusKey, focus, setFocus, ltr, ...p }) {
  return (
    <View style={{ gap: 4 }}>
      <Text style={{ color: C.ink2, fontFamily: FONT.body, fontSize: 13 }}>{label}</Text>
      <TextInput {...p} onFocus={() => setFocus(focusKey)} onBlur={() => setFocus('')} placeholderTextColor={C.ink2}
        style={{ height: 46, borderRadius: 10, borderWidth: 1, borderColor: focus === focusKey ? C.moon : C.ruleStrong, backgroundColor: C.wash, paddingHorizontal: 12,
          fontFamily: FONT.body, fontSize: 16, color: C.ink, textAlign: ltr ? 'left' : 'right', writingDirection: ltr ? 'ltr' : 'rtl', outlineStyle: 'none' }} />
    </View>
  );
}

export default function AuthScreen() {
  const nb = useNotebook();
  const [registering, setRegistering] = useState(false);
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [password, setPassword] = useState('');
  const [error, setError] = useState(''), [busy, setBusy] = useState(false), [focus, setFocus] = useState('');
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
  const fp = { focus, setFocus };
  return (
    <View style={{ flex: 1 }}>
      <Backdrop />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ flexGrow: 1 }} keyboardShouldPersistTaps="handled">
          <View style={{ flex: 1, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 24, alignItems: 'center' }}>
            <View style={{ width: '100%', maxWidth: 380, gap: 12 }}>
              <View style={{ alignItems: 'center' }}><Logo size={72} /></View>
              <Text style={{ marginTop: 4, textAlign: 'center', color: C.ink, fontFamily: FONT.hand, fontSize: 28, lineHeight: 36 }}>{registering ? 'إنشاء حساب' : 'تسجيل الدخول'}</Text>
              <Text style={{ marginTop: -6, marginBottom: 8, textAlign: 'center', color: C.ink2, fontFamily: FONT.body, fontSize: 13 }}>أسبوعي — دفتر العادات والبدايات</Text>
              {registering && <Field label="الاسم" focusKey="n" value={name} onChangeText={setName} maxLength={LIMITS.MAX_USER_NAME} autoComplete="name" {...fp} />}
              <Field label="الإيميل" focusKey="e" ltr value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" {...fp} />
              <Field label="كلمة المرور" focusKey="p" ltr value={password} onChangeText={setPassword} secureTextEntry autoCapitalize="none" onSubmitEditing={submit} {...fp} />
              {registering && <Text style={{ marginTop: -4, color: C.ink2, fontFamily: FONT.body, fontSize: 12 }}>٨ أحرف على الأقل.</Text>}
              {!!shown && (
                <View style={{ paddingVertical: 9, paddingHorizontal: 12, borderRadius: 10, backgroundColor: T.alertBg, borderWidth: 1, borderColor: T.alertBorder }}>
                  <Text style={{ color: C.ink, fontFamily: FONT.body, fontSize: 14 }}>{shown}</Text>
                </View>
              )}
              <Pressable onPress={submit} disabled={busy} style={({ pressed }) => ({ marginTop: 4, height: 44, borderRadius: 10, backgroundColor: C.moon, alignItems: 'center', justifyContent: 'center', opacity: pressed || busy ? 0.75 : 1 })}>
                {busy ? <ActivityIndicator color={C.moonInk} /> : <Text style={{ color: C.moonInk, fontFamily: FONT.bold, fontSize: 16 }}>{registering ? 'إنشاء الحساب' : 'تسجيل الدخول'}</Text>}
              </Pressable>
              <Pressable onPress={() => { setRegistering(!registering); setError(''); }} style={{ minHeight: 44, padding: 8, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: C.moon, fontFamily: FONT.semi, fontSize: 16 }}>{registering ? 'لدي حساب بالفعل' : 'إنشاء حساب جديد'}</Text>
              </Pressable>
            </View>
          </View>
          <SignFooter style={{ marginHorizontal: 0, marginTop: 32, paddingBottom: 16 }} />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
