import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, Pressable, FlatList, ActivityIndicator, Keyboard } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius } from './theme';
import { searchPlaces } from './api';

export default function SearchScreen({ pickupLabel, recent, onClose, onSelect }) {
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const searching = q.trim().length >= 3;

  useEffect(() => {
    if (!searching) {
      setResults([]);
      setLoading(false);
      return;
    }
    let alive = true;
    setLoading(true);
    const t = setTimeout(async () => {
      const r = await searchPlaces(q);
      if (alive) {
        setResults(r);
        setLoading(false);
      }
    }, 450);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);

  const list = searching ? results : recent;

  return (
    <View style={[styles.wrap, { paddingTop: insets.top + 6 }]}>
      <View style={styles.header}>
        <Pressable onPress={onClose} hitSlop={12}>
          <Ionicons name="arrow-back" size={26} color={colors.black} />
        </Pressable>
        <Text style={styles.headerTitle}>Plan your ride</Text>
        <View style={{ width: 26 }} />
      </View>

      <View style={styles.fields}>
        <View style={styles.rail}>
          <View style={styles.dotPickup} />
          <View style={styles.line} />
          <View style={styles.dotDest} />
        </View>
        <View style={{ flex: 1 }}>
          <View style={styles.fieldStatic}>
            <Text numberOfLines={1} style={styles.fieldStaticText}>
              {pickupLabel}
            </Text>
          </View>
          <TextInput
            style={styles.field}
            placeholder="Where to?"
            placeholderTextColor={colors.gray}
            value={q}
            onChangeText={setQ}
            autoFocus
            returnKeyType="search"
            clearButtonMode="while-editing"
            autoCorrect={false}
          />
        </View>
      </View>

      {loading ? <ActivityIndicator style={{ marginTop: 18 }} color={colors.black} /> : null}

      <FlatList
        data={list}
        keyExtractor={(i) => i.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: insets.bottom + 24 }}
        ListHeaderComponent={
          !searching && recent.length > 0 ? <Text style={styles.section}>Recent</Text> : null
        }
        ListEmptyComponent={
          loading ? null : (
            <Text style={styles.empty}>
              {searching
                ? 'No places found. Try a full street address or add the city.'
                : 'Search for an address or a place, like "Space Needle" or "123 Pine St".'}
            </Text>
          )
        }
        renderItem={({ item }) => (
          <Pressable
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]}
            onPress={() => {
              Keyboard.dismiss();
              onSelect(item);
            }}
          >
            <View style={styles.rowIcon}>
              <Ionicons name={searching ? 'location' : 'time'} size={18} color={colors.black} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle} numberOfLines={1}>
                {item.title}
              </Text>
              {item.subtitle ? (
                <Text style={styles.rowSub} numberOfLines={1}>
                  {item.subtitle}
                </Text>
              ) : null}
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.white },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  headerTitle: { fontSize: 18, fontWeight: '800', color: colors.black, letterSpacing: -0.3 },
  fields: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rail: { width: 24, alignItems: 'center', paddingTop: 20 },
  dotPickup: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.black },
  line: { width: 2, height: 38, backgroundColor: colors.border, marginVertical: 4 },
  dotDest: { width: 10, height: 10, backgroundColor: colors.yellowDark },
  fieldStatic: {
    height: 46,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    justifyContent: 'center',
    paddingHorizontal: 14,
    marginBottom: 8,
  },
  fieldStaticText: { fontSize: 16, color: colors.gray },
  field: {
    height: 46,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: 14,
    fontSize: 16,
    color: colors.black,
    borderWidth: 2,
    borderColor: colors.black,
  },
  section: { fontSize: 14, fontWeight: '700', color: colors.gray, paddingHorizontal: 20, paddingTop: 16, paddingBottom: 4 },
  empty: { fontSize: 15, color: colors.gray, paddingHorizontal: 24, paddingTop: 24, lineHeight: 21 },
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14 },
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.yellowSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  rowTitle: { fontSize: 16, fontWeight: '600', color: colors.black },
  rowSub: { fontSize: 14, color: colors.gray, marginTop: 2 },
});
