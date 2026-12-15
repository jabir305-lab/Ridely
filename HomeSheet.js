import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius } from './theme';
import { Sheet } from './ui';

export default function HomeSheet({ name, recent, onSearch, onPickRecent }) {
  const h = new Date().getHours();
  const greeting = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <Sheet>
      <Text style={styles.greet}>
        {greeting}, {name}
      </Text>

      <Pressable style={({ pressed }) => [styles.whereTo, pressed && { opacity: 0.85 }]} onPress={onSearch}>
        <Ionicons name="search" size={20} color={colors.black} />
        <Text style={styles.whereText}>Where to?</Text>
        <View style={styles.nowPill}>
          <Ionicons name="time" size={14} color={colors.yellow} />
          <Text style={styles.nowText}>Now</Text>
          <Ionicons name="chevron-down" size={12} color={colors.yellow} />
        </View>
      </Pressable>

      {recent.length > 0 ? (
        recent.slice(0, 2).map((p) => (
          <Pressable key={p.id} style={styles.row} onPress={() => onPickRecent(p)}>
            <View style={styles.rowIcon}>
              <Ionicons name="time" size={18} color={colors.black} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {p.title}
              </Text>
              {p.subtitle ? (
                <Text style={styles.rowSub} numberOfLines={1}>
                  {p.subtitle}
                </Text>
              ) : null}
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
        ))
      ) : (
        <View style={styles.promo}>
          <View style={{ flex: 1 }}>
            <Text style={styles.promoTitle}>Your first ride</Text>
            <Text style={styles.promoText}>Tap "Where to?" to book. Up-front prices, no surprises.</Text>
          </View>
          <Ionicons name="car-sport" size={44} color={colors.black} />
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  greet: { fontSize: 22, fontWeight: '800', color: colors.black, marginBottom: 14 },
  whereTo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    height: 58,
    paddingHorizontal: 16,
    marginBottom: 8,
  },
  whereText: { flex: 1, fontSize: 19, fontWeight: '700', color: colors.black, marginLeft: 12 },
  nowPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.black,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  nowText: { color: colors.yellow, fontWeight: '700', marginHorizontal: 5 },
  row: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  rowIcon: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  rowTitle: { fontSize: 16, fontWeight: '600', color: colors.black },
  rowSub: { fontSize: 14, color: colors.gray, marginTop: 2 },
  promo: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderRadius: radius.md,
    padding: 16,
    marginTop: 8,
  },
  promoTitle: { fontSize: 17, fontWeight: '800', color: colors.black },
  promoText: { fontSize: 14, color: colors.ink, marginTop: 4, marginRight: 10 },
});
