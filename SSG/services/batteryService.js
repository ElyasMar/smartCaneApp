// ─────────────────────────────────────────────────────────────
// services/batteryService.js
//
// Stick battery level tracking + notifications.
//
// REAL HARDWARE FLOW (ESP32):
//   ESP32 reads battery voltage via ADC pin (voltage divider on LiPo)
//   Converts to percentage, sends over BLE/MQTT as JSON:
//     { "type": "BATTERY", "level": 87, "charging": false }
//   App receives via handleIncomingData() and calls updateBatteryLevel()
//
// SIMULATION MODE:
//   Battery starts at 75%, drains 1% every 30 seconds,
//   charges 2% every 15 seconds when "charging" is toggled on.
// ─────────────────────────────────────────────────────────────

import * as Notifications from 'expo-notifications';

// ── Thresholds ────────────────────────────────────────────────
export const BATTERY_THRESHOLDS = {
  CRITICAL: 10,   // red — urgent alert
  LOW:      20,   // orange — warning
  GOOD:     50,   // yellow — normal
  FULL:     95,   // green — notify fully charged
};

// ── Battery level → visual state ─────────────────────────────
export function getBatteryState(level, charging) {
  if (charging && level >= BATTERY_THRESHOLDS.FULL) return 'full';
  if (charging) return 'charging';
  if (level <= BATTERY_THRESHOLDS.CRITICAL) return 'critical';
  if (level <= BATTERY_THRESHOLDS.LOW)      return 'low';
  if (level >= BATTERY_THRESHOLDS.GOOD)     return 'good';
  return 'medium';
}

export function getBatteryColor(state) {
  return {
    full:     '#00E676',
    charging: '#4FC3F7',
    good:     '#00E676',
    medium:   '#FFB300',
    low:      '#FF8C00',
    critical: '#FF3B30',
  }[state] ?? '#8DA0BE';
}

export function getBatteryIcon(state) {
  return {
    full:     '🔋',
    charging: '⚡',
    good:     '🔋',
    medium:   '🔋',
    low:      '🪫',
    critical: '🪫',
  }[state] ?? '🔋';
}

// ── Notification helpers ──────────────────────────────────────
let _lastNotifiedLow      = false;
let _lastNotifiedCritical = false;
let _lastNotifiedFull     = false;

export async function checkBatteryNotifications(level, charging) {
  // Reset flags when level changes zones
  if (level > BATTERY_THRESHOLDS.LOW)     _lastNotifiedLow      = false;
  if (level > BATTERY_THRESHOLDS.CRITICAL) _lastNotifiedCritical = false;
  if (level < BATTERY_THRESHOLDS.FULL)    _lastNotifiedFull     = false;

  // Fully charged
  if (charging && level >= BATTERY_THRESHOLDS.FULL && !_lastNotifiedFull) {
    _lastNotifiedFull = true;
    await sendBatteryNotification(
      '🔋 Stick Fully Charged',
      'Your smart stick battery is at 100%. You can unplug it.',
      'high'
    );
    return;
  }

  // Critical battery
  if (!charging && level <= BATTERY_THRESHOLDS.CRITICAL && !_lastNotifiedCritical) {
    _lastNotifiedCritical = true;
    await sendBatteryNotification(
      '🪫 Critical Battery!',
      `Stick battery at ${level}%. Charge immediately to avoid shutoff.`,
      'max'
    );
    return;
  }

  // Low battery
  if (!charging && level <= BATTERY_THRESHOLDS.LOW && !_lastNotifiedLow) {
    _lastNotifiedLow = true;
    await sendBatteryNotification(
      '🔋 Low Battery Warning',
      `Stick battery is at ${level}%. Please charge soon.`,
      'high'
    );
  }
}

async function sendBatteryNotification(title, body, priority = 'high') {
  await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data:     { type: 'BATTERY' },
      sound:    'default',
      priority,
      ...(priority === 'max' && { vibrate: [0, 300, 100, 300] }),
    },
    trigger: null,
  });
}

// ── Parse incoming hardware battery message ───────────────────
// Example: '{"type":"BATTERY","level":42,"charging":false}'
export function parseBatteryMessage(message) {
  try {
    const data = typeof message === 'string' ? JSON.parse(message) : message;
    if (data.type === 'BATTERY' && typeof data.level === 'number') {
      return { level: Math.max(0, Math.min(100, data.level)), charging: !!data.charging };
    }
  } catch (_) {}
  return null;
}

// ── Simulation engine ─────────────────────────────────────────
// Returns a cleanup function. Calls onUpdate(level, charging) on each tick.
export function startBatterySimulation(initialLevel = 75, onUpdate) {
  let level    = initialLevel;
  let charging = false;

  const drain = setInterval(() => {
    if (charging) {
      level = Math.min(100, level + 2);
    } else {
      level = Math.max(0, level - 1);
    }
    onUpdate(level, charging);
    checkBatteryNotifications(level, charging);
  }, 30000); // tick every 30 seconds

  // Expose toggle so UI can flip charging state
  const toggle = () => { charging = !charging; };

  // Immediate first callback
  onUpdate(level, charging);

  return { stop: () => clearInterval(drain), toggle, getCharging: () => charging };
}
