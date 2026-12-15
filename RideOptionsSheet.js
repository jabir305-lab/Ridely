import React from 'react';
import { View, Text, StyleSheet, Pressable, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from './theme';
import { Sheet, Button } from './ui';
import { RIDE_TYPES, priceFor, formatPrice } from './api';

export default function RideOptionsSheet({ estimate, selected, onSelect, onConfirm, destTitle }) {
  const type = RIDE_TYPES.find((t) => t.id === selected) || RIDE_TYPES[0];

  return (
    <Sheet>
      <Text style={styles.title}>Choose a ride</Text>
      <Text style={styles.sub} numberOfLines={1}>
        {estimate.miles.toFixed(1)} mi · about {estimate.minutes} min to {destTitle}
      </Text>

      {RIDE_TYPES.map((t) => {
        const active = t.id === selected;
        const premium = t.id === 'black';
        return (
          <Pressable key={t.id} onPress={() => onSelect(t.id)} style={[styles.option, active && styles.optionActive]}>
            <View style={[styles.carBox, premium && { backgroundColor: colors.black }]}>
              <Ionicons name={t.icon} size={26} color={premium ? colors.yellow : colors.black} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={styles.nameRow}>
                <Text style={styles.optName}>{t.name}</Text>
                <Ionicons name="person" size={12} color={colors.gray} style={{ marginLeft: 8 }} />
                <Text style={styles.seats}>{t.seats}</Text>
              </View>
              <Text style={styles.optSub} numberOfLines={1}>
                {t.eta} min away · {t.tagline}
              </Text>
            </View>
            <Text style={styles.price}>{formatPrice(priceFor(t, estimate))}</Text>
          </Pressable>
        );
      })}

      <Pressable
        style={styles.payRow}
        onPress={() =>
          Alert.alert('Payment', 'Demo card on file. Connect Stripe to take real payments (see README).')
        }
      >
        <Ionicons name="card" size={20} color={colors.black} />
        <Text style={styles.payText}>Card •••• 4242</Text>
        <Ionicons name="chevron-forward" size={16} color={colors.muted} />
      </Pressable>

      <Button title={`Confirm ${type.name}`} onPress={onConfirm} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 22, fontWeight: '800', color: colors.black, textAlign: 'center' },
  sub: { fontSize: 14, color: colors.gray, textAlign: 'center', marginTop: 4, marginBottom: 12 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    marginBottom: 6,
  },
  optionActive: { borderColor: colors.black, backgroundColor: colors.yellowSoft },
  carBox: {
    width: 54,
    height: 44,
    borderRadius: radius.sm,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  nameRow: { flexDirection: 'row', alignItems: 'center' },
  optName: { fontSize: 17, fontWeight: '700', color: colors.black },
  seats: { fontSize: 13, color: colors.gray, marginLeft: 2 },
  optSub: { fontSize: 13, color: colors.gray, marginTop: 2 },
  price: { fontSize: 17, fontWeight: '800', color: colors.black, marginLeft: 8 },
  payRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginTop: 4,
    marginBottom: 10,
  },
  payText: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.black, marginLeft: 12 },
});
