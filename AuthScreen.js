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
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, APP_NAME, glass } from './theme';
import { Button, GlassBackground, GlassCard } from './ui';
import { signIn, signUp } from './api';
import { pickPhoto, Avatar } from './photos';

// mode: 'signin' | 'signup'. If the person has no name yet, App shows
// this screen with needName and onSaveName.
export default function AuthScreen({ needName = false, onSaveName }) {
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState('signup');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [name, setName] = useState('');
  const [photo, setPhoto] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [kb, setKb] = useState(false);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', () => setKb(true));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKb(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
  const validPw = password.length >= 6;

  const run = async (fn) => {
    setBusy(true);
    setError('');
    try {
      await fn();
    } catch (e) {
      let msg = e.message || 'Something went wrong. Try again.';
      if (/invalid login credentials/i.test(msg)) msg = 'Wrong email or password.';
      if (/already registered|already exists/i.test(msg)) msg = 'That email already has an account. Tap "Sign in" below.';
      setError(msg);
    } finally {
      setBusy(false);
    }
  };

  const isSignup = mode === 'signup';

  return (
    <GlassBackground style={{ flex: 1 }}>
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

      <GlassCard style={[styles.card, { marginBottom: insets.bottom + 12 }]}>
        {needName ? (
          <>
            <Text style={styles.title}>Set up your profile</Text>
            <Pressable
              onPress={async () => {
                const p = await pickPhoto({ square: true, selfie: true });
                if (p) setPhoto(p);
              }}
              style={styles.photoRow}
            >
              <Avatar uri={photo && photo.uri} name={name || '+'} size={64} />
              <Text style={styles.photoText}>{photo ? 'Change photo' : 'Add a profile photo'}</Text>
              <Text style={styles.optional}>Optional</Text>
            </Pressable>
            <TextInput
              style={[styles.input, { marginBottom: 14 }]}
              placeholder="First name"
              placeholderTextColor={glass.darkSub}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              textContentType="givenName"
              autoFocus
            />
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Button
              title={busy ? 'Saving…' : 'Get started'}
              disabled={name.trim().length < 2 || busy}
              onPress={() => run(() => onSaveName(name.trim(), photo))}
            />
          </>
        ) : (
          <>
            <Text style={styles.title}>{isSignup ? 'Create your account' : 'Welcome back'}</Text>
            <TextInput
              style={styles.input}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="email"
              textContentType={isSignup ? 'username' : 'emailAddress'}
              placeholder="Email"
              placeholderTextColor={glass.darkSub}
              value={email}
              onChangeText={setEmail}
              returnKeyType="next"
            />
            <View style={styles.pwRow}>
              <TextInput
                style={[styles.input, { flex: 1, marginBottom: 0 }]}
                secureTextEntry={!showPw}
                autoCapitalize="none"
                autoCorrect={false}
                textContentType={isSignup ? 'newPassword' : 'password'}
                autoComplete={isSignup ? 'password-new' : 'password'}
                placeholder={isSignup ? 'Password (6+ characters)' : 'Password'}
                placeholderTextColor={glass.darkSub}
                value={password}
                onChangeText={setPassword}
              />
              <Pressable onPress={() => setShowPw((v) => !v)} hitSlop={10} style={styles.eye}>
                <Ionicons name={showPw ? 'eye-off' : 'eye'} size={22} color={glass.darkSub} />
              </Pressable>
            </View>
            {error ? <Text style={styles.error}>{error}</Text> : <View style={{ height: 16 }} />}
            <Button
              title={busy ? 'Please wait…' : isSignup ? 'Create account' : 'Sign in'}
              disabled={!validEmail || !validPw || busy}
              onPress={() => run(() => (isSignup ? signUp(email, password) : signIn(email, password)))}
            />
            <Pressable
              onPress={() => {
                setMode(isSignup ? 'signin' : 'signup');
                setError('');
              }}
              style={styles.switch}
            >
              <Text style={styles.switchText}>
                {isSignup ? 'Already have an account? ' : 'New to Ridely? '}
                <Text style={styles.switchLink}>{isSignup ? 'Sign in' : 'Create an account'}</Text>
              </Text>
            </Pressable>
            {!isSignup && (
              <Pressable
                onPress={() =>
                  Alert.alert('Forgot password?', 'Password reset by email is coming soon. For now, contact Ridely support.')
                }
                style={{ alignSelf: 'center' }}
              >
                <Text style={styles.forgot}>Forgot password?</Text>
              </Pressable>
            )}
          </>
        )}
        {busy ? <ActivityIndicator style={{ marginTop: 12 }} color={colors.yellow} /> : null}
      </GlassCard>
    </KeyboardAvoidingView>
    </GlassBackground>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1 },
  hero: { flex: 1, paddingHorizontal: 28, paddingBottom: 20, overflow: 'hidden', justifyContent: 'flex-end' },
  logo: {
    width: 72,
    height: 72,
    borderRadius: 22,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    shadowColor: colors.yellow,
    shadowOpacity: 0.6,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 0 },
  },
  brand: { color: colors.white, fontSize: 52, fontWeight: '800', letterSpacing: -2 },
  tagline: { color: colors.yellow, fontSize: 20, fontWeight: '700', marginTop: 4, letterSpacing: -0.3 },
  card: { marginHorizontal: 12, paddingHorizontal: 22, paddingTop: 26, paddingBottom: 20 },
  title: { fontSize: 26, fontWeight: '800', color: glass.darkText, marginBottom: 16, letterSpacing: -0.5 },
  input: {
    height: 56,
    borderRadius: radius.md,
    backgroundColor: glass.darkInput,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    paddingHorizontal: 16,
    fontSize: 17,
    color: glass.darkText,
    marginBottom: 10,
  },
  pwRow: { flexDirection: 'row', alignItems: 'center' },
  eye: { position: 'absolute', right: 16 },
  error: { color: '#FF8A80', fontSize: 14, marginVertical: 10 },
  switch: { alignSelf: 'center', paddingVertical: 14 },
  switchText: { fontSize: 15, color: glass.darkSub },
  switchLink: { color: glass.darkText, fontWeight: '700', textDecorationLine: 'underline' },
  photoRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
  photoText: { fontSize: 16, fontWeight: '700', color: glass.darkText, marginLeft: 14, flex: 1, textDecorationLine: 'underline' },
  optional: { fontSize: 13, color: glass.darkSub },
  forgot: { fontSize: 14, color: glass.darkSub, paddingBottom: 4 },
});
