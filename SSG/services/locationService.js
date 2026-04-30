// ─────────────────────────────────────────────────────────────
// services/locationService.js
//
// GPS location tracking for the smart stick.
//
// REAL HARDWARE FLOW (ESP32 + GPS module e.g. NEO-6M / NEO-8M):
//   ESP32 reads NMEA sentences from GPS module via UART
//   Parses lat/lon and sends over BLE/MQTT as JSON:
//     { "type": "GPS", "lat": 24.4539, "lon": 54.3773, "acc": 5 }
//   App receives via handleIncomingData() and calls updateStickLocation()
//
// SIMULATION MODE (no hardware):
//   Uses the phone's own GPS as a stand-in for the stick's location.
//   Toggle SIMULATE_WITH_PHONE_GPS = true to use phone GPS.
//   Toggle = false to use a fixed demo coordinate (Abu Dhabi by default).
// ─────────────────────────────────────────────────────────────

import * as Location from 'expo-location';

const SIMULATE_WITH_PHONE_GPS = true;

// Default demo coordinate when simulation is off (Abu Dhabi, UAE)
const DEMO_LOCATION = { latitude: 24.4539, longitude: 54.3773, accuracy: 10 };

let _watchSubscription = null;

// ── Request location permissions ─────────────────────────────
export async function requestLocationPermissions() {
  const { status } = await Location.requestForegroundPermissionsAsync();
  return status === 'granted';
}

// ── Get one-shot current location ────────────────────────────
export async function getCurrentLocation() {
  if (!SIMULATE_WITH_PHONE_GPS) return DEMO_LOCATION;

  try {
    const loc = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });
    return {
      latitude:  loc.coords.latitude,
      longitude: loc.coords.longitude,
      accuracy:  loc.coords.accuracy,
    };
  } catch (e) {
    console.warn('[Location] Failed to get location, using demo:', e.message);
    return DEMO_LOCATION;
  }
}

// ── Start continuous location watching ───────────────────────
export async function startLocationWatch(onUpdate) {
  if (_watchSubscription) return; // already watching
  if (!SIMULATE_WITH_PHONE_GPS) {
    // In no-sim mode, just emit demo coords once
    onUpdate(DEMO_LOCATION);
    return;
  }

  try {
    _watchSubscription = await Location.watchPositionAsync(
      {
        accuracy:          Location.Accuracy.High,
        timeInterval:      5000,   // update every 5 seconds
        distanceInterval:  2,      // or every 2 metres
      },
      (loc) => {
        onUpdate({
          latitude:  loc.coords.latitude,
          longitude: loc.coords.longitude,
          accuracy:  loc.coords.accuracy,
          heading:   loc.coords.heading,
          speed:     loc.coords.speed,
          timestamp: loc.timestamp,
        });
      }
    );
  } catch (e) {
    console.warn('[Location] Watch failed:', e.message);
    onUpdate(DEMO_LOCATION);
  }
}

// ── Stop watching ─────────────────────────────────────────────
export function stopLocationWatch() {
  if (_watchSubscription) {
    _watchSubscription.remove();
    _watchSubscription = null;
  }
}

// ── Parse incoming hardware GPS message ──────────────────────
// Called from handleIncomingData() when hardware sends GPS payload.
// Example message: '{"type":"GPS","lat":24.4539,"lon":54.3773,"acc":5}'
export function parseGpsMessage(message) {
  try {
    const data = typeof message === 'string' ? JSON.parse(message) : message;
    if (data.type === 'GPS' && data.lat && data.lon) {
      return { latitude: data.lat, longitude: data.lon, accuracy: data.acc ?? 10 };
    }
  } catch (_) {}
  return null;
}

// ── Format distance between two coords (metres / km) ─────────
export function formatDistance(lat1, lon1, lat2, lon2) {
  const R = 6371000; // Earth radius in metres
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
    Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLon / 2) ** 2;
  const dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  if (dist < 1000) return `${Math.round(dist)} m`;
  return `${(dist / 1000).toFixed(2)} km`;
}

// ── Format coords for display ─────────────────────────────────
export function formatCoords(lat, lon) {
  if (!lat || !lon) return 'Unknown';
  const latDir = lat >= 0 ? 'N' : 'S';
  const lonDir = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${latDir}, ${Math.abs(lon).toFixed(5)}° ${lonDir}`;
}
