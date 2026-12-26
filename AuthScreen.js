import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Keyboard,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, APP_NAME } from './theme';
import { Button } from './ui';
import { sendCode, verifyCode } from './api';

// Steps: 'email' -> 'code' (signs in). If the person has no name yet,
// App shows this screen with step 'name' and onSaveName.
export default function AuthScreen({ needName = false, onSaveName }) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(needName ? 'name' : 'email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [kb, setKb] = useState(false);

  useEffect(() => {
    if (needName) setStep('name');
  }, [needName]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', () => setKb(true));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKb(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      setError(e.message || 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
      <View style={[styles.hero, { paddingTop: insets.top + (kb ? 16 : 48) }]}>
        {!kb && (
          <View style={styles.logo}>
            <Ionicons name="location" size={36} color={colors.black} />
          </View>
        )}
        <Text style={[styles.brand, kb && { fontSize: 32 }]}>{APP_NAME}</Text>
        <Text style={styles.tagline}>Get there. Your way.</Text>
      </View>

      <View style={[styles.card, { paddingBottom: insets.bottom + 20 }]}>
        {step === 'code' && (
          <Pressable onPress={() => { setStep('email'); setCode(''); setError(''); }} hitSlop={12} style={styles.back}>
            <Ionicons name="arrow-back" size={24} color={colors.black} />
          </Pressable>
        )}

        {step === 'email' && (
          <>
            <Text style={styles.title}>What's your email?</Text>
            <TextInput
              style={styles.input}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType="emailAddress"
              placeholder="you@example.com"
              placeholderTextColor={colors.muted}
              value={email}
              onChangeText={setEmail}
              autoFocus
            />
            <Text style={styles.fine}>We'll email you a code to sign in. No password needed.</Text>
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button
              title={busy ? 'Sending…' : 'Continue'}
              disabled={!validEmail || busy}
              onPress={() => run(async () => { await sendCode(email); setStep('code'); })}
            />
          </>
        )}

        {step === 'code' && (
          <>
            <Text style={styles.title}>Enter the code we emailed you</Text>
            <Text style={styles.sub}>Sent to {email.trim()}. Check spam if it's not there.</Text>
            <TextInput
              style={[styles.input, styles.codeInput]}
              keyboardType="number-pad"
              textContentType="oneTimeCode"
              placeholder="000000"
              placeholderTextColor={colors.muted}
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, ''))}
              maxLength={8}
              autoFocus
            />
            {error ? <Text style={styles.error}>{error}</Text> : <View style={{ height: 14 }} />}
            <Button
              title={busy ? 'Checking…' : 'Verify'}
              disabled={code.length < 6 || busy}
              onPress={() => run(() => verifyCode(email, code))}
            />
            <Pressable onPress={() => run(() => sendCode(email))} style={styles.resend} disabled={busy}>
              <Text style={styles.resendText}>Send a new code</Text>
            </Pressable>
          </>
        )}

        {step === 'name' && (
          <>
            <Text style={styles.title}>What should we call you?</Text>
            <TextInput
              style={[styles.input, { marginBottom: 14 }]}
              placeholder="First name"
              placeholderTextColor={colors.muted}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoFocus
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button
              title={busy ? 'Saving…' : 'Get started'}
              disabled={name.trim().length < 2 || busy}
              onPress={() => run(() => onSaveName(name.trim()))}
            />
          </>
        )}
        {busy ? <ActivityIndicator style={{ marginTop: 12 }} color={colors.black} /> : null}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.black },
  hero: { flex: 1, paddingHorizontal: 28, paddingBottom: 20, overflow: 'hidden' },
  logo: {
    width: 68,
    height: 68,
    borderRadius: 18,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  brand: { color: colors.white, fontSize: 44, fontWeight: '800', letterSpacing: -1 },
  tagline: { color: colors.yellow, fontSize: 18, fontWeight: '600', marginTop: 6 },
  card: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 28,
  },
  back: { marginBottom: 12 },
  title: { fontSize: 24, fontWeight: '800', color: colors.black, marginBottom: 14 },
  sub: { fontSize: 15, color: colors.gray, marginTop: -6, marginBottom: 14 },
  input: {
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    fontSize: 18,
    color: colors.black,
  },
  codeInput: { fontSize: 28, letterSpacing: 10, fontWeight: '700', textAlign: 'center' },
  fine: { fontSize: 13, color: colors.gray, marginVertical: 14 },
  error: { color: colors.danger, fontSize: 14, marginVertical: 10 },
  resend: { alignSelf: 'center', paddingVertical: 14 },
  resendText: { fontSize: 15, fontWeight: '600', color: colors.black, textDecorationLine: 'underline' },
});
