// ─────────────────────────────────────────────────────────────
// services/alertService.js
//
// Core fall-detection response engine.
// Handles: push notifications · haptics · TTS · repeated alerts
//
// FUTURE HARDWARE INTEGRATION POINT:
//   ESP32 + MPU6050 → BLE/Wi-Fi → call handleIncomingData(msg)
//   See services/bluetoothService.js for wiring instructions.
// ─────────────────────────────────────────────────────────────

import * as Notifications from 'expo-notifications';
import * as Haptics       from 'expo-haptics';
import * as Speech        from 'expo-speech';
import { Platform }       from 'react-native';

// ── Notification handler (runs even when app is backgrounded) ──
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList:   true,
    shouldPlaySound:  true,
    shouldSetBadge:   true,
    priority: Notifications.AndroidNotificationPriority.MAX,
  }),
});

// ── Repeat interval ───────────────────────────────────────────
const REPEAT_MS = 8000;
let _repeatTimer = null;

// ── Request permissions ───────────────────────────────────────
export async function requestNotificationPermissions() {
  const { status: existing } = await Notifications.getPermissionsAsync();
  let final = existing;
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    final = status;
  }
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('fall-alerts', {
      name:             'Fall Alerts',
      importance:       Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400, 200, 400],
      lightColor:       '#FF3B30',
      sound:            'default',
      enableVibrate:    true,
      showBadge:        true,
    });
  }
  return final === 'granted';
}

// ── Send one notification ─────────────────────────────────────
async function sendNotification() {
  await Notifications.scheduleNotificationAsync({
    content: {
      title:    '⚠️ Smart Stick Alert',
      body:     'Warning: Your stick may have fallen! Please check immediately.',
      data:     { type: 'FALL_DETECTED' },
      sound:    'default',
      priority: 'max',
      ...(Platform.OS === 'android' && { channelId: 'fall-alerts' }),
    },
    trigger: null, // immediate
  });
}

// ── Vibration pattern ─────────────────────────────────────────
async function vibrate(enabled) {
  if (!enabled) return;
  try {
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 350);
    setTimeout(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy), 700);
    setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error), 1050);
  } catch (_) {}
}

// ── Text-to-speech ────────────────────────────────────────────
function speak(enabled) {
  if (!enabled) return;
  try {
    Speech.stop();
    Speech.speak(
      'Warning! Your stick has fallen. Please check your surroundings.',
      { language: 'en-US', pitch: 0.9, rate: 0.82 }
    );
  } catch (_) {}
}

// ── Cancel repeating alerts ───────────────────────────────────
export function cancelRepeatedAlerts() {
  if (_repeatTimer) { clearInterval(_repeatTimer); _repeatTimer = null; }
}

// ── MAIN: trigger full fall alert ────────────────────────────
export async function triggerFallAlert(settings = {}) {
  const {
    soundEnabled    = true,
    vibrationEnabled = true,
    speechEnabled   = true,
    repeatedAlerts  = true,
  } = settings;

  await sendNotification();
  await vibrate(vibrationEnabled);
  speak(speechEnabled);

  if (repeatedAlerts) {
    cancelRepeatedAlerts();
    _repeatTimer = setInterval(async () => {
      await vibrate(vibrationEnabled);
      speak(speechEnabled);
      await sendNotification();
    }, REPEAT_MS);
  }
}

// ── MAIN: reset / clear alert ─────────────────────────────────
export async function resetAlert() {
  cancelRepeatedAlerts();
  await Notifications.dismissAllNotificationsAsync();
  try {
    await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    Speech.speak('Stick status reset. All clear.', { language: 'en-US', pitch: 1.0, rate: 0.88 });
  } catch (_) {}
}

// ── INCOMING DATA HANDLER ─────────────────────────────────────
// Call this from your Bluetooth / Wi-Fi listener.
//
// BLE example (react-native-ble-plx):
//   device.monitorCharacteristicForService(SVC, CHAR, (err, c) =>
//     handleIncomingData(atob(c.value), onFallDetected)
//   );
//
// MQTT example:
//   client.on('message', (topic, msg) =>
//     handleIncomingData(msg.toString(), onFallDetected)
//   );
// ─────────────────────────────────────────────────────────────
export function handleIncomingData(message, onFallDetected) {
  if (typeof message === 'string' && message.trim() === 'FALL_DETECTED') {
    if (onFallDetected) onFallDetected();
  }
  // Future messages: 'BATTERY_LOW' | 'CONNECTED' | 'HEARTBEAT'
}
