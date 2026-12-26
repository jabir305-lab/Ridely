import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, type } from './theme';
import { Sheet, Chip, tap } from './ui';

export default function HomeSheet({ name, recent, onSearch, onPickRecent }) {
  const h = new Date().getHours();
  const greeting = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const first = (name || '').split(' ')[0];

  return (
    <Sheet>
      <Text style={styles.hello}>{greeting}</Text>
      <Text style={styles.title}>Where to, {first}?</Text>

      <Pressable
        style={({ pressed }) => [styles.search, pressed && { transform: [{ scale: 0.985 }] }]}
        onPress={() => {
          tap();
          onSearch();
        }}
      >
        <View style={styles.searchIcon}>
          <Ionicons name="search" size={18} color={colors.black} />
        </View>
        <Text style={styles.searchText}>Search destination</Text>
        <View style={styles.now}>
          <Ionicons name="time-outline" size={14} color={colors.black} />
          <Text style={styles.nowText}>Now</Text>
        </View>
      </Pressable>

      {recent.length > 0 ? (
        <>
          <Text style={styles.label}>Recent</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {recent.slice(0, 6).map((p) => (
              <Chip key={p.id} icon="time-outline" label={p.title} onPress={() => onPickRecent(p)} />
            ))}
          </ScrollView>
        </>
      ) : (
        <View style={styles.promo}>
          <View style={styles.promoBadge}>
            <Ionicons name="heart" size={16} color={colors.black} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.promoTitle}>Fair fares, happy drivers</Text>
            <Text style={styles.promoText}>See exactly what your driver earns before you book.</Text>
          </View>
        </View>
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  hello: { ...type.caption, color: colors.gray, textTransform: 'none' },
  title: { ...type.title, color: colors.black, marginTop: 2, marginBottom: 16 },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 60,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    paddingLeft: 8,
    paddingRight: 8,
  },
  searchIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchText: { flex: 1, fontSize: 18, fontWeight: '600', color: colors.gray, marginLeft: 12 },
  now: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.white,
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    height: 36,
  },
  nowText: { fontWeight: '700', fontSize: 14, color: colors.black },
  label: { ...type.caption, color: colors.gray, marginTop: 18, marginBottom: 8 },
  chips: { gap: 8, paddingRight: 8 },
  promo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: colors.black,
    borderRadius: radius.md,
    padding: 16,
    marginTop: 16,
  },
  promoBadge: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
  },
  promoTitle: { fontSize: 16, fontWeight: '800', color: colors.white },
  promoText: { fontSize: 14, color: '#C7C7CC', marginTop: 2 },
});
