import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  Alert,
  Pressable,
  ScrollView,
  Linking,
  Image,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import * as Location from 'expo-location';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { colors, radius, float } from './theme';
import DriverApplication from './DriverApplication';
import RideTypes from './RideTypes';
import { Avatar } from './photos';
import { Button, CircleButton, Sheet, GlassBackground } from './ui';
import {
  DEFAULT_LOCATION,
  typeInfo,
  buildRoute,
  formatPrice,
  distanceMiles,
  etaMinutes,
  pickupOf,
  destOf,
  getProfile,
  updateMyProfile,
  avatarUrl,
  hasDriverApplication,
  openRequests,
  acceptRide,
  driverUpdateRide,
  cancelRide,
  getRide,
  getMyActiveRide,
  myTrips,
} from './api';

const MAX_PICKUP_MILES = 15;

function openDirections(c) {
  Linking.openURL(`http://maps.apple.com/?daddr=${c.latitude},${c.longitude}&dirflg=d`);
}

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

// ---------- Waiting for approval ----------
function DriverPending({ profile, onRefresh, onOpenMenu }) {
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const suspended = profile.driver_status === 'suspended';
  return (
    <View style={styles.page}>
      <StatusBar style="light" />
      <GlassBackground style={[styles.pageHead, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={onOpenMenu} hitSlop={12}>
          <Ionicons name="menu" size={28} color={colors.white} />
        </Pressable>
        <Text style={styles.pageTitle}>{suspended ? 'Driving is paused' : "You're in review"}</Text>
        <Text style={styles.pageSub}>
          {suspended
            ? 'Your driver account is paused. Contact Ridely support for help.'
            : "Thanks for applying! We'll approve your account after reviewing your details. You can keep riding in the meantime."}
        </Text>
      </GlassBackground>
      <View style={{ padding: 20 }}>
        {profile.avatar_url ? (
          <Image source={{ uri: avatarUrl(profile.avatar_url) }} style={styles.meAvatar} />
        ) : null}
        <View style={styles.carCard}>
          <Ionicons name="car-sport" size={30} color={colors.black} />
          <View style={{ marginLeft: 14, flex: 1 }}>
            <Text style={styles.carTitle}>
              {profile.vehicle_year ? `${profile.vehicle_year} ` : ''}
              {profile.car_color} {profile.car_make}
            </Text>
            <Text style={styles.carPlate}>{profile.plate}</Text>
          </View>
        </View>
        {!suspended && (
          <Button
            title={busy ? 'Checking…' : 'Check approval status'}
            variant="dark"
            disabled={busy}
            onPress={async () => {
              setBusy(true);
              await onRefresh().catch(() => {});
              setBusy(false);
            }}
          />
        )}
      </View>
    </View>
  );
}

// ---------- Approved driver ----------
function DriverHome({ profile, onOpenMenu, onProfileChanged }) {
  const insets = useSafeAreaInsets();
  const mapRef = useRef(null);
  const lastSent = useRef(0);
  const [pos, setPos] = useState(null);
  const [online, setOnline] = useState(false);
  const [requests, setRequests] = useState([]);
  const [ride, setRide] = useState(null);
  const [rider, setRider] = useState(null);
  const [busy, setBusy] = useState(false);
  const [today, setToday] = useState({ total: 0, count: 0 });
  const [typesOpen, setTypesOpen] = useState(false);
  const enabledRef = useRef(profile.enabled_types || ['standard']);
  enabledRef.current = profile.enabled_types || ['standard'];
  const enabled = profile.enabled_types || ['standard'];

  const loadEarnings = () =>
    myTrips(profile.id)
      .then((rows) => {
        const t0 = startOfToday();
        const mine = rows.filter(
          (r) => r.driver_id === profile.id && r.status === 'completed' && new Date(r.completed_at || r.created_at).getTime() >= t0
        );
        setToday({
          total: mine.reduce((s, r) => s + Number(r.driver_pay) + Number(r.tip || 0), 0),
          count: mine.length,
        });
      })
      .catch(() => {});

  // Restore a trip in progress and today's earnings
  useEffect(() => {
    loadEarnings();
    getMyActiveRide(profile.id, 'driver')
      .then((r) => {
        if (r) {
          setRide(r);
          setOnline(true);
        }
      })
      .catch(() => {});
    return () => {
      updateMyProfile(profile.id, { online: false }).catch(() => {});
    };
  }, [profile.id]);

  // Share location while online or on a trip
  const sharing = online || !!ride;
  useEffect(() => {
    if (!sharing) return;
    let sub = null;
    let cancelled = false;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location needed', 'Ridely needs your location while you drive so riders can find you.');
        setOnline(false);
        return;
      }
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 15, timeInterval: 4000 },
        (loc) => {
          const c = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
          setPos(c);
          const now = Date.now();
          if (now - lastSent.current > 4000) {
            lastSent.current = now;
            updateMyProfile(profile.id, { lat: c.latitude, lng: c.longitude, location_at: new Date().toISOString() }).catch(() => {});
          }
        }
      );
      if (cancelled && sub) sub.remove();
    })();
    return () => {
      cancelled = true;
      if (sub) sub.remove();
    };
  }, [sharing]);

  // Find ride requests while online
  useEffect(() => {
    if (!online || ride) {
      setRequests([]);
      return;
    }
    let alive = true;
    const load = async () => {
      try {
        const rows = await openRequests();
        if (!alive) return;
        const here = pos || DEFAULT_LOCATION;
        const fit = rows
          .filter((r) => r.rider_id !== profile.id)
          .filter((r) => enabledRef.current.includes(r.ride_type))
          .map((r) => ({ ...r, away: distanceMiles(here, pickupOf(r)) }))
          .filter((r) => !pos || r.away <= MAX_PICKUP_MILES)
          .sort((a, b) => a.away - b.away);
        setRequests(fit);
      } catch (e) {}
    };
    load();
    const id = setInterval(load, 4000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [online, !!ride, !!pos]);

  // Follow the current trip
  const rideId = ride && ride.id;
  useEffect(() => {
    if (!rideId) return;
    let alive = true;
    getProfile(ride.rider_id)
      .then((p) => alive && setRider(p))
      .catch(() => {});
    const tick = async () => {
      try {
        const r = await getRide(rideId);
        if (!alive || !r) return;
        if (r.status === 'cancelled') {
          alive = false;
          if (r.cancelled_by === 'rider') Alert.alert('Rider cancelled', 'The rider cancelled this trip.');
          setRide(null);
          setRider(null);
          return;
        }
        setRide((cur) => (cur && cur.status === 'completed' ? cur : r));
      } catch (e) {}
    };
    const id = setInterval(tick, 4000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [rideId]);

  // Camera
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pad = { top: insets.top + 90, right: 60, bottom: 420, left: 60 };
    if (ride && pos) {
      const target = ride.status === 'ontrip' ? destOf(ride) : pickupOf(ride);
      map.fitToCoordinates([pos, target], { edgePadding: pad, animated: true });
    } else if (pos) {
      map.animateToRegion({ ...pos, latitudeDelta: 0.03, longitudeDelta: 0.03 }, 500);
    }
  }, [ride && ride.status, !!pos]);

  const toggleOnline = async () => {
    setBusy(true);
    try {
      if (online) {
        await updateMyProfile(profile.id, { online: false });
        setOnline(false);
      } else {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') throw new Error('Turn on location for Ridely in Settings to go online.');
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High });
        const c = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
        setPos(c);
        await updateMyProfile(profile.id, {
          online: true,
          lat: c.latitude,
          lng: c.longitude,
          location_at: new Date().toISOString(),
        });
        setOnline(true);
      }
    } catch (e) {
      Alert.alert('Could not change status', e.message);
    } finally {
      setBusy(false);
    }
  };

  const accept = async (r) => {
    setBusy(true);
    try {
      const accepted = await acceptRide(r.id);
      setRide(accepted);
      setRequests([]);
    } catch (e) {
      Alert.alert('Ride not available', e.message);
    } finally {
      setBusy(false);
    }
  };

  const advance = async (status) => {
    setBusy(true);
    try {
      const r = await driverUpdateRide(ride.id, status);
      setRide(r);
      if (status === 'completed') loadEarnings();
    } catch (e) {
      Alert.alert('Could not update trip', e.message);
    } finally {
      setBusy(false);
    }
  };

  const askCancel = () =>
    Alert.alert('Cancel this trip?', 'The rider will be told you cancelled.', [
      { text: 'Keep trip', style: 'cancel' },
      {
        text: 'Cancel trip',
        style: 'destructive',
        onPress: async () => {
          await cancelRide(ride.id).catch(() => {});
          setRide(null);
          setRider(null);
        },
      },
    ]);

  const riderName = (rider && rider.name) || 'Rider';
  const routeLine =
    ride && pos
      ? ride.status === 'ontrip'
        ? buildRoute(pos, destOf(ride))
        : ride.status === 'completed'
        ? null
        : buildRoute(pos, pickupOf(ride))
      : null;

  return (
    <View style={{ flex: 1 }}>
      <StatusBar style="dark" />
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...(pos || DEFAULT_LOCATION), latitudeDelta: 0.03, longitudeDelta: 0.03 }}
        showsUserLocation
        showsPointsOfInterest={false}
        showsCompass={false}
        userInterfaceStyle="light"
        mapType="mutedStandard"
      >
        {routeLine && <Polyline coordinates={routeLine} strokeColor={colors.black} strokeWidth={6} lineCap="round" lineJoin="round" />}
        {ride && ride.status !== 'ontrip' && ride.status !== 'completed' && (
          <Marker coordinate={pickupOf(ride)} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={styles.pickupDot}>
              <View style={styles.pickupInner} />
            </View>
          </Marker>
        )}
        {ride && ride.status !== 'completed' && (
          <Marker coordinate={destOf(ride)} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={styles.destSquare}>
              <View style={styles.destInner} />
            </View>
          </Marker>
        )}
        {!ride &&
          requests.map((r) => (
            <Marker key={r.id} coordinate={pickupOf(r)} anchor={{ x: 0.5, y: 0.5 }}>
              <View style={styles.reqDot} />
            </Marker>
          ))}
      </MapView>

      <View style={[styles.topBar, { top: insets.top + 8 }]}>
        {!ride ? <CircleButton icon="menu" onPress={onOpenMenu} /> : <View />}
        <View style={[styles.statusPill, online ? styles.pillOn : styles.pillOff]}>
          <View style={[styles.statusDot, { backgroundColor: online ? '#2BB673' : colors.muted }]} />
          <Text style={[styles.pillText, online && { color: colors.black }]}>{online ? 'Online' : 'Offline'}</Text>
        </View>
        <View style={{ width: 46 }} />
      </View>

      {/* ---- No trip: go online and see requests ---- */}
      {!ride && (
        <Sheet>
          <View style={styles.earnRow}>
            <View>
              <Text style={styles.earnLabel}>Today</Text>
              <Text style={styles.earnValue}>{formatPrice(today.total)}</Text>
            </View>
            <Text style={styles.earnTrips}>
              {today.count} {today.count === 1 ? 'trip' : 'trips'}
            </Text>
          </View>

          {online && (
            <>
              <Text style={styles.section}>{requests.length ? 'Ride requests' : 'Looking for riders…'}</Text>
              {requests.length === 0 ? (
                <ActivityIndicator color={colors.black} style={{ marginBottom: 14 }} />
              ) : (
                <ScrollView style={{ maxHeight: 280 }}>
                  {requests.map((r) => (
                    <View key={r.id} style={styles.req}>
                      <View style={styles.reqTop}>
                        <Text style={styles.reqPay}>{formatPrice(r.driver_pay)}</Text>
                        <Text style={styles.reqType}>{typeInfo(r.ride_type).name}</Text>
                      </View>
                      <Text style={styles.reqLine} numberOfLines={1}>
                        <Text style={styles.bold}>Pickup</Text> · {r.away.toFixed(1)} mi away · {r.pickup_label || 'Pin on map'}
                      </Text>
                      <Text style={styles.reqLine} numberOfLines={1}>
                        <Text style={styles.bold}>Drop-off</Text> · {r.dest_label || 'Pin on map'}
                      </Text>
                      <Text style={styles.reqMeta}>
                        Trip {Number(r.est_miles).toFixed(1)} mi · about {r.est_minutes} min · rider pays {formatPrice(r.fare)}
                      </Text>
                      <Button title="Accept" variant="dark" disabled={busy} onPress={() => accept(r)} style={{ height: 48, marginTop: 10 }} />
                    </View>
                  ))}
                </ScrollView>
              )}
            </>
          )}

          <Pressable
            onPress={() => {
              setTypesOpen(true);
              getProfile(profile.id)
                .then((p) => p && onProfileChanged(p))
                .catch(() => {});
            }}
            style={styles.typesRow}
          >
            <Ionicons name="options-outline" size={20} color={colors.black} />
            <Text style={styles.typesText} numberOfLines={1}>
              {enabled.map((t) => typeInfo(t).name).join(' · ')}
            </Text>
            {(profile.requested_types || []).length ? <Text style={styles.typesReview}>In review</Text> : null}
            <Ionicons name="chevron-forward" size={18} color={colors.muted} />
          </Pressable>
          <Button
            title={busy ? 'Please wait…' : online ? 'Go offline' : 'Go online'}
            variant={online ? 'light' : 'primary'}
            disabled={busy}
            onPress={toggleOnline}
            style={{ marginTop: 6 }}
          />
        </Sheet>
      )}

      {/* ---- On a trip ---- */}
      {ride && ride.status !== 'completed' && (
        <Sheet>
          <View style={styles.riderRow}>
            <Avatar path={rider && rider.avatar_url} name={riderName} size={52} />
            <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.tripTitle}>
            {ride.status === 'accepted'
              ? `Pick up ${riderName}`
              : ride.status === 'arrived'
              ? `Waiting for ${riderName}`
              : `Drop off ${riderName}`}
          </Text>
          <Text style={styles.tripSub} numberOfLines={2}>
            {ride.status === 'ontrip'
              ? `${ride.dest_label || 'Destination'}${pos ? ` · about ${etaMinutes(pos, destOf(ride))} min` : ''}`
              : `${ride.pickup_label || 'Pickup pin'}${pos && ride.status === 'accepted' ? ` · about ${etaMinutes(pos, pickupOf(ride))} min` : ''}`}
          </Text>
            </View>
          </View>
          <View style={styles.payBox}>
            <Text style={styles.payLabel}>You earn</Text>
            <Text style={styles.payValue}>{formatPrice(ride.driver_pay)}</Text>
          </View>

          {ride.status !== 'arrived' && (
            <Button
              title={ride.status === 'ontrip' ? 'Directions to drop-off' : 'Directions to pickup'}
              variant="light"
              icon="navigate"
              onPress={() => openDirections(ride.status === 'ontrip' ? destOf(ride) : pickupOf(ride))}
              style={{ marginBottom: 10 }}
            />
          )}
          {ride.status === 'accepted' && <Button title="I've arrived" disabled={busy} onPress={() => advance('arrived')} />}
          {ride.status === 'arrived' && <Button title="Start trip" disabled={busy} onPress={() => advance('ontrip')} />}
          {ride.status === 'ontrip' && <Button title="Complete trip" disabled={busy} onPress={() => advance('completed')} />}
          {ride.status !== 'ontrip' && (
            <Pressable onPress={askCancel} style={styles.cancel}>
              <Text style={styles.cancelText}>Cancel trip</Text>
            </Pressable>
          )}
        </Sheet>
      )}

      {/* ---- Trip done ---- */}
      {ride && ride.status === 'completed' && (
        <Sheet>
          <View style={{ alignItems: 'center', marginBottom: 14 }}>
            <View style={styles.check}>
              <Ionicons name="checkmark" size={30} color={colors.black} />
            </View>
            <Text style={styles.tripTitle}>Trip complete</Text>
            <Text style={styles.tripSub}>{ride.dest_label}</Text>
          </View>
          <View style={styles.fare}>
            <Text style={styles.fareLabel}>You earned</Text>
            <Text style={styles.fareValue}>{formatPrice(Number(ride.driver_pay) + Number(ride.tip || 0))}</Text>
          </View>
          <Text style={styles.fine}>
            Rider paid {formatPrice(ride.fare)} · Ridely kept {formatPrice(ride.platform_fee)}. Tips are added when the rider leaves one.
          </Text>
          <Button
            title="Done"
            onPress={() => {
              setRide(null);
              setRider(null);
              loadEarnings();
            }}
          />
        </Sheet>
      )}

      {typesOpen && (
        <RideTypes profile={profile} onChanged={(p) => p && onProfileChanged(p)} onClose={() => setTypesOpen(false)} />
      )}
    </View>
  );
}

export default function DriverApp({ profile, onProfileChanged, onOpenMenu }) {
  // Anyone marked "in review" without a full application fills one in first
  const [hasApp, setHasApp] = useState(null);
  useEffect(() => {
    let alive = true;
    if (profile.driver_status === 'none') {
      setHasApp(false);
      return;
    }
    hasDriverApplication(profile.id)
      .then((v) => alive && setHasApp(v))
      .catch(() => alive && setHasApp(true));
    return () => {
      alive = false;
    };
  }, [profile.id, profile.driver_status]);

  const refresh = async () => {
    const p = await getProfile(profile.id);
    if (p) onProfileChanged(p);
    setHasApp(true);
    return p;
  };

  if (hasApp === null) {
    return (
      <View style={[styles.page, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator color={colors.black} />
      </View>
    );
  }
  if (profile.driver_status === 'none' || (profile.driver_status === 'pending' && !hasApp)) {
    return <DriverApplication profile={profile} onDone={refresh} onOpenMenu={onOpenMenu} />;
  }
  if (profile.driver_status !== 'approved') return <DriverPending profile={profile} onRefresh={refresh} onOpenMenu={onOpenMenu} />;
  return <DriverHome profile={profile} onOpenMenu={onOpenMenu} onProfileChanged={onProfileChanged} />;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.white },
  pageHead: { paddingHorizontal: 20, paddingBottom: 30 },
  pageTitle: { color: colors.white, fontSize: 30, fontWeight: '800', marginTop: 18 },
  pageSub: { color: colors.yellow, fontSize: 15, marginTop: 8, lineHeight: 21 },
  label: { fontSize: 14, fontWeight: '700', color: colors.black, marginTop: 12, marginBottom: 6 },
  input: {
    height: 52,
    borderRadius: radius.md,
    backgroundColor: colors.surface,
    paddingHorizontal: 16,
    fontSize: 17,
    color: colors.black,
  },
  fine: { fontSize: 13, color: colors.gray, marginVertical: 14, lineHeight: 18 },
  typesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    marginBottom: 8,
  },
  typesText: { flex: 1, fontSize: 15, fontWeight: '700', color: colors.black },
  typesReview: { fontSize: 12, fontWeight: '700', color: colors.gray },
  riderRow: { flexDirection: 'row', alignItems: 'center' },
  meAvatar: { width: 96, height: 96, borderRadius: 48, alignSelf: 'center', marginBottom: 16 },
  carCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.yellow,
    borderRadius: radius.md,
    padding: 16,
    marginBottom: 16,
  },
  carTitle: { fontSize: 17, fontWeight: '700', color: colors.black },
  carPlate: { fontSize: 15, fontWeight: '800', color: colors.black, marginTop: 2, letterSpacing: 1 },
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusPill: { flexDirection: 'row', alignItems: 'center', borderRadius: 99, paddingHorizontal: 14, paddingVertical: 9 },
  pillOn: { backgroundColor: colors.yellow },
  pillOff: { backgroundColor: colors.black },
  statusDot: { width: 9, height: 9, borderRadius: 5, marginRight: 7 },
  pillText: { color: colors.white, fontWeight: '800', fontSize: 15 },
  earnRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 12 },
  earnLabel: { fontSize: 14, color: colors.gray, fontWeight: '600' },
  earnValue: { fontSize: 30, fontWeight: '800', color: colors.black },
  earnTrips: { fontSize: 15, color: colors.gray, fontWeight: '600', marginBottom: 6 },
  section: { fontSize: 16, fontWeight: '800', color: colors.black, marginBottom: 10 },
  req: { backgroundColor: colors.surface, borderRadius: radius.md, padding: 14, marginBottom: 10 },
  reqTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  reqPay: { fontSize: 24, fontWeight: '800', color: colors.black },
  reqType: { fontSize: 13, fontWeight: '800', color: colors.black, backgroundColor: colors.yellow, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6, overflow: 'hidden' },
  reqLine: { fontSize: 14, color: colors.ink, marginTop: 2 },
  reqMeta: { fontSize: 13, color: colors.gray, marginTop: 4 },
  bold: { fontWeight: '800' },
  reqDot: { width: 18, height: 18, borderRadius: 9, backgroundColor: colors.yellow, borderWidth: 3, borderColor: colors.black },
  tripTitle: { fontSize: 22, fontWeight: '800', color: colors.black },
  tripSub: { fontSize: 15, color: colors.gray, marginTop: 4, marginBottom: 12 },
  payBox: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.yellowSoft,
    borderRadius: radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 12,
  },
  payLabel: { fontSize: 15, fontWeight: '600', color: colors.black },
  payValue: { fontSize: 22, fontWeight: '800', color: colors.black },
  cancel: { alignSelf: 'center', paddingVertical: 14 },
  cancelText: { color: colors.danger, fontWeight: '700', fontSize: 15 },
  check: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.yellow,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  fare: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.black,
    borderRadius: radius.md,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  fareLabel: { color: colors.white, fontSize: 16, fontWeight: '600' },
  fareValue: { color: colors.yellow, fontSize: 24, fontWeight: '800' },
  pickupDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.white, ...float },
  pickupInner: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.white },
  destSquare: { width: 24, height: 24, borderRadius: 7, backgroundColor: colors.black, alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: colors.white, ...float },
  destInner: { width: 7, height: 7, borderRadius: 2, backgroundColor: colors.yellow },
});
