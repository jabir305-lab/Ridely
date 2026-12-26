import React from 'react';
import { View, Text, StyleSheet, Pressable, Alert, Share, Linking, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, APP_NAME } from './theme';
import { Sheet } from './ui';

function Action({ icon, label, onPress, danger }) {
  return (
    <Pressable onPress={onPress} style={styles.action}>
      <View style={[styles.actionIcon, danger && { backgroundColor: '#FDECEA' }]}>
        <Ionicons name={icon} size={20} color={danger ? colors.danger : colors.black} />
      </View>
      <Text style={[styles.actionLabel, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

export default function TripSheet({ phase, driver, minutesLeft, progress = 0, destTitle, onCancel }) {
  const mins = Math.max(1, minutesLeft);
  const first = (driver.name || 'Your driver').split(' ')[0];
  const initials = (driver.name || 'D')
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2);

  const title =
    phase === 'enroute'
      ? `${first} is ${mins} min away`
      : phase === 'arrived'
      ? `${first} is here`
      : `Heading to ${destTitle}`;
  const sub =
    phase === 'enroute'
      ? 'Meet your driver at the pickup spot'
      : phase === 'arrived'
      ? `Look for the ${(driver.color || '').toLowerCase()} ${driver.car}`.replace('  ', ' ')
      : `Arriving in about ${mins} min`;

  const share = () =>
    Share.share({
      message: `I'm on a ${APP_NAME} ride to ${destTitle} with ${driver.name} (${driver.color} ${driver.car}, ${driver.plate}).`,
    });

  const safety = () =>
    Alert.alert('Safety', 'Need help right now?', [
      { text: 'Call 911', style: 'destructive', onPress: () => Linking.openURL('tel:911') },
      { text: 'Share my trip', onPress: share },
      { text: 'Close', style: 'cancel' },
    ]);

  return (
    <Sheet>
      <View style={styles.statusRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          <Text style={styles.sub} numberOfLines={1}>
            {sub}
          </Text>
        </View>
        <View style={styles.plate}>
          <Text style={styles.plateText}>{driver.plate}</Text>
        </View>
      </View>

      {phase === 'enroute' || phase === 'ontrip' ? (
        <View style={styles.bar}>
          <View style={[styles.barFill, { width: `${Math.round(progress * 100)}%` }]} />
        </View>
      ) : null}

      <View style={styles.driverRow}>
        {driver.photo ? (
          <Image source={{ uri: driver.photo }} style={styles.avatar} />
        ) : (
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.driverName}>{driver.name}</Text>
          <View style={styles.ratingRow}>
            <Ionicons name="star" size={13} color={colors.yellowDark} />
            <Text style={styles.rating}>{Number(driver.rating || 5).toFixed(2)}</Text>
            <Text style={styles.trips}> · {Number(driver.trips || 0)} trips</Text>
          </View>
          <Text style={styles.car}>
            {driver.year ? `${driver.year} ` : ''}{driver.color} {driver.car}
          </Text>
        </View>
        <Ionicons name="car-sport" size={40} color={colors.black} />
      </View>

      <View style={styles.actions}>
        <Action icon="call" label="Call" onPress={() => Alert.alert('Call driver', 'In-app calling is coming soon. For now, meet your driver at the pickup spot.')} />
        <Action
          icon="chatbubble-ellipses"
          label="Message"
          onPress={() => Alert.alert('Message driver', 'In-app messaging is coming soon.')}
        />
        <Action icon="share-outline" label="Share trip" onPress={share} />
        {phase === 'ontrip' ? (
          <Action icon="shield-checkmark" label="Safety" onPress={safety} />
        ) : (
          <Action icon="close" label="Cancel" danger onPress={onCancel} />
        )}
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  statusRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 21, fontWeight: '800', color: colors.black },
  sub: { fontSize: 14, color: colors.gray, marginTop: 3 },
  plate: {
    backgroundColor: colors.yellow,
    borderWidth: 2,
    borderColor: colors.black,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
    marginLeft: 10,
  },
  plateText: { fontSize: 15, fontWeight: '800', color: colors.black, letterSpacing: 1 },
  bar: { height: 4, backgroundColor: colors.surface, borderRadius: 2, overflow: 'hidden', marginBottom: 14 },
  barFill: { height: 4, backgroundColor: colors.yellow },
  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.border,
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  avatarText: { color: colors.yellow, fontWeight: '800', fontSize: 18 },
  driverName: { fontSize: 17, fontWeight: '700', color: colors.black },
  ratingRow: { flexDirection: 'row', alignItems: 'center', marginTop: 2 },
  rating: { fontSize: 14, fontWeight: '600', color: colors.black, marginLeft: 4 },
  trips: { fontSize: 14, color: colors.gray },
  car: { fontSize: 14, color: colors.gray, marginTop: 2 },
  actions: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 },
  action: { alignItems: 'center', flex: 1 },
  actionIcon: {
    width: 50,
    height: 50,
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  actionLabel: { fontSize: 12, fontWeight: '600', color: colors.black },
});
