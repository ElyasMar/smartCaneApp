# 🦯 Smart Stick Guardian

Expo React Native app for visually impaired users — detects when a smart walking
stick has fallen and immediately alerts via vibration, voice, and push notification.

---

## Prerequisites

| Tool        | Version | Install                   |
| ----------- | ------- | ------------------------- |
| Node.js     | 18 +    | https://nodejs.org        |
| npm         | 9 +     | comes with Node           |
| Expo CLI    | latest  | `npm install -g expo-cli` |
| Expo Go app | latest  | Play Store / App Store    |

---

## Step-by-step setup

### 1 — Install Node.js (if not installed)

Download and run the LTS installer from https://nodejs.org
Verify:

```
node -v
npm -v
```

### 2 — Install Expo CLI globally

```
npm install -g expo-cli
```

### 3 — Unzip this project and enter the folder

```
cd SmartStickGuardian
```

### 4 — Install all dependencies

```
npm install
```

This downloads ~250 MB of packages into `node_modules/`. Takes 1–3 minutes.

### 5 — Start the Expo development server

```
npx expo start
```

A QR code will appear in your terminal.

### 6 — Scan and run on your phone

1. Open **Expo Go** on your Android phone (install from Play Store if needed).
2. Tap **"Scan QR code"** inside Expo Go.
3. Scan the QR code in the terminal.
4. The app loads on your phone in ~15 seconds.

> **Make sure your phone and computer are on the same Wi-Fi network.**

---

## Optional — run directly on Android (USB)

```bash
# Enable USB debugging on your phone (Developer Options → USB Debugging)
npx expo run:android
```

---

## Testing the app

1. Tap **"Simulate Fall"** on the Home screen.
2. The status changes to **FALLEN** (red).
3. Your phone vibrates, speaks "Your stick has fallen", and sends a notification.
4. Tap **"Reset Status"** to clear the alert.
5. Check the **History** tab for the timestamped event log.
6. Go to **Settings** to toggle sound / vibration / voice / repeat alerts.

---

## Project structure

```
SmartStickGuardian/
├── App.js                        Root + tab navigation
├── app.json                      Expo config (permissions, icons)
├── babel.config.js
├── package.json
│
├── assets/
│   ├── icon.png                  App icon  (1024×1024)
│   ├── splash.png                Splash screen (1284×2778)
│   ├── adaptive-icon.png         Android adaptive icon
│   ├── notification-icon.png     Notification tray icon
│   └── favicon.png               Web favicon
│
├── constants/
│   └── theme.js                  Colors, fonts, spacing
│
├── hooks/
│   └── useStickGuardian.js       All state + logic (single source of truth)
│
├── services/
│   ├── alertService.js           Notifications · haptics · TTS · repeating alerts
│   ├── bluetoothService.js       ESP32 BLE placeholder (ready to wire up)
│   └── logService.js             In-memory event history
│
├── components/
│   ├── StatusIndicator.js        Animated safe/fallen status orb
│   ├── ActionButton.js           Large accessible button
│   ├── EventLogItem.js           Single history row
│   └── PermissionBanner.js       Notification permission warning
│
└── screens/
    ├── HomeScreen.js             Main dashboard
    ├── HistoryScreen.js          Event log + stats
    └── SettingsScreen.js         Alert toggles + hardware info
```

---

## Hardware integration (ESP32 + MPU6050)

The app is fully wired for hardware — one function call connects everything.

### Step 1 — Flash your ESP32

See the commented Arduino sketch in `services/bluetoothService.js`.  
It reads the MPU6050 accelerometer and sends `"FALL_DETECTED"` over BLE when
free-fall is detected (total acceleration < threshold).

### Step 2 — Add react-native-ble-plx

```bash
npm install react-native-ble-plx
npx expo prebuild       # ejects to bare workflow
```

### Step 3 — Uncomment bluetoothService.js

Replace the placeholder bodies with the BLE calls (shown in comments).
Call `handleIncomingData(decoded, onFallDetected)` from your characteristic
monitor — that's the only line needed to trigger the full alert chain.

### Wi-Fi / MQTT alternative

```bash
npm install mqtt
```

```js
const client = mqtt.connect("mqtt://YOUR_BROKER:1883");
client.subscribe("smartstick/events");
client.on("message", (_, msg) =>
  handleIncomingData(msg.toString(), onFallDetected),
);
```

---

## Permissions used

| Permission                    | Purpose                         |
| ----------------------------- | ------------------------------- |
| POST_NOTIFICATIONS            | Fall alert notifications        |
| VIBRATE                       | Haptic feedback                 |
| SCHEDULE_EXACT_ALARM          | Immediate notification delivery |
| BLUETOOTH + BLUETOOTH_CONNECT | ESP32 connection (future)       |
| INTERNET                      | Future caregiver alerts         |

---

## Troubleshooting

| Problem                  | Fix                                                                 |
| ------------------------ | ------------------------------------------------------------------- |
| QR code not working      | Phone and PC must share the same Wi-Fi                              |
| Metro bundler error      | `npx expo start --clear`                                            |
| Notification not showing | Open Settings → Apps → Smart Stick Guardian → Notifications → Allow |
| Haptics silent           | Expo Go on iOS disables haptics; use Android or bare build          |
| `npm install` hangs      | Use `npm install --legacy-peer-deps`                                |
