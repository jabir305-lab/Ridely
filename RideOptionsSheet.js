import React from 'react';
import { View, Text, StyleSheet, Pressable, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, type } from './theme';
import { Sheet, Button, select } from './ui';
import { RIDE_TYPES, formatPrice } from './api';

function arrivalTime(minutes) {
  const d = new Date(Date.now() + minutes * 60000);
  return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export default function RideOptionsSheet({ quotes, selected, onSelect, onConfirm, destTitle, busy, error }) {
  const type_ = RIDE_TYPES.find((t) => t.id === selected) || RIDE_TYPES[0];
  const q = quotes && quotes[selected];
  const any = quotes && quotes.standard;

  return (
    <Sheet>
      <View style={styles.header}>
        <Text style={styles.title}>Choose a ride</Text>
        {any ? (
          <Text style={styles.sub} numberOfLines={1}>
            {any.miles.toFixed(1)} mi · {destTitle}
          </Text>
        ) : null}
      </View>

      {!quotes ? (
        <ActivityIndicator color={colors.black} style={{ marginVertical: 40 }} />
      ) : (
        RIDE_TYPES.map((t) => {
          const active = t.id === selected;
          const tq = quotes[t.id];
          return (
            <Pressable
              key={t.id}
              onPress={() => {
                select();
                onSelect(t.id);
              }}
              style={[styles.option, active && styles.optionActive]}
            >
              <View style={[styles.carBox, t.id === 'black' && styles.carBoxDark]}>
                <Ionicons name={t.icon} size={28} color={t.id === 'black' ? colors.yellow : colors.black} />
              </View>
              <View style={{ flex: 1 }}>
                <View style={styles.nameRow}>
                  <Text style={styles.optName}>{t.name}</Text>
                  <View style={styles.seats}>
                    <Ionicons name="person" size={11} color={colors.gray} />
                    <Text style={styles.seatsText}>{t.seats}</Text>
                  </View>
                </View>
                <Text style={styles.optSub} numberOfLines={1}>
                  {tq ? `Drop-off ${arrivalTime(tq.minutes + 5)}` : t.tagline}
                </Text>
              </View>
              <Text style={[styles.price, active && { color: colors.black }]}>{tq ? formatPrice(tq.fare) : '—'}</Text>
            </Pressable>
          );
        })
      )}

      {q ? (
        <View style={styles.split}>
          <Ionicons name="heart" size={14} color={colors.black} />
          <Text style={styles.splitText}>
            <Text style={styles.bold}>{formatPrice(q.driverPay)}</Text> goes to your driver ·{' '}
            <Text style={styles.bold}>{formatPrice(q.fee)}</Text> to Ridely
          </Text>
        </View>
      ) : null}

      <View style={styles.payRow}>
        <Ionicons name="card-outline" size={18} color={colors.gray} />
        <Text style={styles.payText}>Card payments coming soon</Text>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button
        title={busy ? 'Requesting…' : `Choose ${type_.name}`}
        variant="dark"
        disabled={!q || busy}
        onPress={onConfirm}
      />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { marginBottom: 12 },
  title: { ...type.title, color: colors.black },
  sub: { fontSize: 14, color: colors.gray, marginTop: 2 },
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: radius.md,
    borderWidth: 2,
    borderColor: 'transparent',
    marginBottom: 6,
  },
  optionActive: { borderColor: colors.black, backgroundColor: colors.yellowSoft },
  carBox: {
    width: 60,
    height: 48,
    borderRadius: 14,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  carBoxDark: { backgroundColor: colors.black },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  optName: { ...type.headline, color: colors.black },
  seats: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  seatsText: { fontSize: 13, color: colors.gray, fontWeight: '600' },
  optSub: { fontSize: 13, color: colors.gray, marginTop: 3 },
  price: { fontSize: 18, fontWeight: '800', color: colors.ink, marginLeft: 8, letterSpacing: -0.3 },
  split: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    marginTop: 4,
  },
  splitText: { fontSize: 13, color: colors.ink, flex: 1 },
  bold: { fontWeight: '800' },
  payRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 14 },
  payText: { fontSize: 14, fontWeight: '600', color: colors.gray },
  error: { color: colors.danger, fontSize: 14, marginBottom: 10, textAlign: 'center' },
});
