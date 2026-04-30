// ─────────────────────────────────────────────────────────────
// services/sensorService.js
// Parses every JSON message the ESP32-S3 sends over BLE.
// Also manages sensor state and derived values.
// ─────────────────────────────────────────────────────────────

// ── Default sensor state ──────────────────────────────────────
export const DEFAULT_SENSOR_STATE = {
  lidar:   { dist: null, warning: false },          // cm
  ir:      { left: false, right: false },            // obstacle flags
  gps:     { lat: null, lon: null, acc: 10, spd: 0, valid: false },
  battery: { level: 75, charging: false, voltage: 3.7 },
  motors:  { vibEnabled: true },
  audio:   { audEnabled: true },
};

// ── LiDAR thresholds ──────────────────────────────────────────
export const LIDAR_ZONES = {
  CLEAR:   { min: 80, label: 'Clear',    color: '#00E676' },
  CAUTION: { min: 40, label: 'Caution',  color: '#FFB300' },
  DANGER:  { min: 0,  label: 'Obstacle', color: '#FF3B30' },
};

export function getLidarZone(distCm) {
  if (!distCm || distCm <= 0) return null;
  if (distCm >= LIDAR_ZONES.CLEAR.min)   return LIDAR_ZONES.CLEAR;
  if (distCm >= LIDAR_ZONES.CAUTION.min) return LIDAR_ZONES.CAUTION;
  return LIDAR_ZONES.DANGER;
}

export function getLidarBar(distCm, maxCm = 300) {
  if (!distCm || distCm <= 0) return 0;
  return Math.min(100, Math.round((distCm / maxCm) * 100));
}

// ── Master message parser ──────────────────────────────────────
// Returns { type, payload } or null if unrecognised.
export function parseHardwareMessage(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const msg = raw.trim();

  // Plain string signals
  if (msg === 'FALL_DETECTED') return { type: 'FALL' };

  // JSON signals
  try {
    const obj = JSON.parse(msg);
    const t   = obj.type;

    if (t === 'GPS') {
      return {
        type: 'GPS',
        payload: {
          lat:   parseFloat(obj.lat),
          lon:   parseFloat(obj.lon),
          acc:   parseFloat(obj.acc ?? 10),
          spd:   parseFloat(obj.spd ?? 0),
          valid: true,
        },
      };
    }

    if (t === 'BAT') {
      return {
        type: 'BAT',
        payload: {
          level:    Math.max(0, Math.min(100, parseInt(obj.lvl ?? obj.level ?? 75))),
          charging: !!obj.chg,
          voltage:  parseFloat(obj.v ?? 3.7),
        },
      };
    }

    if (t === 'LIDAR') {
      const dist = parseInt(obj.dist);
      return {
        type: 'LIDAR',
        payload: {
          dist,
          warning: dist > 0 && dist < 80,
          zone:    getLidarZone(dist),
        },
      };
    }

    if (t === 'IR') {
      return {
        type: 'IR',
        payload: {
          left:  parseInt(obj.l) === 1,
          right: parseInt(obj.r) === 1,
        },
      };
    }

    if (t === 'STATUS') {
      return {
        type: 'STATUS',
        payload: {
          vibEnabled: obj.vib !== false,
          audEnabled: obj.aud !== false,
        },
      };
    }
  } catch (_) {}

  return null;
}

// ── Format helpers ────────────────────────────────────────────
export function formatDist(cm) {
  if (!cm || cm <= 0) return '—';
  if (cm >= 100) return `${(cm / 100).toFixed(1)} m`;
  return `${cm} cm`;
}

export function formatSpeed(kmh) {
  if (!kmh || kmh <= 0) return '0 km/h';
  return `${kmh.toFixed(1)} km/h`;
}

export function formatCoords(lat, lon) {
  if (!lat || !lon) return 'No fix';
  const la = lat >= 0 ? 'N' : 'S';
  const lo = lon >= 0 ? 'E' : 'W';
  return `${Math.abs(lat).toFixed(5)}° ${la},  ${Math.abs(lon).toFixed(5)}° ${lo}`;
}
