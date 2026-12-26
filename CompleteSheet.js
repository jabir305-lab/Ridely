import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from './theme';
import { Sheet, Button } from './ui';
import { formatPrice } from './api';

const TIPS = [0, 2, 5, 10];

export default function CompleteSheet({ driver, fare, destTitle, onDone }) {
  const [rating, setRating] = useState(5);
  const [tip, setTip] = useState(0);
  const first = (driver.name || 'your driver').split(' ')[0];

  return (
    <Sheet>
      <View style={styles.center}>
        <View style={styles.check}>
          <Ionicons name="checkmark" size={30} color={colors.black} />
        </View>
        <Text style={styles.title}>You've arrived</Text>
        <Text style={styles.sub} numberOfLines={1}>
          {destTitle}
        </Text>
      </View>

      <View style={styles.fareRow}>
        <Text style={styles.fareLabel}>Total</Text>
        <Text style={styles.fare}>{formatPrice(fare + tip)}</Text>
      </View>

      <Text style={styles.section}>How was your ride with {first}?</Text>
      <View style={styles.stars}>
        {[1, 2, 3, 4, 5].map((n) => (
          <Pressable key={n} onPress={() => setRating(n)} hitSlop={6}>
            <Ionicons
              name={n <= rating ? 'star' : 'star-outline'}
              size={36}
              color={n <= rating ? colors.yellowDark : colors.muted}
              style={{ marginHorizontal: 6 }}
            />
          </Pressable>
        ))}
      </View>

      <Text style={styles.section}>Add a tip</Text>
      <View style={styles.tips}>
        {TIPS.map((t) => {
          const active = t === tip;
          return (
            <Pressable key={t} onPress={() => setTip(t)} style={[styles.tip, active && styles.tipActive]}>
              <Text style={[styles.tipText, active && { color: colors.yellow }]}>{t === 0 ? 'No tip' : '$' + t}</Text>
            </Pressable>
          );
        })}
      </View>

      <Button title="Done" onPress={() => onDone({ rating, tip })} />
    </Sheet>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', marginBottom: 12 },
  check: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  title: { fontSize: 22, fontWeight: '800', color: colors.black },
  sub: { fontSize: 15, color: colors.gray, marginTop: 4 },
  fareRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.black,
    borderRadius: radius.md,
    paddingHorizontal: 18,
    paddingVertical: 14,
    marginBottom: 16,
  },
  fareLabel: { color: colors.white, fontSize: 16, fontWeight: '600' },
  fare: { color: colors.yellow, fontSize: 24, fontWeight: '800' },
  section: { fontSize: 15, fontWeight: '700', color: colors.black, textAlign: 'center', marginBottom: 10 },
  stars: { flexDirection: 'row', justifyContent: 'center', marginBottom: 18 },
  tips: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 18 },
  tip: {
    flex: 1,
    marginHorizontal: 4,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tipActive: { backgroundColor: colors.black },
  tipText: { fontSize: 15, fontWeight: '700', color: colors.black },
});
