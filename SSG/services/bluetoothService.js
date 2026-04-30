// ═══════════════════════════════════════════════════════════════════
// services/bluetoothService.js  —  Production BLE Engine v4
//
// This is the single source of truth for ALL Bluetooth operations.
// It exposes a clean imperative API used by useStickGuardian and
// ConnectionScreen. Zero simulation code. Real hardware only.
//
// ARCHITECTURE:
//   initBluetooth(onStatus, onData, onDeviceListUpdate)
//     └─ called once on app mount
//   scanForDevices()
//     └─ opens scanning, emits every BLE device via onDeviceListUpdate
//   connectToDevice(deviceId)
//     └─ connects, discovers services, starts notifications
//   disconnect()
//     └─ clean teardown, triggers auto-rescan after 3s
//   sendCommand(obj)
//     └─ JSON-encodes and writes to RX characteristic
//
// BLE PROTOCOL (ESP32-S3 ↔ App):
//   ESP32 → App  (NOTIFY on CHAR_TX_UUID):
//     "FALL_DETECTED"
//     {"type":"GPS","lat":0.0,"lon":0.0,"acc":5}
//     {"type":"BAT","lvl":87,"chg":false,"v":"3.87"}
//     {"type":"LIDAR","dist":120}
//     {"type":"IR","l":0,"r":1}
//
//   App → ESP32  (WRITE on CHAR_RX_UUID):
//     {"cmd":"VIB","side":"both","ms":300}
//     {"cmd":"AUD","freq":880,"ms":200}
//     {"cmd":"RESET"}
//     {"cmd":"SET","vib":true,"aud":true}
// ═══════════════════════════════════════════════════════════════════

import { BleManager }         from 'react-native-ble-plx';
import { Buffer }             from 'buffer';
import { PermissionsAndroid, Platform } from 'react-native';

// ── UUIDs — must match firmware exactly ──────────────────────────
export const BLE_CONFIG = {
  KNOWN_DEVICE_NAMES: [
    'SmartStick_ESP32S3',
    'SmartCane_01',
    'SmartStick',
    'SSG_Device',
  ],
  SERVICE_UUID:  '12345678-1234-1234-1234-123456789012',
  CHAR_TX_UUID:  'abcdefab-cdef-abcd-efab-cdefabcdefab',
  CHAR_RX_UUID:  'abcdefab-cdef-abcd-efab-cdefabcdef00',
  SCAN_TIMEOUT_MS:  30000,
  CONNECT_TIMEOUT_MS: 12000,
  RECONNECT_DELAY_MS:  3000,
};

export const BLE_STATUS = {
  OFF:            'OFF',
  NO_PERMISSION:  'NO_PERMISSION',
  IDLE:           'IDLE',
  SCANNING:       'SCANNING',
  CONNECTING:     'CONNECTING',
  CONNECTED:      'CONNECTED',
  DISCONNECTED:   'DISCONNECTED',
  ERROR:          'ERROR',
};

// ── Internal state ───────────────────────────────────────────────
let _manager            = null;
let _connectedDevice    = null;
let _notifSub           = null;
let _scanTimer          = null;
let _reconnectTimer     = null;
let _onStatus           = null;
let _onData             = null;
let _onDeviceList       = null;
let _connectedDeviceId  = null;
let _isScanning         = false;
let _autoReconnect      = true;

// Deduplicated device map: id → device info
const _deviceMap = new Map();

// ── Android runtime permission request ───────────────────────────
export async function requestBlePermissions() {
  if (Platform.OS !== 'android') return { granted: true };

  const api = Platform.Version;
  let permissions = [];

  if (api >= 31) {
    // Android 12+
    permissions = [
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    ];
  } else if (api >= 23) {
    // Android 6–11
    permissions = [
      PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
    ];
  } else {
    return { granted: true };
  }

  const results = await PermissionsAndroid.requestMultiple(permissions);
  const denied  = Object.entries(results)
    .filter(([, v]) => v !== PermissionsAndroid.RESULTS.GRANTED)
    .map(([k]) => k);

  if (denied.length > 0) {
    console.warn('[BLE] Permissions denied:', denied);
    return { granted: false, denied };
  }
  return { granted: true };
}

// ── Init — call once on app start ────────────────────────────────
export function initBluetooth(onStatus, onData, onDeviceList) {
  _onStatus     = onStatus;
  _onData       = onData;
  _onDeviceList = onDeviceList ?? (() => {});

  if (_manager) {
    // Already initialized — just update callbacks
    return;
  }

  _manager = new BleManager();

  _manager.onStateChange((state) => {
    console.log('[BLE] Adapter state:', state);
    switch (state) {
      case 'PoweredOn':
        _onStatus(BLE_STATUS.IDLE);
        break;
      case 'PoweredOff':
        _onStatus(BLE_STATUS.OFF);
        _handleDisconnect('Bluetooth turned off');
        break;
      case 'Unauthorized':
        _onStatus(BLE_STATUS.NO_PERMISSION);
        break;
      case 'Resetting':
      case 'Unknown':
      case 'Unsupported':
        _onStatus(BLE_STATUS.ERROR);
        break;
      default:
        break;
    }
  }, true);
}

// ── Start scan — emits all BLE devices via onDeviceList ──────────
export async function scanForDevices() {
  if (!_manager) {
    console.warn('[BLE] scanForDevices: manager not initialized');
    return;
  }

  const { granted } = await requestBlePermissions();
  if (!granted) {
    _onStatus(BLE_STATUS.NO_PERMISSION);
    return;
  }

  if (_isScanning) {
    console.log('[BLE] Already scanning — stopping first');
    _stopScan();
    await new Promise(r => setTimeout(r, 300));
  }

  // Clear device list for fresh scan
  _deviceMap.clear();
  _onDeviceList([]);
  _onStatus(BLE_STATUS.SCANNING);
  _isScanning = true;
  console.log('[BLE] Starting scan — null filter, match by name/UUID');

  _manager.startDeviceScan(
    null,                        // No UUID filter — catches all devices
    {
      allowDuplicates:  false,   // Don't re-emit same device
      scanMode:         2,       // SCAN_MODE_LOW_LATENCY (Android)
    },
    (error, device) => {
      if (error) {
        console.error('[BLE] Scan error:', error.message, error.errorCode);
        _isScanning = false;
        _onStatus(BLE_STATUS.ERROR);
        return;
      }

      if (!device) return;

      // Only show devices that have a name
      if (!device.name && !device.localName) return;

      const name   = device.name || device.localName || 'Unknown';
      const isKnown = BLE_CONFIG.KNOWN_DEVICE_NAMES.includes(name);

      const entry = {
        id:        device.id,
        name,
        rssi:      device.rssi ?? -100,
        isKnown,
        localName: device.localName,
        mtu:       device.mtu,
      };

      _deviceMap.set(device.id, entry);

      // Sort: known devices first, then by RSSI (strongest signal first)
      const sorted = Array.from(_deviceMap.values()).sort((a, b) => {
        if (a.isKnown !== b.isKnown) return a.isKnown ? -1 : 1;
        return (b.rssi ?? -200) - (a.rssi ?? -200);
      });

      _onDeviceList(sorted);

      if (isKnown) {
        console.log('[BLE] Known device found:', name, device.id, 'RSSI:', device.rssi);
      }
    }
  );

  // Auto-stop after timeout
  _clearScanTimer();
  _scanTimer = setTimeout(() => {
    if (_isScanning) {
      console.log('[BLE] Scan timeout after', BLE_CONFIG.SCAN_TIMEOUT_MS / 1000, 's');
      _stopScan();
      if (!_connectedDevice) {
        _onStatus(BLE_STATUS.IDLE);
      }
    }
  }, BLE_CONFIG.SCAN_TIMEOUT_MS);
}

function _stopScan() {
  if (_manager && _isScanning) {
    try { _manager.stopDeviceScan(); } catch (_) {}
    _isScanning = false;
  }
  _clearScanTimer();
}

// ── Connect to a specific device by ID ───────────────────────────
export async function connectToDevice(deviceId) {
  if (!_manager) {
    console.warn('[BLE] connectToDevice: manager not initialized');
    return false;
  }

  // Stop scan before connecting
  _stopScan();
  await new Promise(r => setTimeout(r, 200));

  _onStatus(BLE_STATUS.CONNECTING);
  console.log('[BLE] Connecting to device:', deviceId);

  try {
    // Check if already connected
    const alreadyConnected = await _manager.isDeviceConnected(deviceId).catch(() => false);
    let device;

    if (alreadyConnected) {
      console.log('[BLE] Device already connected, fetching reference...');
      const devices = await _manager.connectedDevices([BLE_CONFIG.SERVICE_UUID]);
      device = devices.find(d => d.id === deviceId);
    }

    if (!device) {
      device = await _manager.connectToDevice(deviceId, {
        timeout:              BLE_CONFIG.CONNECT_TIMEOUT_MS,
        requestMTU:           512,
        refreshGatt:          'OnConnected',
        autoConnect:          false,
      });
    }

    console.log('[BLE] Connected — discovering services...');
    const discovered = await device.discoverAllServicesAndCharacteristics();
    _connectedDevice   = discovered;
    _connectedDeviceId = deviceId;

    // Verify our service exists
    const services = await discovered.services();
    const ourService = services.find(s =>
      s.uuid.toLowerCase() === BLE_CONFIG.SERVICE_UUID.toLowerCase()
    );

    if (!ourService) {
      console.warn('[BLE] SmartStick service UUID not found on device');
      console.warn('[BLE] Found services:', services.map(s => s.uuid));
      // Still proceed — the monitor call will fail gracefully if UUID wrong
    }

    // Start receiving notifications from ESP32
    _notifSub = _connectedDevice.monitorCharacteristicForService(
      BLE_CONFIG.SERVICE_UUID,
      BLE_CONFIG.CHAR_TX_UUID,
      (err, characteristic) => {
        if (err) {
          if (err.errorCode === 205) return; // device disconnected — handled below
          console.warn('[BLE] Notification error:', err.message);
          return;
        }
        if (characteristic?.value && _onData) {
          const raw = Buffer.from(characteristic.value, 'base64').toString('utf8').trim();
          console.log('[BLE ←]', raw.slice(0, 100));
          _onData(raw);
        }
      }
    );

    // Handle unexpected disconnect
    _connectedDevice.onDisconnected((err) => {
      console.log('[BLE] Device disconnected:', err?.message ?? 'clean');
      _handleDisconnect(err?.message);
    });

    _onStatus(BLE_STATUS.CONNECTED);
    console.log('[BLE] ✅ Fully connected and monitoring');
    return true;

  } catch (err) {
    console.error('[BLE] Connection failed:', err?.message, 'code:', err?.errorCode);
    _connectedDevice   = null;
    _connectedDeviceId = null;
    _onStatus(BLE_STATUS.ERROR);
    return false;
  }
}

// ── Quick-connect: scan then auto-connect to first known device ──
export async function scanAndConnectToKnown() {
  const { granted } = await requestBlePermissions();
  if (!granted) { _onStatus(BLE_STATUS.NO_PERMISSION); return; }

  _onStatus(BLE_STATUS.SCANNING);
  _isScanning = true;
  _deviceMap.clear();

  _manager.startDeviceScan(null, { allowDuplicates: false }, async (err, device) => {
    if (err || !device) return;
    const name = device.name || device.localName || '';
    if (BLE_CONFIG.KNOWN_DEVICE_NAMES.includes(name)) {
      console.log('[BLE] Auto-connect: found', name);
      _stopScan();
      await new Promise(r => setTimeout(r, 200));
      await connectToDevice(device.id);
    }
  });

  _clearScanTimer();
  _scanTimer = setTimeout(() => {
    if (_isScanning && !_connectedDevice) {
      _stopScan();
      _onStatus(BLE_STATUS.IDLE);
      console.log('[BLE] Auto-connect scan timeout — no known device found');
    }
  }, BLE_CONFIG.SCAN_TIMEOUT_MS);
}

// ── Send command to ESP32 ────────────────────────────────────────
export async function sendCommand(cmdObj) {
  if (!_connectedDevice) {
    console.warn('[BLE] sendCommand: no device connected');
    return false;
  }
  try {
    const json = JSON.stringify(cmdObj);
    const b64  = Buffer.from(json, 'utf8').toString('base64');
    await _connectedDevice.writeCharacteristicWithResponseForService(
      BLE_CONFIG.SERVICE_UUID,
      BLE_CONFIG.CHAR_RX_UUID,
      b64
    );
    console.log('[BLE →]', json);
    return true;
  } catch (err) {
    console.warn('[BLE] sendCommand failed:', err?.message);
    return false;
  }
}

export const bleCommands = {
  vibrate:  (side = 'both', ms = 300) => sendCommand({ cmd: 'VIB', side, ms }),
  beep:     (freq = 440,    ms = 200) => sendCommand({ cmd: 'AUD', freq, ms }),
  reset:    ()                        => sendCommand({ cmd: 'RESET' }),
  setVib:   (on)                      => sendCommand({ cmd: 'SET', vib: on }),
  setAud:   (on)                      => sendCommand({ cmd: 'SET', aud: on }),
};

// ── Disconnect ───────────────────────────────────────────────────
export async function disconnect(permanent = false) {
  _autoReconnect = !permanent;
  _stopScan();
  _clearReconnectTimer();
  _notifSub?.remove();
  _notifSub = null;
  try { await _connectedDevice?.cancelConnection(); } catch (_) {}
  _connectedDevice   = null;
  _connectedDeviceId = null;
  _onStatus?.(BLE_STATUS.DISCONNECTED);
}

// ── Internal disconnect handler ──────────────────────────────────
function _handleDisconnect(reason) {
  _notifSub?.remove();
  _notifSub          = null;
  const prevId       = _connectedDeviceId;
  _connectedDevice   = null;
  _connectedDeviceId = null;
  _onStatus?.(BLE_STATUS.DISCONNECTED);

  if (_autoReconnect && prevId) {
    console.log('[BLE] Auto-reconnect in', BLE_CONFIG.RECONNECT_DELAY_MS / 1000, 's...');
    _clearReconnectTimer();
    _reconnectTimer = setTimeout(async () => {
      console.log('[BLE] Attempting auto-reconnect to', prevId);
      await connectToDevice(prevId);
    }, BLE_CONFIG.RECONNECT_DELAY_MS);
  }
}

function _clearScanTimer() {
  if (_scanTimer) { clearTimeout(_scanTimer); _scanTimer = null; }
}

function _clearReconnectTimer() {
  if (_reconnectTimer) { clearTimeout(_reconnectTimer); _reconnectTimer = null; }
}

// ── Getters ──────────────────────────────────────────────────────
export function isConnected()         { return !!_connectedDevice; }
export function getConnectedDeviceId(){ return _connectedDeviceId; }

export function destroyBluetooth() {
  disconnect(true);
  _manager?.destroy();
  _manager = null;
}
