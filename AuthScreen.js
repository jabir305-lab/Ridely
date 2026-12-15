import React, { useState } from 'react';
import { View, Text, TextInput, StyleSheet, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, APP_NAME } from './theme';
import { Button } from './ui';

export default function AuthScreen({ onDone }) {
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const digits = phone.replace(/\D/g, '');

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.wrap}>
      <View style={[styles.hero, { paddingTop: insets.top + 48 }]}>
        <View style={styles.logo}>
          <Ionicons name="location" size={36} color={colors.black} />
        </View>
        <Text style={styles.brand}>{APP_NAME}</Text>
        <Text style={styles.tagline}>Get there. Your way.</Text>
      </View>

      <View style={[styles.card, { paddingBottom: insets.bottom + 20 }]}>
        {step !== 'phone' && (
          <Pressable onPress={() => setStep(step === 'code' ? 'phone' : 'code')} hitSlop={12} style={styles.back}>
            <Ionicons name="arrow-back" size={24} color={colors.black} />
          </Pressable>
        )}

        {step === 'phone' && (
          <>
            <Text style={styles.title}>What's your phone number?</Text>
            <View style={styles.row}>
              <View style={styles.cc}>
                <Text style={styles.ccText}>🇺🇸 +1</Text>
              </View>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                keyboardType="phone-pad"
                placeholder="(206) 555-0123"
                placeholderTextColor={colors.muted}
                value={phone}
                onChangeText={setPhone}
                maxLength={14}
                autoFocus
              />
            </View>
            <Text style={styles.fine}>We'll text you a code to confirm your number.</Text>
            <Button title="Continue" disabled={digits.length < 10} onPress={() => setStep('code')} />
          </>
        )}

        {step === 'code' && (
          <>
            <Text style={styles.title}>Enter the 4-digit code</Text>
            <Text style={styles.sub}>Sent to +1 {phone}</Text>
            <TextInput
              style={[styles.input, styles.codeInput]}
              keyboardType="number-pad"
              placeholder="0000"
              placeholderTextColor={colors.muted}
              value={code}
              onChangeText={(t) => setCode(t.replace(/\D/g, ''))}
              maxLength={4}
              autoFocus
            />
            <Text style={styles.fine}>Demo mode: any 4 digits will work.</Text>
            <Button title="Verify" disabled={code.length !== 4} onPress={() => setStep('name')} />
          </>
        )}

        {step === 'name' && (
          <>
            <Text style={styles.title}>What should drivers call you?</Text>
            <TextInput
              style={[styles.input, { marginBottom: 20 }]}
              placeholder="First name"
              placeholderTextColor={colors.muted}
              value={name}
              onChangeText={setName}
              autoCapitalize="words"
              autoFocus
            />
            <Button
              title="Get started"
              disabled={name.trim().length < 2}
              onPress={() => onDone({ name: name.trim(), phone: '+1 ' + phone })}
            />
          </>
        )}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.black },
  hero: { flex: 1, paddingHorizontal: 28 },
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
  title: { fontSize: 24, fontWeight: '800', color: colors.black, marginBottom: 16 },
  sub: { fontSize: 15, color: colors.gray, marginTop: -8, marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center' },
  cc: {
    height: 56,
    paddingHorizontal: 14,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    marginRight: 10,
  },
  ccText: { fontSize: 17, fontWeight: '600', color: colors.black },
  input: {
    height: 56,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    fontSize: 18,
    color: colors.black,
  },
  codeInput: { fontSize: 28, letterSpacing: 12, fontWeight: '700', textAlign: 'center' },
  fine: { fontSize: 13, color: colors.gray, marginVertical: 14 },
});
