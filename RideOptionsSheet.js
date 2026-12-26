import React from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from './theme';
import { Sheet, Button } from './ui';
import { RIDE_TYPES, formatPrice } from './api';

export default function RideOptionsSheet({ quotes, selected, onSelect, onConfirm, destTitle, busy, error }) {
  const type = RIDE_TYPES.find((t) => t.id === selected) || RIDE_TYPES[0];
  const q = quotes && quotes[selected];
  const any = quotes && quotes.standard;

  return (
    <Sheet>
      <Text style={styles.title}>Choose a ride</Text>
      <Text style={styles.sub} numberOfLines={1}>
        {any ? `${any.miles.toFixed(1)} mi · about ${any.minutes} min to ${destTitle}` : `To ${destTitle}`}
      </Text>

      {!quotes ? (
        <ActivityIndicator color={colors.black} style={{ marginVertical: 30 }} />
      ) : (
        RIDE_TYPES.map((t) => {
          const active = t.id === selected;
          const premium = t.id === 'black';
          const tq = quotes[t.id];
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
                  {t.tagline}
                </Text>
              </View>
              <Text style={styles.price}>{tq ? formatPrice(tq.fare) : '—'}</Text>
            </Pressable>
          );
        })
      )}

      {q ? (
        <View style={styles.split}>
          <Ionicons name="heart" size={16} color={colors.black} />
          <Text style={styles.splitText}>
            Your driver earns <Text style={styles.bold}>{formatPrice(q.driverPay)}</Text> · Ridely keeps{' '}
            <Text style={styles.bold}>{formatPrice(q.fee)}</Text>
          </Text>
        </View>
      ) : null}

      <View style={styles.payRow}>
        <Ionicons name="card-outline" size={20} color={colors.black} />
        <Text style={styles.payText}>Card payments are coming soon</Text>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button title={busy ? 'Requesting…' : `Request ${type.name}`} disabled={!q || busy} onPress={onConfirm} />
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
  split: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.yellowSoft,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginTop: 2,
  },
  splitText: { fontSize: 14, color: colors.ink, marginLeft: 8, flex: 1 },
  bold: { fontWeight: '800' },
  payRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: 6,
  },
  payText: { flex: 1, fontSize: 15, fontWeight: '600', color: colors.gray, marginLeft: 12 },
  error: { color: colors.danger, fontSize: 14, marginBottom: 10, textAlign: 'center' },
});
