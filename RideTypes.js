import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, Switch, Alert, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from './theme';
import { RIDE_TYPES } from './api';
import { requestRideTypes, setEnabledTypes } from './api';

const NEEDS = {
  standard: 'Any approved 4-door car.',
  xl: 'A vehicle with 6 or more passenger seats, like an SUV or minivan.',
  black: 'A newer luxury car with a black exterior and black interior.',
};
const PAY = { standard: 'Standard pay', xl: 'Earn 35% more per trip', black: 'Earn 80% more per trip' };

export default function RideTypes({ profile, onChanged, onClose }) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(null);
  const approved = profile.approved_types || ['standard'];
  const enabled = profile.enabled_types || ['standard'];
  const requested = profile.requested_types || [];

  const toggle = async (id, on) => {
    const next = on ? [...new Set([...enabled, id])] : enabled.filter((t) => t !== id);
    if (next.length === 0) {
      Alert.alert('Keep one on', 'You need at least one ride type turned on to get requests.');
      return;
    }
    setBusy(id);
    try {
      onChanged(await setEnabledTypes(next));
    } catch (e) {
      Alert.alert('Could not update', e.message);
    } finally {
      setBusy(null);
    }
  };

  const ask = (t) =>
    Alert.alert(`Request ${t.name}?`, `${NEEDS[t.id]}\n\nWe'll review your car before turning it on.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Request',
        onPress: async () => {
          setBusy(t.id);
          try {
            onChanged(await requestRideTypes([t.id]));
          } catch (e) {
            Alert.alert('Could not send request', e.message);
          } finally {
            setBusy(null);
          }
        },
      },
    ]);

  return (
    <View style={styles.wrap}>
      <View style={[styles.head, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={onClose} hitSlop={12}>
          <Ionicons name="arrow-back" size={26} color={colors.black} />
        </Pressable>
        <Text style={styles.headTitle}>Ride types</Text>
        <View style={{ width: 26 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 30 }}>
        <Text style={styles.intro}>Choose which requests you want to get. Turn types off any time, for example to take only XL rides on a busy night.</Text>
        {RIDE_TYPES.map((t) => {
          const isApproved = approved.includes(t.id);
          const isOn = enabled.includes(t.id);
          const isRequested = requested.includes(t.id);
          const premium = t.id === 'black';
          return (
            <View key={t.id} style={[styles.card, isApproved && isOn && styles.cardOn]}>
              <View style={[styles.icon, premium && { backgroundColor: colors.black }]}>
                <Ionicons name={t.icon} size={24} color={premium ? colors.yellow : colors.black} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{t.name}</Text>
                <Text style={styles.pay}>{PAY[t.id]}</Text>
                {!isApproved && <Text style={styles.need}>{NEEDS[t.id]}</Text>}
              </View>
              {isApproved ? (
                <Switch
                  value={isOn}
                  disabled={busy === t.id}
                  onValueChange={(v) => toggle(t.id, v)}
                  trackColor={{ true: colors.black, false: colors.border }}
                  thumbColor={isOn ? colors.yellow : colors.white}
                  ios_backgroundColor={colors.border}
                />
              ) : isRequested ? (
                <View style={styles.pending}>
                  <Text style={styles.pendingText}>In review</Text>
                </View>
              ) : (
                <Pressable onPress={() => ask(t)} disabled={busy === t.id} style={styles.requestBtn}>
                  <Text style={styles.requestText}>{busy === t.id ? '…' : 'Request'}</Text>
                </Pressable>
              )}
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.white, zIndex: 30 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headTitle: { fontSize: 18, fontWeight: '700', color: colors.black },
  intro: { fontSize: 15, color: colors.gray, lineHeight: 21, marginBottom: 16 },
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: colors.border,
    marginBottom: 12,
  },
  cardOn: { borderColor: colors.black, backgroundColor: colors.yellowSoft },
  icon: { width: 50, height: 42, borderRadius: radius.sm, backgroundColor: colors.yellow, alignItems: 'center', justifyContent: 'center' },
  name: { fontSize: 17, fontWeight: '800', color: colors.black },
  pay: { fontSize: 13, color: colors.ink, marginTop: 2 },
  need: { fontSize: 12, color: colors.gray, marginTop: 4, lineHeight: 16 },
  pending: { backgroundColor: colors.surface, borderRadius: 99, paddingHorizontal: 12, paddingVertical: 7 },
  pendingText: { fontSize: 13, fontWeight: '700', color: colors.gray },
  requestBtn: { backgroundColor: colors.black, borderRadius: 99, paddingHorizontal: 14, paddingVertical: 8 },
  requestText: { color: colors.yellow, fontWeight: '800', fontSize: 14 },
});
