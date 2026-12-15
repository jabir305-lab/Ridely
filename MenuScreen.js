import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Alert, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, APP_NAME } from './theme';
import { formatPrice } from './api';

function Item({ icon, label, onPress, danger }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.item, pressed && { backgroundColor: colors.surface }]}>
      <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.black} />
      <Text style={[styles.itemText, danger && { color: colors.danger }]}>{label}</Text>
      {!danger && <Ionicons name="chevron-forward" size={18} color={colors.muted} />}
    </Pressable>
  );
}

export default function MenuScreen({ user, trips, onClose, onSignOut, onDeleteAccount }) {
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState('menu');

  const titles = { trips: 'Your trips', payment: 'Payment', help: 'Help & safety' };

  const header =
    page === 'menu' ? (
      <View style={[styles.hero, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={onClose} hitSlop={12} style={styles.close}>
          <Ionicons name="close" size={28} color={colors.white} />
        </Pressable>
        <View style={styles.profileRow}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{user.name[0].toUpperCase()}</Text>
          </View>
          <View>
            <Text style={styles.name}>{user.name}</Text>
            <View style={styles.ratingRow}>
              <Ionicons name="star" size={13} color={colors.yellow} />
              <Text style={styles.rating}>5.00 · {user.phone}</Text>
            </View>
          </View>
        </View>
      </View>
    ) : (
      <View style={[styles.subHeader, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => setPage('menu')} hitSlop={12}>
          <Ionicons name="arrow-back" size={26} color={colors.black} />
        </Pressable>
        <Text style={styles.subTitle}>{titles[page]}</Text>
        <View style={{ width: 26 }} />
      </View>
    );

  return (
    <View style={styles.wrap}>
      {header}
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 30 }}>
        {page === 'menu' && (
          <>
            <Item icon="time-outline" label="Your trips" onPress={() => setPage('trips')} />
            <Item icon="card-outline" label="Payment" onPress={() => setPage('payment')} />
            <Item icon="shield-checkmark-outline" label="Help & safety" onPress={() => setPage('help')} />
            <View style={styles.divider} />
            <Item
              icon="log-out-outline"
              label="Sign out"
              onPress={() =>
                Alert.alert('Sign out?', '', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Sign out', onPress: onSignOut },
                ])
              }
            />
            <Item
              icon="trash-outline"
              label="Delete account"
              danger
              onPress={() =>
                Alert.alert('Delete account?', 'This permanently removes your account and trip history.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: onDeleteAccount },
                ])
              }
            />
            <Text style={styles.version}>{APP_NAME} v1.0.0</Text>
          </>
        )}

        {page === 'trips' &&
          (trips.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="car-sport-outline" size={48} color={colors.muted} />
              <Text style={styles.empty}>No trips yet. Your rides will show up here.</Text>
            </View>
          ) : (
            trips.map((t) => (
              <View key={t.id} style={styles.trip}>
                <View style={styles.tripIcon}>
                  <Ionicons name="car" size={20} color={colors.black} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tripTitle} numberOfLines={1}>
                    {t.dest.title}
                  </Text>
                  <Text style={styles.tripSub}>
                    {new Date(t.date).toLocaleString([], { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} ·{' '}
                    {t.typeName} · {t.driverName}
                  </Text>
                </View>
                <Text style={styles.tripFare}>{formatPrice(t.total)}</Text>
              </View>
            ))
          ))}

        {page === 'payment' && (
          <View style={{ padding: 20 }}>
            <View style={styles.card}>
              <Ionicons name="card" size={26} color={colors.yellow} />
              <Text style={styles.cardNum}>•••• •••• •••• 4242</Text>
              <Text style={styles.cardLabel}>Default · Demo card</Text>
            </View>
            <Pressable
              style={styles.addPay}
              onPress={() =>
                Alert.alert('Add payment', 'Connect Stripe to add real cards and Apple Pay. See the README for setup.')
              }
            >
              <Ionicons name="add-circle" size={22} color={colors.black} />
              <Text style={styles.addPayText}>Add payment method</Text>
            </Pressable>
          </View>
        )}

        {page === 'help' && (
          <>
            <Item icon="call-outline" label="Emergency: call 911" onPress={() => Linking.openURL('tel:911')} />
            <Item
              icon="help-circle-outline"
              label="Report an issue with a trip"
              onPress={() => Alert.alert('Support', 'Add your support email or help desk link here.')}
            />
            <Item
              icon="document-text-outline"
              label="Privacy policy"
              onPress={() => Alert.alert('Privacy policy', 'Add your privacy policy URL here (required by Apple).')}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.white },
  hero: { backgroundColor: colors.black, paddingHorizontal: 20, paddingBottom: 24 },
  close: { alignSelf: 'flex-end', marginBottom: 10 },
  profileRow: { flexDirection: 'row', alignItems: 'center' },
  avatar: {
    width: 62,
    height: 62,
    borderRadius: 31,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: { fontSize: 26, fontWeight: '800', color: colors.black },
  name: { fontSize: 24, fontWeight: '800', color: colors.white },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  rating: { color: colors.white, marginLeft: 5, fontSize: 14 },
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  subTitle: { fontSize: 18, fontWeight: '700', color: colors.black },
  item: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 17 },
  itemText: { flex: 1, fontSize: 17, fontWeight: '600', color: colors.black, marginLeft: 16 },
  divider: { height: 8, backgroundColor: colors.surface, marginVertical: 6 },
  version: { textAlign: 'center', color: colors.muted, marginTop: 20, fontSize: 13 },
  emptyBox: { alignItems: 'center', paddingTop: 60, paddingHorizontal: 40 },
  empty: { fontSize: 15, color: colors.gray, textAlign: 'center', marginTop: 12 },
  trip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  tripIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  tripTitle: { fontSize: 16, fontWeight: '700', color: colors.black },
  tripSub: { fontSize: 13, color: colors.gray, marginTop: 2 },
  tripFare: { fontSize: 16, fontWeight: '800', color: colors.black, marginLeft: 8 },
  card: { backgroundColor: colors.black, borderRadius: radius.lg, padding: 22, height: 170, justifyContent: 'space-between' },
  cardNum: { color: colors.white, fontSize: 20, fontWeight: '700', letterSpacing: 2 },
  cardLabel: { color: colors.yellow, fontSize: 14, fontWeight: '600' },
  addPay: { flexDirection: 'row', alignItems: 'center', paddingVertical: 18 },
  addPayText: { fontSize: 17, fontWeight: '600', color: colors.black, marginLeft: 12 },
});
