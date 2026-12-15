// Ride service layer.
// Everything here is SIMULATED so the app works end to end today.
// When you add a real backend (Supabase, Firebase, your own server), replace
// findDriver / nearbyCars / trip updates with real API + realtime calls.
import * as Location from 'expo-location';

export const DEFAULT_LOCATION = { latitude: 47.6062, longitude: -122.3321 }; // Seattle

export const RIDE_TYPES = [
  { id: 'standard', name: 'Ridely', tagline: 'Affordable, everyday rides', icon: 'car', seats: 4, eta: 3, base: 2.5, perMile: 1.55, perMin: 0.32, minFare: 7.5 },
  { id: 'xl', name: 'Ridely XL', tagline: 'Room for groups up to 6', icon: 'bus', seats: 6, eta: 6, base: 3.75, perMile: 2.3, perMin: 0.45, minFare: 11 },
  { id: 'black', name: 'Ridely Black', tagline: 'Premium cars, top drivers', icon: 'car-sport', seats: 4, eta: 8, base: 7, perMile: 3.4, perMin: 0.6, minFare: 18 },
];

const DRIVERS = [
  { name: 'Marcus Johnson', rating: 4.94, trips: 3812, car: 'Toyota Camry', color: 'Black', plate: '8KXR412' },
  { name: 'Aisha Mohamed', rating: 4.97, trips: 2290, car: 'Honda Accord', color: 'White', plate: 'CBF7731' },
  { name: 'Daniel Kim', rating: 4.91, trips: 5104, car: 'Tesla Model 3', color: 'Gray', plate: 'BTZ9088' },
  { name: 'Sofia Ramirez', rating: 4.98, trips: 1477, car: 'Hyundai Sonata', color: 'Silver', plate: 'AWD2265' },
  { name: 'James Carter', rating: 4.89, trips: 6620, car: 'Chevrolet Suburban', color: 'Black', plate: 'DLM5540' },
];

export function distanceMiles(a, b) {
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLon = toRad(b.longitude - a.longitude);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export function tripEstimate(pickup, dest) {
  const miles = Math.max(0.3, distanceMiles(pickup, dest) * 1.3); // road factor
  const minutes = Math.max(4, Math.round(miles * 2.4 + 2));
  return { miles, minutes };
}

export function priceFor(type, est) {
  const p = type.base + type.perMile * est.miles + type.perMin * est.minutes;
  return Math.max(type.minFare, p);
}

export function formatPrice(n) {
  return '$' + n.toFixed(2);
}

export function randomNearby(center, count, spread = 0.012) {
  return Array.from({ length: count }, (_, i) => ({
    id: 'car-' + i + '-' + Math.random().toString(36).slice(2, 7),
    latitude: center.latitude + (Math.random() - 0.5) * spread * 2,
    longitude: center.longitude + (Math.random() - 0.5) * spread * 2,
  }));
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

export function findDriver() {
  return new Promise((resolve) => {
    const d = DRIVERS[Math.floor(Math.random() * DRIVERS.length)];
    setTimeout(() => resolve({ ...d, id: 'drv-' + Date.now() }), 3500);
  });
}

// Simple street-like route (two legs). Swap for a real directions API later.
export function buildRoute(a, b) {
  return [a, { latitude: a.latitude, longitude: b.longitude }, b];
}

export function pointAlong(points, t) {
  const segs = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const len = Math.hypot(
      points[i + 1].latitude - points[i].latitude,
      points[i + 1].longitude - points[i].longitude
    );
    segs.push(len);
    total += len;
  }
  if (total === 0) return points[points.length - 1];
  let target = Math.min(1, Math.max(0, t)) * total;
  for (let i = 0; i < segs.length; i++) {
    if (target <= segs[i] || i === segs.length - 1) {
      const f = segs[i] === 0 ? 1 : Math.min(1, target / segs[i]);
      return {
        latitude: points[i].latitude + (points[i + 1].latitude - points[i].latitude) * f,
        longitude: points[i].longitude + (points[i + 1].longitude - points[i].longitude) * f,
      };
    }
    target -= segs[i];
  }
  return points[points.length - 1];
}
