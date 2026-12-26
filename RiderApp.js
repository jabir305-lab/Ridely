import React, { useEffect, useRef, useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import * as Location from 'expo-location';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { colors, float } from './theme';
import {
  DEFAULT_LOCATION,
  typeInfo,
  buildRoute,
  nearbyDrivers,
  getQuotes,
  requestRide,
  getRide,
  getMyActiveRide,
  cancelRide,
  rateRide,
  getDriverCard,
  getProfile,
  pickupOf,
  destOf,
  posOf,
  etaMinutes,
  distanceMiles,
} from './api';
import { CircleButton } from './ui';
import SearchScreen from './SearchScreen';
import HomeSheet from './HomeSheet';
import RideOptionsSheet from './RideOptionsSheet';
import SearchingSheet from './SearchingSheet';
import TripSheet from './TripSheet';
import CompleteSheet from './CompleteSheet';

const NO_DRIVER_TIMEOUT_MS = 3 * 60 * 1000;
const TRACKED = ['searching', 'enroute', 'arrived', 'ontrip'];
const PHASE_FOR = { requested: 'searching', accepted: 'enroute', arrived: 'arrived', ontrip: 'ontrip', completed: 'complete' };

export function CarMarker() {
  return (
    <View style={styles.car}>
      <Ionicons name="car-sport" size={17} color={colors.black} />
    </View>
  );
}

export default function RiderApp({ profile, onOpenMenu }) {
  const insets = useSafeAreaInsets();
  const mapRef = useRef(null);
  const cardFor = useRef(null);
  const startDist = useRef({ phase: null, d: 0 });

  const [phase, setPhase] = useState('home'); // home | options | searching | enroute | arrived | ontrip | complete
  const [searchOpen, setSearchOpen] = useState(false);
  const [pickup, setPickup] = useState(DEFAULT_LOCATION);
  const [pickupLabel, setPickupLabel] = useState('Current location');
  const [dest, setDest] = useState(null); // { title, subtitle, coords }
  const [selectedType, setSelectedType] = useState('standard');
  const [quotes, setQuotes] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [nearby, setNearby] = useState([]);
  const [recent, setRecent] = useState([]);
  const [ride, setRide] = useState(null);
  const [driverCard, setDriverCard] = useState(null);
  const [driverPos, setDriverPos] = useState(null);
  const rideRef = useRef(null);
  rideRef.current = ride;

  // Rider location
  useEffect(() => {
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Location is off', 'Turn on location for Ridely in Settings so we can set your pickup spot.');
          return;
        }
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const c = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
        if (rideRef.current) return; // a restored ride keeps its own pickup
        setPickup(c);
        mapRef.current?.animateToRegion({ ...c, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 600);
        const [a] = await Location.reverseGeocodeAsync(c);
        if (a) setPickupLabel(a.name || [a.streetNumber, a.street].filter(Boolean).join(' ') || 'Current location');
      } catch (e) {}
    })();
  }, []);

  // Pick up where we left off if a ride is in progress
  useEffect(() => {
    getMyActiveRide(profile.id, 'rider')
      .then((r) => {
        if (!r) return;
        setRide(r);
        setPickup(pickupOf(r));
        setPickupLabel(r.pickup_label || 'Pickup');
        setDest({ title: r.dest_label || 'Destination', subtitle: '', coords: destOf(r) });
        setSelectedType(r.ride_type);
        setPhase(PHASE_FOR[r.status] || 'searching');
      })
      .catch(() => {});
  }, [profile.id]);

  // Nearby online drivers
  useEffect(() => {
    if (!['home', 'options', 'searching'].includes(phase)) return;
    let alive = true;
    const load = () =>
      nearbyDrivers(pickup)
        .then((d) => alive && setNearby(d))
        .catch(() => {});
    load();
    const id = setInterval(load, 10000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [phase, pickup.latitude, pickup.longitude]);

  // Prices from the server
  useEffect(() => {
    if (phase !== 'options' || !dest) return;
    let alive = true;
    setQuotes(null);
    setError('');
    getQuotes(pickup, dest.coords)
      .then((q) => alive && setQuotes(q))
      .catch((e) => alive && setError('Could not get prices. ' + e.message));
    return () => {
      alive = false;
    };
  }, [phase, dest, pickup.latitude, pickup.longitude]);

  const resetRide = () => {
    cardFor.current = null;
    setRide(null);
    setDest(null);
    setQuotes(null);
    setDriverCard(null);
    setDriverPos(null);
    setError('');
    setBusy(false);
    setPhase('home');
  };

  // Follow the ride: status changes and the driver's position
  const tracking = !!ride && TRACKED.includes(phase);
  useEffect(() => {
    if (!tracking) return;
    let alive = true;
    const tick = async () => {
      try {
        const r = await getRide(ride.id);
        if (!alive || !r) return;
        if (r.status === 'cancelled') {
          alive = false;
          Alert.alert(
            r.cancelled_by === 'driver' ? 'Your driver cancelled' : 'Ride cancelled',
            r.cancelled_by === 'driver' ? 'Sorry about that. You can request another ride.' : ''
          );
          resetRide();
          return;
        }
        if (r.status === 'requested' && Date.now() - new Date(r.created_at).getTime() > NO_DRIVER_TIMEOUT_MS) {
          alive = false;
          cancelRide(r.id).catch(() => {});
          Alert.alert('No drivers available', 'No driver accepted your request. Please try again in a few minutes.');
          resetRide();
          return;
        }
        setRide(r);
        if (r.driver_id) {
          if (cardFor.current !== r.driver_id) {
            cardFor.current = r.driver_id;
            const c = await getDriverCard(r.driver_id);
            if (alive && c) setDriverCard(c);
          }
          const p = await getProfile(r.driver_id);
          if (alive) setDriverPos(posOf(p));
        }
        const next = PHASE_FOR[r.status];
        if (alive && next) setPhase(next);
      } catch (e) {}
    };
    tick();
    const id = setInterval(tick, 3000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [tracking, ride && ride.id]);

  // Keep the camera on what matters
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pad = { top: insets.top + 90, right: 60, bottom: 470, left: 60 };
    const t = setTimeout(() => {
      if (phase === 'home') {
        map.animateToRegion({ ...pickup, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 500);
      } else if (dest && (phase === 'options' || phase === 'searching' || phase === 'ontrip')) {
        map.fitToCoordinates([pickup, dest.coords], { edgePadding: pad, animated: true });
      } else if (phase === 'enroute' && driverPos) {
        map.fitToCoordinates([driverPos, pickup], { edgePadding: pad, animated: true });
      }
    }, 250);
    return () => clearTimeout(t);
  }, [phase, dest, !!driverPos]);

  const chooseDestination = (place) => {
    setDest(place);
    setSearchOpen(false);
    setRecent((r) => [place, ...r.filter((p) => p.id !== place.id)].slice(0, 6));
    setPhase('options');
  };

  const confirmRide = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await requestRide({ type: selectedType, pickup, pickupLabel, dest });
      setRide(r);
      setPhase('searching');
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const askCancel = () => {
    Alert.alert('Cancel ride?', phase === 'searching' ? '' : 'Your driver is already on the way.', [
      { text: 'Keep ride', style: 'cancel' },
      {
        text: 'Cancel ride',
        style: 'destructive',
        onPress: async () => {
          if (ride) await cancelRide(ride.id).catch(() => {});
          resetRide();
        },
      },
    ]);
  };

  const finishRide = async ({ rating, tip }) => {
    if (ride) await rateRide(ride.id, rating, tip).catch(() => {});
    resetRide();
  };

  // Trip progress for the bar and ETA
  let target = null;
  if (phase === 'enroute') target = pickup;
  if (phase === 'ontrip' && dest) target = dest.coords;
  let minutesLeft = 0;
  let progress = 0;
  if (target && driverPos) {
    const d = distanceMiles(driverPos, target);
    if (startDist.current.phase !== phase || startDist.current.d < d) startDist.current = { phase, d: Math.max(d, 0.01) };
    progress = Math.min(1, Math.max(0, 1 - d / startDist.current.d));
    minutesLeft = etaMinutes(driverPos, target);
  } else if (phase === 'ontrip' && ride) {
    minutesLeft = ride.est_minutes || 0;
  }

  const showNearby = phase === 'home' || phase === 'options' || phase === 'searching';
  const showDriver = driverPos && (phase === 'enroute' || phase === 'arrived' || phase === 'ontrip');
  const showPickup = phase !== 'home' && phase !== 'ontrip' && phase !== 'complete';
  const showDest = dest && phase !== 'home';

  let routeLine = null;
  if (dest && (phase === 'options' || phase === 'searching')) routeLine = buildRoute(pickup, dest.coords);
  if (phase === 'enroute' && driverPos) routeLine = buildRoute(driverPos, pickup);
  if (phase === 'ontrip' && dest) routeLine = buildRoute(driverPos || pickup, dest.coords);

  const type = typeInfo(selectedType);

  return (
    <View style={styles.wrap}>
      <StatusBar style="dark" />
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...pickup, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
        showsUserLocation={phase === 'home' || phase === 'ontrip'}
        showsMyLocationButton={false}
        showsPointsOfInterest={false}
        showsCompass={false}
        userInterfaceStyle="light"
        mapType="mutedStandard"
      >
        {showNearby &&
          nearby.map((c) => (
            <Marker key={c.id} coordinate={{ latitude: c.lat, longitude: c.lng }} anchor={{ x: 0.5, y: 0.5 }}>
              <CarMarker />
            </Marker>
          ))}

        {routeLine && <Polyline coordinates={routeLine} strokeColor={colors.black} strokeWidth={6} lineCap="round" lineJoin="round" />}

        {showPickup && (
          <Marker coordinate={pickup} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={styles.pickupDot}>
              <View style={styles.pickupInner} />
            </View>
          </Marker>
        )}

        {showDest && (
          <Marker coordinate={dest.coords} anchor={{ x: 0.5, y: 0.5 }}>
            <View style={styles.destSquare}>
              <View style={styles.destInner} />
            </View>
          </Marker>
        )}

        {showDriver && (
          <Marker coordinate={driverPos} anchor={{ x: 0.5, y: 0.5 }}>
            <CarMarker />
          </Marker>
        )}
      </MapView>

      <View style={[styles.topBar, { top: insets.top + 8 }]}>
        {phase === 'home' ? (
          <CircleButton icon="menu" onPress={onOpenMenu} />
        ) : phase === 'options' ? (
          <CircleButton icon="arrow-back" onPress={resetRide} />
        ) : (
          <View />
        )}
        {phase === 'home' ? (
          <CircleButton
            icon="locate"
            onPress={() =>
              mapRef.current?.animateToRegion({ ...pickup, latitudeDelta: 0.015, longitudeDelta: 0.015 }, 400)
            }
          />
        ) : null}
      </View>

      {phase === 'home' && (
        <HomeSheet
          name={profile.name}
          recent={recent}
          onSearch={() => setSearchOpen(true)}
          onPickRecent={chooseDestination}
        />
      )}
      {phase === 'options' && dest && (
        <RideOptionsSheet
          quotes={quotes}
          selected={selectedType}
          onSelect={setSelectedType}
          onConfirm={confirmRide}
          destTitle={dest.title}
          busy={busy}
          error={error}
        />
      )}
      {phase === 'searching' && <SearchingSheet typeName={type.name} onCancel={askCancel} />}
      {(phase === 'enroute' || phase === 'arrived' || phase === 'ontrip') && driverCard && dest && (
        <TripSheet
          phase={phase}
          driver={driverCard}
          minutesLeft={minutesLeft}
          progress={progress}
          destTitle={dest.title}
          onCancel={askCancel}
        />
      )}
      {phase === 'complete' && driverCard && dest && ride && (
        <CompleteSheet driver={driverCard} fare={Number(ride.fare)} destTitle={dest.title} onDone={finishRide} />
      )}

      {searchOpen && (
        <SearchScreen
          pickupLabel={pickupLabel}
          recent={recent}
          onClose={() => setSearchOpen(false)}
          onSelect={chooseDestination}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: colors.white },
  topBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  car: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: colors.yellow,
    borderWidth: 3,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
    ...float,
  },
  pickupDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.white,
    ...float,
  },
  pickupInner: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.white },
  destSquare: {
    width: 24,
    height: 24,
    borderRadius: 7,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.white,
    ...float,
  },
  destInner: { width: 7, height: 7, borderRadius: 2, backgroundColor: colors.yellow },
});
