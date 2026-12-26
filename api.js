// Everything the app asks the Ridely backend (Supabase) to do.
// Prices are always worked out by the server (see supabase-setup.sql).
import * as Location from 'expo-location';
import { supabase } from './supabase';

export const DEFAULT_LOCATION = { latitude: 47.6062, longitude: -122.3321 }; // Seattle
export const ACTIVE = ['requested', 'accepted', 'arrived', 'ontrip'];

export const RIDE_TYPES = [
  { id: 'standard', name: 'Ridely', tagline: 'Affordable, everyday rides', icon: 'car', seats: 4 },
  { id: 'xl', name: 'Ridely XL', tagline: 'Room for groups up to 6', icon: 'bus', seats: 6 },
  { id: 'black', name: 'Ridely Black', tagline: 'Premium cars, top drivers', icon: 'car-sport', seats: 4 },
];
export const typeInfo = (id) => RIDE_TYPES.find((t) => t.id === id) || RIDE_TYPES[0];

function check({ data, error }) {
  if (error) throw new Error(error.message || 'Something went wrong');
  return data;
}

// ---------- helpers ----------
export function distanceMiles(a, b) {
  if (!a || !b) return 0;
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function etaMinutes(a, b) {
  return Math.max(1, Math.round(distanceMiles(a, b) * 1.3 * 2.4 + 1));
}

export function formatPrice(n) {
  return '$' + Number(n || 0).toFixed(2);
}

export const pickupOf = (r) => ({ latitude: r.pickup_lat, longitude: r.pickup_lng });
export const destOf = (r) => ({ latitude: r.dest_lat, longitude: r.dest_lng });
export const posOf = (p) => (p && p.lat != null ? { latitude: p.lat, longitude: p.lng } : null);

export function buildRoute(a, b) {
  return [a, { latitude: a.latitude, longitude: b.longitude }, b];
}

// Real address search using Apple's geocoder on iOS (no API key needed).
export async function searchPlaces(query) {
  const q = (query || '').trim();
  if (q.length < 3) return [];
  try {
    const results = (await Location.geocodeAsync(q)).slice(0, 5);
    return await Promise.all(
      results.map(async (r, i) => {
        let title = q;
        let subtitle = '';
        try {
          const [a] = await Location.reverseGeocodeAsync({ latitude: r.latitude, longitude: r.longitude });
          if (a) {
            title = a.name || [a.streetNumber, a.street].filter(Boolean).join(' ') || q;
            subtitle = [a.street && a.name !== a.street ? a.street : null, a.city, a.region]
              .filter(Boolean)
              .join(', ');
          }
        } catch (e) {}
        return {
          id: `${r.latitude.toFixed(5)},${r.longitude.toFixed(5)},${i}`,
          title,
          subtitle,
          coords: { latitude: r.latitude, longitude: r.longitude },
        };
      })
    );
  } catch (e) {
    return [];
  }
}

// ---------- sign-in ----------
export async function signUp(email, password) {
  const data = check(await supabase.auth.signUp({ email: email.trim().toLowerCase(), password }));
  if (!data.session) {
    throw new Error('Account created, but email confirmation is turned on in Supabase. Turn it off, then sign in.');
  }
  return data;
}

export async function signIn(email, password) {
  return check(await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password }));
}

export async function signOut() {
  await supabase.auth.signOut();
}

// ---------- profiles ----------
export async function getProfile(id) {
  return check(await supabase.from('profiles').select('*').eq('id', id).maybeSingle());
}

export async function updateMyProfile(id, fields) {
  return check(await supabase.from('profiles').update(fields).eq('id', id).select().maybeSingle());
}

// ---------- photos ----------
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
const LOOKUP = new Int16Array(256).fill(-1);
for (let i = 0; i < B64.length; i++) LOOKUP[B64.charCodeAt(i)] = i;

export function base64ToBytes(b64) {
  let n = 0;
  const clean = new Uint8Array(b64.length);
  for (let i = 0; i < b64.length; i++) {
    const v = LOOKUP[b64.charCodeAt(i) & 255];
    if (v >= 0) clean[n++] = v;
  }
  const out = new Uint8Array(Math.floor((n * 3) / 4));
  let o = 0;
  for (let i = 0; i < n; i += 4) {
    const a = clean[i];
    const b = i + 1 < n ? clean[i + 1] : 0;
    const c = i + 2 < n ? clean[i + 2] : 0;
    const d = i + 3 < n ? clean[i + 3] : 0;
    const triple = (a << 18) | (b << 12) | (c << 6) | d;
    if (o < out.length) out[o++] = (triple >> 16) & 255;
    if (o < out.length) out[o++] = (triple >> 8) & 255;
    if (o < out.length) out[o++] = triple & 255;
  }
  return out;
}

export async function uploadImage(bucket, path, base64) {
  const bytes = base64ToBytes(base64);
  check(await supabase.storage.from(bucket).upload(path, bytes.buffer, { contentType: 'image/jpeg', upsert: true }));
  return path;
}

export function avatarUrl(path) {
  if (!path) return null;
  return supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl;
}

export async function setMyPhoto(profileId, base64) {
  const path = await uploadImage('avatars', `${profileId}/avatar-${Date.now()}.jpg`, base64);
  return check(await supabase.rpc('set_my_photo', { p_path: path }));
}

export async function requestRideTypes(types) {
  return check(await supabase.rpc('request_ride_types', { p_types: types }));
}

export async function setEnabledTypes(types) {
  return check(await supabase.rpc('set_enabled_types', { p_types: types }));
}

export async function hasDriverApplication(profileId) {
  const rows = check(await supabase.from('driver_applications').select('id').eq('id', profileId).limit(1));
  return !!(rows && rows.length);
}

export async function submitDriverApplication(a) {
  check(
    await supabase.rpc('submit_driver_application', {
      p_legal_name: a.legalName,
      p_phone: a.phone,
      p_dob: a.dob,
      p_license_number: a.licenseNumber,
      p_license_state: a.licenseState,
      p_license_expiry: a.licenseExpiry,
      p_vehicle_year: a.vehicleYear,
      p_make: a.make,
      p_color: a.color,
      p_plate: a.plate,
      p_avatar_path: a.avatarPath,
      p_license_front: a.licenseFrontPath,
      p_license_back: a.licenseBackPath,
      p_registration: a.registrationPath,
      p_insurance: a.insurancePath,
      p_consent: a.consent,
    })
  );
}

export async function deleteMyAccount() {
  check(await supabase.rpc('delete_my_account'));
  await supabase.auth.signOut();
}

export async function nearbyDrivers(center) {
  const since = new Date(Date.now() - 5 * 60 * 1000).toISOString();
  const d = 0.08; // about 5 miles
  const rows = check(
    await supabase
      .from('profiles')
      .select('id, lat, lng')
      .eq('online', true)
      .eq('driver_status', 'approved')
      .gte('location_at', since)
      .gte('lat', center.latitude - d)
      .lte('lat', center.latitude + d)
      .gte('lng', center.longitude - d)
      .lte('lng', center.longitude + d)
      .limit(20)
  );
  return (rows || []).filter((r) => r.lat != null);
}

export async function getDriverCard(driverId) {
  const rows = check(await supabase.rpc('get_driver_card', { p_driver: driverId }));
  const c = rows && rows[0];
  if (!c) return null;
  return {
    name: c.name || 'Your driver',
    car: c.car_make || 'Car',
    color: c.car_color || '',
    plate: c.plate || '',
    rating: Number(c.rating || 5),
    trips: Number(c.trips || 0),
    photo: avatarUrl(c.avatar_url),
    year: c.vehicle_year || null,
  };
}

// ---------- rides ----------
export async function getQuotes(pickup, dest) {
  const rows = check(
    await supabase.rpc('get_quotes', {
      plat: pickup.latitude,
      plng: pickup.longitude,
      dlat: dest.latitude,
      dlng: dest.longitude,
    })
  );
  const map = {};
  (rows || []).forEach((r) => {
    map[r.ride_type] = {
      fare: Number(r.fare),
      driverPay: Number(r.driver_pay),
      fee: Number(r.platform_fee),
      miles: Number(r.miles),
      minutes: Number(r.minutes),
    };
  });
  return map;
}

export async function requestRide({ type, pickup, pickupLabel, dest }) {
  return check(
    await supabase
      .from('rides')
      .insert({
        ride_type: type,
        pickup_lat: pickup.latitude,
        pickup_lng: pickup.longitude,
        pickup_label: pickupLabel,
        dest_lat: dest.coords.latitude,
        dest_lng: dest.coords.longitude,
        dest_label: dest.title,
      })
      .select()
      .single()
  );
}

export async function getRide(id) {
  return check(await supabase.from('rides').select('*').eq('id', id).maybeSingle());
}

export async function getMyActiveRide(userId, as = 'rider') {
  const col = as === 'driver' ? 'driver_id' : 'rider_id';
  const rows = check(
    await supabase
      .from('rides')
      .select('*')
      .eq(col, userId)
      .in('status', ACTIVE)
      .order('created_at', { ascending: false })
      .limit(1)
  );
  return rows && rows[0] ? rows[0] : null;
}

export async function cancelRide(id) {
  check(await supabase.rpc('cancel_ride', { p_ride: id }));
}

export async function rateRide(id, rating, tip) {
  check(await supabase.rpc('rate_ride', { p_ride: id, p_rating: rating, p_tip: tip }));
}

export async function myTrips(userId) {
  return (
    check(
      await supabase
        .from('rides')
        .select('*')
        .or(`rider_id.eq.${userId},driver_id.eq.${userId}`)
        .in('status', ['completed', 'cancelled'])
        .order('created_at', { ascending: false })
        .limit(50)
    ) || []
  );
}

// ---------- driver ----------
export async function openRequests() {
  const since = new Date(Date.now() - 10 * 60 * 1000).toISOString();
  return (
    check(
      await supabase
        .from('rides')
        .select('*')
        .eq('status', 'requested')
        .gte('created_at', since)
        .order('created_at', { ascending: true })
        .limit(20)
    ) || []
  );
}

export async function acceptRide(id) {
  return check(await supabase.rpc('accept_ride', { p_ride: id }));
}

export async function driverUpdateRide(id, status) {
  return check(await supabase.rpc('driver_update_ride', { p_ride: id, p_status: status }));
}
