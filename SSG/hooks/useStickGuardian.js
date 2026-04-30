// ═══════════════════════════════════════════════════════════════
// hooks/useStickGuardian.js  —  v4  Production hook
// Single source of truth. Drives all screens.
// ═══════════════════════════════════════════════════════════════
import { useState, useEffect, useCallback, useRef } from 'react';
import {
  triggerFallAlert, resetAlert, requestNotificationPermissions,
} from '../services/alertService';
import { addLog, clearLogs, LOG_TYPES } from '../services/logService';
import { requestLocationPermissions, startLocationWatch, stopLocationWatch } from '../services/locationService';
import { startBatterySimulation, checkBatteryNotifications, getBatteryState } from '../services/batteryService';
import {
  initBluetooth, scanForDevices, scanAndConnectToKnown,
  connectToDevice, disconnect, bleCommands, BLE_STATUS,
} from '../services/bluetoothService';
import { parseHardwareMessage, DEFAULT_SENSOR_STATE } from '../services/sensorService';

export const STATUS = { SAFE: 'SAFE', FALLEN: 'FALLEN' };

export function useStickGuardian() {
  // ── Fall / core ────────────────────────────────────────────
  const [status,    setStatus]    = useState(STATUS.SAFE);
  const [eventLog,  setEventLog]  = useState([]);
  const [loading,   setLoading]   = useState(false);
  const [permOk,    setPermOk]    = useState(false);
  const [bleStatus, setBleStatus] = useState(BLE_STATUS.OFF);
  const [settings,  setSettings]  = useState({
    soundEnabled: true, vibrationEnabled: true,
    speechEnabled: true, repeatedAlerts: true,
    lidarAlerts: true,  irAlerts: true,
  });

  // ── Sensor state ───────────────────────────────────────────
  const [sensors, setSensors] = useState(DEFAULT_SENSOR_STATE);

  // ── GPS ────────────────────────────────────────────────────
  const [stickLocation,   setStickLocation]   = useState(null);
  const [locationPermOk,  setLocationPermOk]  = useState(false);
  const [locationHistory, setLocationHistory] = useState([]);

  // ── Battery ────────────────────────────────────────────────
  const [batteryLevel,    setBatteryLevel]    = useState(75);
  const [batteryCharging, setBatteryCharging] = useState(false);
  const [batteryVoltage,  setBatteryVoltage]  = useState(3.7);

  // ── BLE device list (for ConnectionScreen) ─────────────────
  const [bleDeviceList, setBleDeviceList] = useState([]);

  const batterySimRef  = useRef(null);
  const fallenRef      = useRef(false);
  const hwConnected    = useRef(false);
  const settingsRef    = useRef(settings);

  useEffect(() => { settingsRef.current = settings; }, [settings]);

  // ── Hardware data parser ───────────────────────────────────
  const onHardwareData = useCallback((raw) => {
    const parsed = parseHardwareMessage(raw);
    if (!parsed) return;

    switch (parsed.type) {
      case 'FALL': {
        if (fallenRef.current) return;
        fallenRef.current = true;
        setStatus(STATUS.FALLEN);
        setLoading(true);
        triggerFallAlert(settingsRef.current).then(() => {
          addLog(LOG_TYPES.FALL_DETECTED).then(e =>
            setEventLog(prev => [e, ...prev]));
          setLoading(false);
        });
        break;
      }
      case 'GPS': {
        const loc = parsed.payload;
        setStickLocation(loc);
        setLocationHistory(prev => [{ ...loc, ts: Date.now() }, ...prev].slice(0, 100));
        setSensors(prev => ({ ...prev, gps: loc }));
        break;
      }
      case 'BAT': {
        const { level, charging, voltage } = parsed.payload;
        setBatteryLevel(level);
        setBatteryCharging(charging);
        setBatteryVoltage(voltage);
        setSensors(prev => ({ ...prev, battery: { level, charging, voltage } }));
        checkBatteryNotifications(level, charging);
        batterySimRef.current?.stop();
        hwConnected.current = true;
        break;
      }
      case 'LIDAR':
        setSensors(prev => ({ ...prev, lidar: parsed.payload }));
        break;
      case 'IR':
        setSensors(prev => ({ ...prev, ir: parsed.payload }));
        break;
      case 'STATUS':
        setSensors(prev => ({
          ...prev,
          motors: { vibEnabled: parsed.payload.vibEnabled },
          audio:  { audEnabled: parsed.payload.audEnabled },
        }));
        break;
    }
  }, []);

  // ── Init ────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const notifOk = await requestNotificationPermissions();
      setPermOk(notifOk);

      const locOk = await requestLocationPermissions();
      setLocationPermOk(locOk);
      if (locOk) {
        startLocationWatch(loc => {
          if (!hwConnected.current) {
            setStickLocation(loc);
            setLocationHistory(prev => [{ ...loc, ts: Date.now() }, ...prev].slice(0, 100));
          }
        });
      }

      batterySimRef.current = startBatterySimulation(75, (lvl, chg) => {
        if (hwConnected.current) return;
        setBatteryLevel(lvl);
        setBatteryCharging(chg);
      });

      // Init BLE — pass three callbacks: status, data, device list
      initBluetooth(
        (s) => {
          setBleStatus(s);
          if (s === BLE_STATUS.DISCONNECTED) hwConnected.current = false;
        },
        onHardwareData,
        (list) => setBleDeviceList(list),
      );

      // Auto-scan for known device on startup
      scanAndConnectToKnown();

      const entry = await addLog(LOG_TYPES.APP_STARTED);
      setEventLog([entry]);
    })();

    return () => {
      stopLocationWatch();
      batterySimRef.current?.stop();
      disconnect(true);
    };
  }, []);

  // ── Exposed actions ────────────────────────────────────────
  const simulateFall = useCallback(() => {
    onHardwareData('FALL_DETECTED');
  }, [onHardwareData]);

  const onReset = useCallback(async () => {
    fallenRef.current = false;
    setStatus(STATUS.SAFE);
    setLoading(true);
    try {
      await resetAlert();
      await bleCommands.reset();
      const e = await addLog(LOG_TYPES.STATUS_RESET);
      setEventLog(prev => [e, ...prev]);
    } finally { setLoading(false); }
  }, []);

  const reconnectBLE = useCallback(() => {
    scanAndConnectToKnown();
  }, []);

  const startManualScan = useCallback(async () => {
    setBleDeviceList([]);
    await scanForDevices();
  }, []);

  const connectToSelectedDevice = useCallback(async (deviceId) => {
    return connectToDevice(deviceId);
  }, []);

  const disconnectDevice = useCallback(async (permanent = false) => {
    await disconnect(permanent);
  }, []);

  const toggleVibration = useCallback((on) => {
    bleCommands.setVib(on);
    setSensors(prev => ({ ...prev, motors: { vibEnabled: on } }));
    updateSetting('vibrationEnabled', on);
  }, []);

  const toggleAudio = useCallback((on) => {
    bleCommands.setAud(on);
    setSensors(prev => ({ ...prev, audio: { audEnabled: on } }));
    updateSetting('soundEnabled', on);
  }, []);

  const testVibration = useCallback((side = 'both') => bleCommands.vibrate(side, 500), []);
  const testBeep = useCallback((freq = 880) => bleCommands.beep(freq, 300), []);

  const toggleCharging = useCallback(() => {
    batterySimRef.current?.toggle();
    setBatteryCharging(prev => !prev);
  }, []);

  const simulateLowBattery = useCallback(async () => {
    setBatteryLevel(15);
    await checkBatteryNotifications(15, false);
  }, []);

  const updateSetting = useCallback((key, val) =>
    setSettings(p => ({ ...p, [key]: val })), []);

  const clearLog = useCallback(async () => {
    await clearLogs(); setEventLog([]);
  }, []);

  return {
    // core
    status, isFallen: status === STATUS.FALLEN,
    eventLog, loading, permOk, settings,
    onReset, simulateFall, updateSetting, clearLog,
    // ble
    bleStatus, isConnected: bleStatus === BLE_STATUS.CONNECTED,
    bleDeviceList,
    reconnectBLE, startManualScan,
    connectToSelectedDevice, disconnectDevice,
    // location
    stickLocation, locationPermOk, locationHistory,
    // battery
    batteryLevel, batteryCharging, batteryVoltage,
    batteryState: getBatteryState(batteryLevel, batteryCharging),
    toggleCharging, simulateLowBattery,
    // sensors
    sensors,
    // hardware controls
    toggleVibration, toggleAudio, testVibration, testBeep,
    onHardwareData,
  };
}
