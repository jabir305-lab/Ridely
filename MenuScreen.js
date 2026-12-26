import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Alert, Linking, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, APP_NAME } from './theme';
import { formatPrice, myTrips, typeInfo, setMyPhoto, getProfile } from './api';
import { pickPhoto, Avatar } from './photos';
import { GlassBackground } from './ui';

function Item({ icon, label, onPress, danger, highlight }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.item, highlight && styles.itemHi, pressed && { opacity: 0.7 }]}
    >
      <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.black} />
      <Text style={[styles.itemText, danger && { color: colors.danger }]}>{label}</Text>
      {!danger && <Ionicons name="chevron-forward" size={18} color={highlight ? colors.black : colors.muted} />}
    </Pressable>
  );
}

export default function MenuScreen({ profile, email, mode, onClose, onSwitchMode, onSignOut, onDeleteAccount, onProfileChanged }) {
  const insets = useSafeAreaInsets();
  const [page, setPage] = useState('menu');
  const [trips, setTrips] = useState(null);
  const [uploading, setUploading] = useState(false);

  const changePhoto = async () => {
    const go = async () => {
      const p = await pickPhoto({ square: true, selfie: true });
      if (!p) return;
      setUploading(true);
      try {
        await setMyPhoto(profile.id, p.base64);
        const fresh = await getProfile(profile.id);
        if (fresh && onProfileChanged) onProfileChanged(fresh);
      } catch (e) {
        Alert.alert('Could not save photo', e.message);
      } finally {
        setUploading(false);
      }
    };
    if (profile.driver_status === 'approved') {
      Alert.alert(
        'Change your photo?',
        "Because you drive with Ridely, we'll review your new photo before you can go online again.",
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Continue', onPress: go },
        ]
      );
    } else {
      go();
    }
  };

  useEffect(() => {
    if (page !== 'trips') return;
    setTrips(null);
    myTrips(profile.id)
      .then(setTrips)
      .catch(() => setTrips([]));
  }, [page]);

  const titles = { trips: 'Your trips', payment: 'Payment', help: 'Help & safety' };
  const isDriverMode = mode === 'driver';

  const header =
    page === 'menu' ? (
      <GlassBackground style={[styles.hero, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={onClose} hitSlop={12} style={styles.close}>
          <Ionicons name="close" size={28} color={colors.white} />
        </Pressable>
        <View style={styles.profileRow}>
          <Pressable onPress={changePhoto} style={{ marginRight: 14 }}>
            <Avatar path={profile.avatar_url} name={profile.name} size={62} dark={false} />
            <View style={styles.camBadge}>
              {uploading ? (
                <ActivityIndicator size="small" color={colors.black} />
              ) : (
                <Ionicons name="camera" size={13} color={colors.black} />
              )}
            </View>
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={styles.name}>{profile.name}</Text>
            <Text style={styles.email} numberOfLines={1}>
              {email}
            </Text>
          </View>
        </View>
      </GlassBackground>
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
            <Item
              icon={isDriverMode ? 'person-outline' : 'car-sport-outline'}
              label={isDriverMode ? 'Switch to riding' : 'Drive with Ridely'}
              onPress={onSwitchMode}
              highlight
            />
            <Item icon="time-outline" label="Your trips" onPress={() => setPage('trips')} />
            <Item icon="card-outline" label="Payment" onPress={() => setPage('payment')} />
            <Item icon="shield-checkmark-outline" label="Help & safety" onPress={() => setPage('help')} />
            <View style={styles.div} />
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
                Alert.alert('Delete account?', 'This permanently deletes your account. Trip records stay without your name.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Delete', style: 'destructive', onPress: onDeleteAccount },
                ])
              }
            />
            <Text style={styles.version}>{APP_NAME} v1.0.0</Text>
          </>
        )}

        {page === 'trips' &&
          (trips === null ? (
            <ActivityIndicator color={colors.black} style={{ marginTop: 40 }} />
          ) : trips.length === 0 ? (
            <View style={styles.emptyBox}>
              <Ionicons name="car-sport-outline" size={48} color={colors.muted} />
              <Text style={styles.empty}>No trips yet. Your rides will show up here.</Text>
            </View>
          ) : (
            trips.map((t) => {
              const drove = t.driver_id === profile.id;
              const done = t.status === 'completed';
              const amount = drove ? Number(t.driver_pay) + Number(t.tip || 0) : Number(t.fare) + Number(t.tip || 0);
              return (
                <View key={t.id} style={styles.trip}>
                  <View style={[styles.tripIcon, !done && { backgroundColor: colors.surface }]}>
                    <Ionicons name={drove ? 'cash-outline' : 'car'} size={20} color={colors.black} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tripTitle} numberOfLines={1}>
                      {t.dest_label || 'Trip'}
                    </Text>
                    <Text style={styles.tripSub} numberOfLines={1}>
                      {new Date(t.created_at).toLocaleString([], {
                        month: 'short',
                        day: 'numeric',
                        hour: 'numeric',
                        minute: '2-digit',
                      })}{' '}
                      · {typeInfo(t.ride_type).name} · {done ? (drove ? 'You drove' : 'Completed') : 'Cancelled'}
                    </Text>
                  </View>
                  <Text style={[styles.tripFare, !done && { color: colors.muted }]}>
                    {done ? formatPrice(amount) : '—'}
                  </Text>
                </View>
              );
            })
          ))}

        {page === 'payment' && (
          <View style={{ padding: 20 }}>
            <View style={styles.card}>
              <Ionicons name="card" size={26} color={colors.yellow} />
              <Text style={styles.cardTitle}>Card payments coming soon</Text>
              <Text style={styles.cardLabel}>Secure payments through Stripe</Text>
            </View>
          </View>
        )}

        {page === 'help' && (
          <>
            <Item icon="call-outline" label="Emergency: call 911" onPress={() => Linking.openURL('tel:911')} />
            <Item
              icon="help-circle-outline"
              label="Report an issue with a trip"
              onPress={() => Alert.alert('Support', 'Support contact coming soon.')}
            />
          </>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFillObject, backgroundColor: colors.white, zIndex: 20 },
  hero: { paddingHorizontal: 20, paddingBottom: 28 },
  close: { alignSelf: 'flex-end', marginBottom: 10 },
  profileRow: { flexDirection: 'row', alignItems: 'center' },
  camBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.black,
  },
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
  email: { color: colors.muted, marginTop: 3, fontSize: 14 },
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
  itemHi: { backgroundColor: colors.yellow },
  itemText: { flex: 1, fontSize: 17, fontWeight: '600', color: colors.black, marginLeft: 16 },
  div: { height: 8, backgroundColor: colors.surface, marginVertical: 6 },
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
  card: { backgroundColor: colors.black, borderRadius: radius.lg, padding: 22, height: 150, justifyContent: 'space-between' },
  cardTitle: { color: colors.white, fontSize: 19, fontWeight: '700' },
  cardLabel: { color: colors.yellow, fontSize: 14, fontWeight: '600' },
});
