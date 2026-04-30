// ═══════════════════════════════════════════════════════════════
// screens/ConnectionScreen.js
//
// Full production Connection Screen.
// - Scans all nearby BLE devices
// - Shows device name + RSSI signal bars
// - Highlights known/previously connected devices
// - Real-time status toasts
// - Handles permissions, timeout, errors cleanly
// ═══════════════════════════════════════════════════════════════

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View, Text, FlatList, StyleSheet, StatusBar,
  TouchableOpacity, Switch, Animated, Linking,
  Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { COLORS, FONTS, SPACING, RADIUS } from '../constants/theme';
import {
  scanForDevices,
  connectToDevice,
  disconnect,
  requestBlePermissions,
  BLE_STATUS,
  BLE_CONFIG,
} from '../services/bluetoothService';

// ── Signal strength bars ─────────────────────────────────────────
function RssiBars({ rssi }) {
  // rssi is negative: -40 = excellent, -90 = very weak
  const strength = rssi >= -55 ? 4 : rssi >= -67 ? 3 : rssi >= -80 ? 2 : 1;
  const label    = rssi >= -55 ? 'Excellent' : rssi >= -67 ? 'Good' : rssi >= -80 ? 'Fair' : 'Weak';
  const color    = rssi >= -55 ? COLORS.safe : rssi >= -67 ? COLORS.accent : rssi >= -80 ? COLORS.warning : COLORS.danger;

  return (
    <View style={cs.rssiWrap}>
      <View style={cs.bars}>
        {[1, 2, 3, 4].map(i => (
          <View
            key={i}
            style={[
              cs.bar,
              { height: 5 + i * 4 },
              i <= strength
                ? { backgroundColor: color }
                : { backgroundColor: COLORS.bgElevated },
            ]}
          />
        ))}
      </View>
      <Text style={[cs.rssiLabel, { color }]}>{rssi} dBm</Text>
    </View>
  );
}

// ── Single device row ─────────────────────────────────────────────
function DeviceRow({ device, onConnect, isConnecting, isConnected }) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePress = () => {
    if (isConnecting || isConnected) return;
    Animated.sequence([
      Animated.timing(scaleAnim, { toValue: 0.97, duration: 80, useNativeDriver: true }),
      Animated.timing(scaleAnim, { toValue: 1,    duration: 80, useNativeDriver: true }),
    ]).start();
    onConnect(device.id, device.name);
  };

  const borderColor = isConnected
    ? COLORS.safe
    : device.isKnown
    ? COLORS.accent + '66'
    : COLORS.border;

  const bgColor = isConnected
    ? COLORS.safe + '0F'
    : device.isKnown
    ? COLORS.accent + '08'
    : 'transparent';

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        style={[cs.deviceRow, { borderColor, backgroundColor: bgColor }]}
        onPress={handlePress}
        disabled={isConnecting}
        activeOpacity={0.75}
        accessibilityLabel={`Connect to ${device.name}`}
      >
        {/* Left: icon + name */}
        <View style={cs.deviceLeft}>
          <View style={[
            cs.deviceIconWrap,
            {
              backgroundColor: isConnected
                ? COLORS.safe + '20'
                : device.isKnown
                ? COLORS.accent + '15'
                : COLORS.bgElevated,
              borderColor: isConnected
                ? COLORS.safe + '44'
                : device.isKnown
                ? COLORS.accent + '33'
                : COLORS.border,
            },
          ]}>
            <Text style={cs.deviceIcon}>
              {isConnected ? '✅' : device.isKnown ? '🦯' : '📱'}
            </Text>
          </View>
          <View style={cs.deviceInfo}>
            <View style={cs.deviceNameRow}>
              <Text style={cs.deviceName} numberOfLines={1}>{device.name}</Text>
              {device.isKnown && (
                <View style={cs.knownBadge}>
                  <Text style={cs.knownBadgeTxt}>Smart Cane</Text>
                </View>
              )}
            </View>
            <Text style={cs.deviceId} numberOfLines={1}>{device.id}</Text>
          </View>
        </View>

        {/* Right: RSSI + connect button */}
        <View style={cs.deviceRight}>
          <RssiBars rssi={device.rssi ?? -100} />
          <View style={[
            cs.connectBtn,
            {
              backgroundColor: isConnected
                ? COLORS.safe + '20'
                : isConnecting
                ? COLORS.bgElevated
                : device.isKnown
                ? COLORS.accent + '20'
                : COLORS.bgElevated,
              borderColor: isConnected
                ? COLORS.safe
                : isConnecting
                ? COLORS.textMuted
                : device.isKnown
                ? COLORS.accent
                : COLORS.border,
            },
          ]}>
            <Text style={[
              cs.connectBtnTxt,
              {
                color: isConnected
                  ? COLORS.safe
                  : isConnecting
                  ? COLORS.textMuted
                  : device.isKnown
                  ? COLORS.accent
                  : COLORS.textSecondary,
              },
            ]}>
              {isConnected ? 'Connected' : isConnecting ? 'Connecting…' : 'Connect'}
            </Text>
          </View>
        </View>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ── Status toast ──────────────────────────────────────────────────
function Toast({ message, type }) {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(-20)).current;

  useEffect(() => {
    if (!message) return;
    Animated.parallel([
      Animated.timing(opacity,     { toValue: 1, duration: 250, useNativeDriver: true }),
      Animated.spring(translateY,  { toValue: 0, tension: 120, friction: 10, useNativeDriver: true }),
    ]).start();
    const t = setTimeout(() => {
      Animated.timing(opacity, { toValue: 0, duration: 300, useNativeDriver: true }).start();
    }, 3000);
    return () => clearTimeout(t);
  }, [message]);

  if (!message) return null;

  const color = type === 'success'
    ? COLORS.safe
    : type === 'error'
    ? COLORS.danger
    : COLORS.accent;

  return (
    <Animated.View style={[cs.toast, {
      backgroundColor: color + '18',
      borderColor: color + '55',
      opacity,
      transform: [{ translateY }],
    }]}>
      <Text style={[cs.toastTxt, { color }]}>{message}</Text>
    </Animated.View>
  );
}

// ── Permission prompt ─────────────────────────────────────────────
function PermissionCard({ onRequest }) {
  return (
    <View style={cs.permCard}>
      <Text style={cs.permIcon}>🔐</Text>
      <Text style={cs.permTitle}>Bluetooth Permission Required</Text>
      <Text style={cs.permBody}>
        Smart Stick Guardian needs Bluetooth and Location permissions to scan for and connect to your smart cane.
      </Text>
      <TouchableOpacity style={cs.permBtn} onPress={onRequest} accessibilityLabel="Grant permissions">
        <Text style={cs.permBtnTxt}>Grant Permissions</Text>
      </TouchableOpacity>
      <TouchableOpacity style={cs.permSettings} onPress={() => Linking.openSettings()} accessibilityLabel="Open settings">
        <Text style={cs.permSettingsTxt}>Open Settings instead</Text>
      </TouchableOpacity>
    </View>
  );
}

// ── Main screen ───────────────────────────────────────────────────
export default function ConnectionScreen({ guardian }) {
  const { bleStatus, isConnected, sensors } = guardian;

  const [devices,      setDevices]      = useState([]);
  const [scanning,     setScanning]     = useState(false);
  const [connectingId, setConnectingId] = useState(null);
  const [toast,        setToast]        = useState({ message: '', type: 'info' });
  const [hasPermission, setHasPermission] = useState(true);
  const [bleEnabled,   setBleEnabled]   = useState(true);
  const [connectedId,  setConnectedId]  = useState(null);

  // Header entrance animation
  const headerOp = useRef(new Animated.Value(0)).current;
  const headerTY = useRef(new Animated.Value(-12)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(headerOp, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(headerTY, { toValue: 0, tension: 90, friction: 12, useNativeDriver: true }),
    ]).start();
  }, []);

  // Sync connection status from guardian
  useEffect(() => {
    if (bleStatus === BLE_STATUS.CONNECTED) {
      setConnectingId(null);
      showToast('Connected to Smart Cane ✅', 'success');
    } else if (bleStatus === BLE_STATUS.ERROR) {
      setConnectingId(null);
      showToast('Connection failed ❌ — tap to retry', 'error');
    } else if (bleStatus === BLE_STATUS.DISCONNECTED) {
      setConnectingId(null);
    } else if (bleStatus === BLE_STATUS.NO_PERMISSION) {
      setHasPermission(false);
    }
  }, [bleStatus]);

  const showToast = (message, type = 'info') => {
    setToast({ message, type });
    setTimeout(() => setToast({ message: '', type: 'info' }), 4000);
  };

  // Check permissions on mount
  useEffect(() => {
    requestBlePermissions().then(({ granted }) => {
      setHasPermission(granted);
      if (!granted) showToast('Bluetooth permissions needed', 'error');
    });
  }, []);

  // ── Start scan ─────────────────────────────────────────────────
  const startScan = useCallback(async () => {
    if (scanning) return;

    const { granted } = await requestBlePermissions();
    if (!granted) {
      setHasPermission(false);
      showToast('Permissions required to scan', 'error');
      return;
    }

    setHasPermission(true);
    setDevices([]);
    setScanning(true);
    showToast('Scanning for devices…', 'info');

    // Pass device list callback directly to the service
    await scanForDevices();

    // scanForDevices updates devices via the guardian's onDeviceList callback
    // We listen for it through guardian.onDeviceListUpdate which we hook below
    setTimeout(() => setScanning(false), BLE_CONFIG.SCAN_TIMEOUT_MS);
  }, [scanning]);

  // Listen for device list updates from BLE service
  useEffect(() => {
    if (guardian.bleDeviceList) {
      setDevices(guardian.bleDeviceList);
      if (!scanning) setScanning(false);
    }
  }, [guardian.bleDeviceList]);

  // ── Connect to selected device ─────────────────────────────────
  const handleConnect = useCallback(async (deviceId, deviceName) => {
    if (connectingId || isConnected) return;

    setConnectingId(deviceId);
    showToast(`Connecting to ${deviceName}…`, 'info');

    const success = await connectToDevice(deviceId);

    if (success) {
      setConnectedId(deviceId);
      showToast(`Connected to ${deviceName} ✅`, 'success');
    } else {
      setConnectingId(null);
      showToast(`Failed to connect to ${deviceName} ❌`, 'error');
    }
  }, [connectingId, isConnected]);

  // ── Disconnect ─────────────────────────────────────────────────
  const handleDisconnect = useCallback(async () => {
    Alert.alert(
      'Disconnect',
      'Disconnect from the smart cane? Auto-reconnect will be disabled.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: async () => {
            await disconnect(true);  // permanent = true → no auto-reconnect
            setConnectedId(null);
            showToast('Disconnected', 'info');
          },
        },
      ]
    );
  }, []);

  // ── BLE toggle ─────────────────────────────────────────────────
  const handleBleToggle = useCallback(async (value) => {
    setBleEnabled(value);
    if (!value) {
      await disconnect(true);
      showToast('Bluetooth disabled', 'info');
    } else {
      showToast('Bluetooth enabled — tap Scan to find devices', 'info');
    }
  }, []);

  // ── Render device list ─────────────────────────────────────────
  const renderDevice = useCallback(({ item }) => (
    <DeviceRow
      key={item.id}
      device={item}
      onConnect={handleConnect}
      isConnecting={connectingId === item.id}
      isConnected={isConnected && connectedId === item.id}
    />
  ), [handleConnect, connectingId, isConnected, connectedId]);

  const statusColor = bleStatus === BLE_STATUS.CONNECTED
    ? COLORS.safe
    : bleStatus === BLE_STATUS.SCANNING || bleStatus === BLE_STATUS.CONNECTING
    ? COLORS.warning
    : bleStatus === BLE_STATUS.ERROR
    ? COLORS.danger
    : COLORS.textMuted;

  const statusLabel = {
    [BLE_STATUS.CONNECTED]:   '● Connected',
    [BLE_STATUS.SCANNING]:    '◌ Scanning…',
    [BLE_STATUS.CONNECTING]:  '◌ Connecting…',
    [BLE_STATUS.DISCONNECTED]:'○ Disconnected',
    [BLE_STATUS.IDLE]:        '○ Ready',
    [BLE_STATUS.ERROR]:       '✕ Error',
    [BLE_STATUS.OFF]:         '○ BLE Off',
    [BLE_STATUS.NO_PERMISSION]:'⚠ No Permission',
  }[bleStatus] ?? '○ Unknown';

  return (
    <SafeAreaView style={cs.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />

      {/* ── Header ─────────────────────────────────────────────── */}
      <Animated.View style={[cs.header, { opacity: headerOp, transform: [{ translateY: headerTY }] }]}>
        <View>
          <Text style={cs.title}>Connection</Text>
          <Text style={[cs.statusLine, { color: statusColor }]}>{statusLabel}</Text>
        </View>
        {/* BLE toggle */}
        <View style={cs.toggleWrap}>
          <Text style={cs.toggleLabel}>BLE</Text>
          <Switch
            value={bleEnabled}
            onValueChange={handleBleToggle}
            trackColor={{ false: COLORS.bgElevated, true: COLORS.accent + 'AA' }}
            thumbColor="#fff"
            ios_backgroundColor={COLORS.bgElevated}
          />
        </View>
      </Animated.View>

      {/* ── Toast ──────────────────────────────────────────────── */}
      <Toast message={toast.message} type={toast.type} />

      {/* ── Connected banner ────────────────────────────────────── */}
      {isConnected && (
        <View style={cs.connectedBanner}>
          <View style={cs.connectedLeft}>
            <View style={cs.connectedDot} />
            <View>
              <Text style={cs.connectedTitle}>Smart Cane Connected</Text>
              <Text style={cs.connectedSub}>
                {sensors?.lidar?.dist > 0
                  ? `LiDAR: ${sensors.lidar.dist} cm · `
                  : ''}
                Battery: {guardian.batteryLevel ?? 0}%
              </Text>
            </View>
          </View>
          <TouchableOpacity onPress={handleDisconnect} style={cs.disconnectBtn} accessibilityLabel="Disconnect">
            <Text style={cs.disconnectBtnTxt}>Disconnect</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ── Permission needed ──────────────────────────────────── */}
      {!hasPermission ? (
        <PermissionCard onRequest={async () => {
          const { granted } = await requestBlePermissions();
          setHasPermission(granted);
          if (granted) showToast('Permissions granted ✅', 'success');
        }} />
      ) : (
        <>
          {/* ── Scan button + controls ────────────────────────── */}
          <View style={cs.controls}>
            <TouchableOpacity
              style={[
                cs.scanBtn,
                scanning && cs.scanBtnActive,
                !bleEnabled && cs.scanBtnDisabled,
              ]}
              onPress={startScan}
              disabled={scanning || !bleEnabled}
              accessibilityLabel="Scan for devices"
            >
              {scanning ? (
                <View style={cs.scanBtnInner}>
                  <ScanPulse />
                  <Text style={cs.scanBtnTxt}>Scanning…</Text>
                </View>
              ) : (
                <View style={cs.scanBtnInner}>
                  <Text style={cs.scanBtnIcon}>🔍</Text>
                  <Text style={cs.scanBtnTxt}>
                    {devices.length > 0 ? 'Scan Again' : 'Scan for Devices'}
                  </Text>
                </View>
              )}
            </TouchableOpacity>

            {devices.length > 0 && (
              <Text style={cs.foundCount}>
                {devices.length} device{devices.length !== 1 ? 's' : ''} found
                {devices.filter(d => d.isKnown).length > 0
                  ? ` · ${devices.filter(d => d.isKnown).length} smart cane`
                  : ''}
              </Text>
            )}
          </View>

          {/* ── Device list ───────────────────────────────────── */}
          <FlatList
            data={devices}
            keyExtractor={d => d.id}
            renderItem={renderDevice}
            contentContainerStyle={cs.list}
            showsVerticalScrollIndicator={false}
            ListEmptyComponent={
              !scanning ? (
                <View style={cs.empty}>
                  <View style={cs.emptyOrb}>
                    <Text style={cs.emptyOrbTxt}>📡</Text>
                  </View>
                  <Text style={cs.emptyTitle}>No devices found</Text>
                  <Text style={cs.emptySub}>
                    Make sure your smart cane is powered on and within 10 metres, then tap Scan.
                  </Text>
                  <View style={cs.tipsCard}>
                    <Text style={cs.tipsTitle}>Troubleshooting tips</Text>
                    {[
                      'Power-cycle the ESP32-S3 (unplug & replug)',
                      'Move within 2 metres for first connection',
                      'Check Serial Monitor: should print "[BLE] Advertising"',
                      'Disable phone battery saver mode',
                      'Android 12+: grant all BLE permissions in Settings',
                    ].map((t, i) => (
                      <View key={i} style={cs.tipRow}>
                        <Text style={cs.tipDot}>·</Text>
                        <Text style={cs.tipTxt}>{t}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : (
                <View style={cs.scanningEmpty}>
                  <Text style={cs.scanningEmptyTxt}>Looking for nearby BLE devices…</Text>
                </View>
              )
            }
          />
        </>
      )}
    </SafeAreaView>
  );
}

// ── Pulsing scan indicator ────────────────────────────────────────
function ScanPulse() {
  const pulse = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: 1.3, duration: 600, useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 1,   duration: 600, useNativeDriver: true }),
    ]));
    a.start();
    return () => a.stop();
  }, []);
  return (
    <Animated.View style={[cs.pulseDot, { transform: [{ scale: pulse }] }]} />
  );
}

const cs = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: COLORS.bg },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title:      { fontSize: FONTS.xxl, fontWeight: '800', color: COLORS.textPrimary },
  statusLine: { fontSize: FONTS.sm, fontWeight: '700', marginTop: 3, letterSpacing: 0.4 },
  toggleWrap: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  toggleLabel:{ fontSize: FONTS.sm, color: COLORS.textSecondary, fontWeight: '600' },

  toast: {
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.sm,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  toastTxt: { fontSize: FONTS.sm, fontWeight: '700', textAlign: 'center' },

  connectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.md,
    backgroundColor: COLORS.safe + '0F',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.safe + '44',
    padding: SPACING.md,
  },
  connectedLeft:  { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, flex: 1 },
  connectedDot:   { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.safe },
  connectedTitle: { fontSize: FONTS.md, fontWeight: '700', color: COLORS.safe },
  connectedSub:   { fontSize: FONTS.xs, color: COLORS.safe + 'AA', marginTop: 2 },
  disconnectBtn:  {
    backgroundColor: COLORS.danger + '15',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.danger + '44',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
  },
  disconnectBtnTxt: { color: COLORS.danger, fontWeight: '700', fontSize: FONTS.sm },

  controls: {
    paddingHorizontal: SPACING.lg,
    paddingTop: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  scanBtn: {
    backgroundColor: COLORS.accent + '18',
    borderRadius: RADIUS.lg,
    borderWidth: 1.5,
    borderColor: COLORS.accent,
    paddingVertical: SPACING.md,
    alignItems: 'center',
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  scanBtnActive:   { borderColor: COLORS.warning, backgroundColor: COLORS.warning + '18' },
  scanBtnDisabled: { borderColor: COLORS.border,  backgroundColor: COLORS.bgElevated, shadowOpacity: 0 },
  scanBtnInner:    { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  scanBtnIcon:     { fontSize: 20 },
  scanBtnTxt:      { fontSize: FONTS.lg, fontWeight: '800', color: COLORS.accent, letterSpacing: 0.4 },
  pulseDot:        { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.warning },
  foundCount:      {
    fontSize: FONTS.xs, color: COLORS.textMuted, fontWeight: '600',
    textAlign: 'center', marginTop: SPACING.sm,
  },

  list: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, paddingBottom: 100 },

  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: SPACING.md,
    marginBottom: SPACING.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  deviceLeft:    { flexDirection: 'row', alignItems: 'center', flex: 1, gap: SPACING.sm },
  deviceIconWrap:{
    width: 44, height: 44, borderRadius: RADIUS.md,
    borderWidth: 1, alignItems: 'center', justifyContent: 'center',
    flexShrink: 0,
  },
  deviceIcon:    { fontSize: 20 },
  deviceInfo:    { flex: 1 },
  deviceNameRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  deviceName:    { fontSize: FONTS.md, fontWeight: '700', color: COLORS.textPrimary },
  knownBadge:    {
    backgroundColor: COLORS.accent + '18',
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.accent + '44',
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  knownBadgeTxt: { fontSize: FONTS.xs - 1, color: COLORS.accent, fontWeight: '700' },
  deviceId:      { fontSize: FONTS.xs, color: COLORS.textMuted, marginTop: 2 },
  deviceRight:   { alignItems: 'flex-end', gap: SPACING.sm, marginLeft: SPACING.sm },
  rssiWrap:      { alignItems: 'center', gap: 3 },
  bars:          { flexDirection: 'row', alignItems: 'flex-end', gap: 2, height: 20 },
  bar:           { width: 5, borderRadius: 2 },
  rssiLabel:     { fontSize: 9, fontWeight: '700' },
  connectBtn:    {
    borderRadius: RADIUS.full,
    borderWidth: 1,
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
  },
  connectBtnTxt: { fontSize: FONTS.xs, fontWeight: '700' },

  empty: {
    alignItems: 'center',
    paddingTop: SPACING.xl,
    paddingHorizontal: SPACING.lg,
  },
  emptyOrb:    {
    width: 80, height: 80, borderRadius: 40,
    backgroundColor: COLORS.bgCard,
    borderWidth: 1, borderColor: COLORS.border,
    alignItems: 'center', justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  emptyOrbTxt: { fontSize: 36 },
  emptyTitle:  { fontSize: FONTS.xl, fontWeight: '700', color: COLORS.textSecondary, marginBottom: SPACING.sm, textAlign: 'center' },
  emptySub:    { fontSize: FONTS.md, color: COLORS.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: SPACING.lg },
  tipsCard:    {
    width: '100%', backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border,
    padding: SPACING.md,
  },
  tipsTitle:   { fontSize: FONTS.sm, fontWeight: '700', color: COLORS.textSecondary, marginBottom: SPACING.sm },
  tipRow:      { flexDirection: 'row', gap: SPACING.sm, marginBottom: 5 },
  tipDot:      { color: COLORS.accent, fontWeight: '800', fontSize: FONTS.sm },
  tipTxt:      { flex: 1, fontSize: FONTS.sm, color: COLORS.textMuted, lineHeight: 18 },

  scanningEmpty: { paddingTop: SPACING.xl, alignItems: 'center' },
  scanningEmptyTxt: { fontSize: FONTS.md, color: COLORS.textMuted, fontStyle: 'italic' },

  permCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.xxl,
  },
  permIcon:     { fontSize: 52, marginBottom: SPACING.lg },
  permTitle:    { fontSize: FONTS.xl, fontWeight: '800', color: COLORS.textPrimary, textAlign: 'center', marginBottom: SPACING.md },
  permBody:     { fontSize: FONTS.md, color: COLORS.textSecondary, textAlign: 'center', lineHeight: 22, marginBottom: SPACING.xl },
  permBtn:      {
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.lg,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    marginBottom: SPACING.md,
    shadowColor: COLORS.accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 6,
  },
  permBtnTxt:      { color: '#000', fontWeight: '800', fontSize: FONTS.lg },
  permSettings:    { paddingVertical: SPACING.sm },
  permSettingsTxt: { color: COLORS.textMuted, fontSize: FONTS.sm, fontWeight: '600' },
});
