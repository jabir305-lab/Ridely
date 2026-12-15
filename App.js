import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import * as Location from 'expo-location';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { colors } from './theme';
import {
  DEFAULT_LOCATION,
  RIDE_TYPES,
  tripEstimate,
  priceFor,
  randomNearby,
  findDriver,
  buildRoute,
  pointAlong,
} from './api';
import { CircleButton } from './ui';
import AuthScreen from './AuthScreen';
import SearchScreen from './SearchScreen';
import MenuScreen from './MenuScreen';
import HomeSheet from './HomeSheet';
import RideOptionsSheet from './RideOptionsSheet';
import SearchingSheet from './SearchingSheet';
import TripSheet from './TripSheet';
import CompleteSheet from './CompleteSheet';

// Demo timings (ms). Real trips would be driven by live driver GPS from your backend.
const ENROUTE_MS = 15000;
const ARRIVED_WAIT_MS = 5000;
const TRIP_MS = 22000;

export default function App() {
  return (
    <SafeAreaProvider>
      <Main />
    </SafeAreaProvider>
  );
}

function CarMarker() {
  return (
    <View style={styles.car}>
      <Ionicons name="car-sport" size={16} color={colors.yellow} />
    </View>
  );
}

function Main() {
  const insets = useSafeAreaInsets();
  const mapRef = useRef(null);
  const runRef = useRef(0);

  const [user, setUser] = useState(null);
  const [phase, setPhase] = useState('home'); // home | options | searching | enroute | arrived | ontrip | complete
  const [searchOpen, setSearchOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const [pickup, setPickup] = useState(DEFAULT_LOCATION);
  const [pickupLabel, setPickupLabel] = useState('Current location');
  const [dest, setDest] = useState(null);
  const [selectedType, setSelectedType] = useState(RIDE_TYPES[0].id);
  const [nearby, setNearby] = useState([]);

  const [driver, setDriver] = useState(null);
  const [driverStart, setDriverStart] = useState(null);
  const [driverPos, setDriverPos] = useState(null);
  const [progress, setProgress] = useState(0);

  const [trips, setTrips] = useState([]);
  const [recent, setRecent] = useState([]);

  const estimate = useMemo(() => (dest ? tripEstimate(pickup, dest.coords) : null), [pickup, dest]);
  const rideType = RIDE_TYPES.find((t) => t.id === selectedType) || RIDE_TYPES[0];
  const fare = estimate ? priceFor(rideType, estimate) : 0;

  // Get the rider's location once they're signed in.
  useEffect(() => {
    if (!user) return;
    (async () => {
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Location is off', 'Turn on location in Settings to set your pickup automatically.');
          return;
        }
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const c = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
        setPickup(c);
        mapRef.current?.animateToRegion({ ...c, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 600);
        const [a] = await Location.reverseGeocodeAsync(c);
        if (a) setPickupLabel(a.name || [a.streetNumber, a.street].filter(Boolean).join(' ') || 'Current location');
      } catch (e) {}
    })();
  }, [user]);

  useEffect(() => {
    setNearby(randomNearby(pickup, 6));
  }, [pickup]);

  // Keep the camera framed on what matters for each stage.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const pad = { top: insets.top + 90, right: 60, bottom: 460, left: 60 };
    const t = setTimeout(() => {
      if (phase === 'home') {
        map.animateToRegion({ ...pickup, latitudeDelta: 0.02, longitudeDelta: 0.02 }, 500);
      } else if ((phase === 'options' || phase === 'searching' || phase === 'ontrip') && dest) {
        map.fitToCoordinates([pickup, dest.coords], { edgePadding: pad, animated: true });
      } else if (phase === 'enroute' && driverStart) {
        map.fitToCoordinates([driverStart, pickup], { edgePadding: pad, animated: true });
      }
    }, 250);
    return () => clearTimeout(t);
  }, [phase, dest, driverStart]);

  // Simulated driver movement.
  useEffect(() => {
    if (phase === 'arrived') {
      const t = setTimeout(() => setPhase('ontrip'), ARRIVED_WAIT_MS);
      return () => clearTimeout(t);
    }
    if (phase !== 'enroute' && phase !== 'ontrip') return;
    if (phase === 'enroute' && !driverStart) return;
    if (phase === 'ontrip' && !dest) return;

    const route = phase === 'enroute' ? buildRoute(driverStart, pickup) : buildRoute(pickup, dest.coords);
    const duration = phase === 'enroute' ? ENROUTE_MS : TRIP_MS;
    const started = Date.now();
    setProgress(0);
    setDriverPos(route[0]);

    const id = setInterval(() => {
      const t = Math.min(1, (Date.now() - started) / duration);
      setProgress(t);
      setDriverPos(pointAlong(route, t));
      if (t >= 1) {
        clearInterval(id);
        setPhase(phase === 'enroute' ? 'arrived' : 'complete');
      }
    }, 200);
    return () => clearInterval(id);
  }, [phase]);

  const resetRide = () => {
    runRef.current += 1;
    setPhase('home');
    setDest(null);
    setDriver(null);
    setDriverStart(null);
    setDriverPos(null);
    setProgress(0);
  };

  const chooseDestination = (place) => {
    setDest(place);
    setSearchOpen(false);
    setRecent((r) => [place, ...r.filter((p) => p.id !== place.id)].slice(0, 6));
    setPhase('options');
  };

  const confirmRide = async () => {
    const run = ++runRef.current;
    setPhase('searching');
    const d = await findDriver();
    if (run !== runRef.current) return; // rider cancelled while we were searching
    setDriver(d);
    setDriverStart(randomNearby(pickup, 1, 0.014)[0]);
    setPhase('enroute');
  };

  const cancelRide = () => {
    Alert.alert('Cancel ride?', phase === 'searching' ? '' : 'Your driver is already on the way.', [
      { text: 'Keep ride', style: 'cancel' },
      { text: 'Cancel ride', style: 'destructive', onPress: resetRide },
    ]);
  };

  const finishRide = ({ rating, tip }) => {
    setTrips((t) => [
      {
        id: 'trip-' + Date.now(),
        date: Date.now(),
        dest,
        typeName: rideType.name,
        driverName: driver.name,
        total: fare + tip,
        rating,
      },
      ...t,
    ]);
    resetRide();
  };

  if (!user) {
    return (
      <>
        <StatusBar style="light" />
        <AuthScreen onDone={setUser} />
      </>
    );
  }

  const showNearby = phase === 'home' || phase === 'options' || phase === 'searching';
  const showDriver = driverPos && (phase === 'enroute' || phase === 'arrived' || phase === 'ontrip');
  const showPickup = phase !== 'home' && phase !== 'ontrip' && phase !== 'complete';
  const showDest = dest && phase !== 'home';

  let routeLine = null;
  if (dest && (phase === 'options' || phase === 'searching')) routeLine = buildRoute(pickup, dest.coords);
  if (phase === 'enroute' && driverStart) routeLine = buildRoute(driverStart, pickup);
  if (phase === 'ontrip' && dest) routeLine = buildRoute(pickup, dest.coords);

  const minutesLeft =
    phase === 'enroute'
      ? Math.ceil(rideType.eta * (1 - progress))
      : estimate
      ? Math.ceil(estimate.minutes * (1 - progress))
      : 0;

  return (
    <View style={styles.wrap}>
      <StatusBar style="dark" />
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={{ ...pickup, latitudeDelta: 0.02, longitudeDelta: 0.02 }}
        showsUserLocation={phase === 'home'}
        showsMyLocationButton={false}
        showsPointsOfInterest={false}
        showsCompass={false}
        userInterfaceStyle="light"
      >
        {showNearby &&
          nearby.map((c) => (
            <Marker key={c.id} coordinate={c} anchor={{ x: 0.5, y: 0.5 }}>
              <CarMarker />
            </Marker>
          ))}

        {routeLine && <Polyline coordinates={routeLine} strokeColor={colors.black} strokeWidth={5} />}

        {showPickup && (
          <Marker coordinate={pickup} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <View style={styles.pickupDot}>
              <View style={styles.pickupInner} />
            </View>
          </Marker>
        )}

        {showDest && (
          <Marker coordinate={dest.coords} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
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
          <CircleButton icon="menu" onPress={() => setMenuOpen(true)} />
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
        <HomeSheet name={user.name} recent={recent} onSearch={() => setSearchOpen(true)} onPickRecent={chooseDestination} />
      )}
      {phase === 'options' && estimate && (
        <RideOptionsSheet
          estimate={estimate}
          selected={selectedType}
          onSelect={setSelectedType}
          onConfirm={confirmRide}
          destTitle={dest.title}
        />
      )}
      {phase === 'searching' && <SearchingSheet typeName={rideType.name} onCancel={cancelRide} />}
      {(phase === 'enroute' || phase === 'arrived' || phase === 'ontrip') && driver && (
        <TripSheet
          phase={phase}
          driver={driver}
          minutesLeft={minutesLeft}
          progress={progress}
          destTitle={dest.title}
          onCancel={cancelRide}
        />
      )}
      {phase === 'complete' && driver && (
        <CompleteSheet driver={driver} fare={fare} destTitle={dest.title} onDone={finishRide} />
      )}

      {searchOpen && (
        <SearchScreen
          pickupLabel={pickupLabel}
          recent={recent}
          onClose={() => setSearchOpen(false)}
          onSelect={chooseDestination}
        />
      )}

      {menuOpen && (
        <>
          <StatusBar style="light" />
          <MenuScreen
            user={user}
            trips={trips}
            onClose={() => setMenuOpen(false)}
            onSignOut={() => {
              setMenuOpen(false);
              resetRide();
              setUser(null);
            }}
            onDeleteAccount={() => {
              setMenuOpen(false);
              resetRide();
              setTrips([]);
              setRecent([]);
              setUser(null);
            }}
          />
        </>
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
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.black,
    borderWidth: 2,
    borderColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupDot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pickupInner: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.white },
  destSquare: {
    width: 22,
    height: 22,
    backgroundColor: colors.black,
    alignItems: 'center',
    justifyContent: 'center',
  },
  destInner: { width: 8, height: 8, backgroundColor: colors.yellow },
});
