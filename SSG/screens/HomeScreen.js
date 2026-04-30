import React, { useRef, useEffect } from 'react';
import {
  View, Text, ScrollView, StyleSheet, StatusBar,
  TouchableOpacity, Animated,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import StatusIndicator from '../components/StatusIndicator';
import ActionButton    from '../components/ActionButton';
import GlassCard       from '../components/GlassCard';
import SensorChip      from '../components/SensorChip';
import PermissionBanner from '../components/PermissionBanner';
import { COLORS, FONTS, SPACING, RADIUS } from '../constants/theme';
import { getBatteryColor, getBatteryIcon } from '../services/batteryService';
import { formatDist } from '../services/sensorService';
import { BLE_STATUS } from '../services/bluetoothService';

// Staggered list item
function StaggerRow({ icon, text, color, delay }) {
  const op = useRef(new Animated.Value(0)).current;
  const tx = useRef(new Animated.Value(16)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(op, { toValue: 1, duration: 350, delay, useNativeDriver: true }),
      Animated.spring(tx, { toValue: 0, tension: 100, friction: 12, delay, useNativeDriver: true }),
    ]).start();
  }, []);
  return (
    <Animated.View style={[s.infoRow, { opacity: op, transform: [{ translateX: tx }] }]}>
      <View style={[s.infoIconWrap, { backgroundColor: (color ?? COLORS.accent) + '18', borderColor: (color ?? COLORS.accent) + '30' }]}>
        <Text style={s.infoIcon}>{icon}</Text>
      </View>
      <Text style={s.infoTxt}>{text}</Text>
    </Animated.View>
  );
}

export default function HomeScreen({ guardian }) {
  const {
    status, isFallen, loading, permOk,
    simulateFall, onReset,
    batteryLevel, batteryCharging, batteryState,
    stickLocation, bleStatus, sensors, reconnectBLE,
  } = guardian;

  const isConnected = bleStatus === BLE_STATUS.CONNECTED;
  const { lidar, ir } = sensors;
  const irAlert  = ir?.left || ir?.right;
  const batColor = getBatteryColor(batteryState);

  // Header slide-in
  const headerOp = useRef(new Animated.Value(0)).current;
  const headerTY = useRef(new Animated.Value(-12)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(headerOp, { toValue: 1, duration: 500, useNativeDriver: true }),
      Animated.spring(headerTY, { toValue: 0, tension: 90, friction: 12, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <ScrollView
        contentContainerStyle={s.scroll}
        showsVerticalScrollIndicator={false}
        scrollEventThrottle={16}
      >
        {/* ── Header ───────────────────────────────── */}
        <Animated.View style={[s.header, { opacity: headerOp, transform: [{ translateY: headerTY }] }]}>
          <View>
            <Text style={s.appName}>Smart Stick</Text>
            <Text style={s.appSub}>Guardian</Text>
          </View>
          <View style={[s.liveChip, isFallen && s.liveChipAlert]}>
            <Animated.View style={[s.liveDot, { backgroundColor: isFallen ? COLORS.danger : COLORS.safe }]} />
            <Text style={[s.liveTxt, { color: isFallen ? COLORS.danger : COLORS.safe }]}>
              {isFallen ? 'ALERT' : 'LIVE'}
            </Text>
          </View>
        </Animated.View>

        <PermissionBanner visible={!permOk} />

        {/* ── Sensor chip strip ─────────────────────── */}
        <View style={s.chipStrip}>
          <SensorChip icon="🔋" label="Battery"
            value={`${batteryLevel}%${batteryCharging ? '⚡' : ''}`}
            color={batColor} alert={batteryLevel < 20} />
          <SensorChip icon="📍" label="GPS"
            value={stickLocation ? 'Fixed' : 'No fix'}
            color={stickLocation ? COLORS.safe : COLORS.textMuted} />
          <SensorChip icon="📡" label="LiDAR"
            value={lidar?.dist > 0 ? formatDist(lidar.dist) : '—'}
            color={lidar?.warning ? COLORS.danger : lidar?.dist > 0 ? COLORS.safe : COLORS.textMuted}
            alert={lidar?.warning} />
          <SensorChip icon="👁" label="IR"
            value={irAlert ? (ir?.left && ir?.right ? 'Both' : ir?.left ? 'Left' : 'Right') : 'Clear'}
            color={irAlert ? COLORS.danger : COLORS.safe}
            alert={irAlert} />
          <SensorChip icon="🔵" label="BLE"
            value={isConnected ? 'Live' : 'Off'}
            color={isConnected ? COLORS.accent : COLORS.textMuted}
            alert={!isConnected} />
        </View>

        {/* Inline warnings */}
        {lidar?.warning && (
          <GlassCard delay={0} accentColor={COLORS.warning} glowColor={COLORS.warning} style={{ marginBottom: 10 }}>
            <View style={s.warnRow}>
              <Text style={s.warnIcon}>📡</Text>
              <Text style={s.warnTxt}>Obstacle {formatDist(lidar.dist)} ahead — slow down</Text>
            </View>
          </GlassCard>
        )}
        {irAlert && (
          <GlassCard delay={0} accentColor={COLORS.danger} glowColor={COLORS.danger} style={{ marginBottom: 10 }}>
            <View style={s.warnRow}>
              <Text style={s.warnIcon}>⚠</Text>
              <Text style={[s.warnTxt, { color: COLORS.danger }]}>
                Side obstacle detected —{ir?.left ? ' left' : ''}{ir?.right ? ' right' : ''}
              </Text>
            </View>
          </GlassCard>
        )}

        {/* ── Status orb ───────────────────────────── */}
        <StatusIndicator status={status} />

        {/* ── Fall alert banner ────────────────────── */}
        {isFallen && (
          <GlassCard delay={0} accentColor={COLORS.danger} glowColor={COLORS.danger} style={s.alertCard}>
            <View style={s.alertRow}>
              <View style={s.alertIconWrap}>
                <Text style={s.alertIconTxt}>🚨</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.alertTitle}>Fall Detected!</Text>
                <Text style={s.alertBody}>Your stick may have fallen. Please check immediately.</Text>
              </View>
            </View>
          </GlassCard>
        )}

        {/* ── Action buttons ───────────────────────── */}
        <View style={s.actions}>
          {!isFallen ? (
            <ActionButton
              label="Simulate Fall"
              icon="📡"
              variant="danger"
              onPress={simulateFall}
              loading={loading}
              size="large"
            />
          ) : (
            <>
              <ActionButton
                label="Reset Status"
                icon="✓"
                variant="success"
                onPress={onReset}
                loading={loading}
                size="large"
              />
              <ActionButton
                label="Simulate Again"
                icon="📡"
                variant="ghost"
                onPress={simulateFall}
                size="medium"
              />
            </>
          )}
        </View>

        {/* ── Active sensors list ───────────────────── */}
        <GlassCard delay={100} accentColor={COLORS.accent}>
          <Text style={s.cardTitle}>Active sensors</Text>
          {[
            ['⚖️', 'MPU-6050 — fall detection',                COLORS.danger],
            ['📡', 'TF-Luna LiDAR — forward obstacle distance', COLORS.accent],
            ['👁',  'TCRT5000 ×2 — side IR obstacles',          COLORS.warning],
            ['📍', 'NEO-6M GPS — real-time location',           COLORS.safe],
            ['🔋', 'MAX17048 — precision fuel gauge',            COLORS.safe],
            ['📳', 'Vibration motors ×2 — haptic direction',    COLORS.purple],
            ['🔊', 'MAX98357 I2S — audio alerts',               COLORS.accent],
          ].map(([icon, text, color], i) => (
            <StaggerRow key={text} icon={icon} text={text} color={color} delay={120 + i * 55} />
          ))}
        </GlassCard>

        {/* ── BLE connection card ───────────────────── */}
        <GlassCard
          delay={200}
          accentColor={isConnected ? COLORS.accent : COLORS.textMuted}
          glowColor={isConnected ? COLORS.accent : undefined}
        >
          <View style={s.bleRow}>
            <View style={[s.bleDot, { backgroundColor: isConnected ? COLORS.safe : COLORS.danger }]} />
            <View style={{ flex: 1 }}>
              <Text style={s.bleTitle}>
                {isConnected ? 'ESP32-S3 Connected' : 'Waiting for ESP32-S3'}
              </Text>
              <Text style={s.bleBody}>
                {isConnected
                  ? 'All sensors live · BLE streaming active'
                  : 'Simulation mode active · Scanning in background'}
              </Text>
            </View>
          </View>
          {!isConnected && (
            <TouchableOpacity onPress={reconnectBLE} style={s.reconnectBtn} accessibilityLabel="Reconnect">
              <Text style={s.reconnectTxt}>🔍  Scan for device</Text>
            </TouchableOpacity>
          )}
        </GlassCard>

      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: COLORS.bg },
  scroll: { paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, paddingBottom: 100 },

  header:       { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.lg, paddingTop: SPACING.sm },
  appName:      { fontSize: FONTS.xxl, fontWeight: '800', color: COLORS.textPrimary, letterSpacing: -0.5 },
  appSub:       { fontSize: FONTS.lg, color: COLORS.accent, fontWeight: '700', letterSpacing: 1.5 },
  liveChip:     { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.safeGlow, borderColor: COLORS.safe + '44', borderWidth: 1, borderRadius: RADIUS.full, paddingHorizontal: SPACING.md, paddingVertical: 6, gap: 6 },
  liveChipAlert:{ backgroundColor: COLORS.dangerGlow, borderColor: COLORS.danger + '44' },
  liveDot:      { width: 7, height: 7, borderRadius: 4 },
  liveTxt:      { fontSize: FONTS.xs, fontWeight: '800', letterSpacing: 1.5 },

  chipStrip: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.md },

  warnRow:  { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  warnIcon: { fontSize: 20 },
  warnTxt:  { flex: 1, fontSize: FONTS.sm, fontWeight: '700', color: COLORS.warning },

  alertCard: { marginBottom: SPACING.md },
  alertRow:  { flexDirection: 'row', alignItems: 'center', gap: SPACING.md },
  alertIconWrap: { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.dangerGlow, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: COLORS.danger + '44' },
  alertIconTxt:  { fontSize: 22 },
  alertTitle:    { fontSize: FONTS.lg, fontWeight: '800', color: COLORS.danger, marginBottom: 3 },
  alertBody:     { fontSize: FONTS.sm, color: COLORS.danger + 'CC', lineHeight: 18 },

  actions: { gap: SPACING.sm, marginBottom: SPACING.lg },

  cardTitle: { fontSize: FONTS.lg, fontWeight: '800', color: COLORS.textPrimary, marginBottom: SPACING.md, letterSpacing: 0.2 },

  infoRow:    { flexDirection: 'row', alignItems: 'center', marginBottom: SPACING.sm, gap: SPACING.sm },
  infoIconWrap: { width: 32, height: 32, borderRadius: RADIUS.sm, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  infoIcon:   { fontSize: 15 },
  infoTxt:    { flex: 1, fontSize: FONTS.sm, color: COLORS.textSecondary, lineHeight: 19 },

  bleRow:   { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, marginBottom: SPACING.sm },
  bleDot:   { width: 9, height: 9, borderRadius: 5 },
  bleTitle: { fontSize: FONTS.md, fontWeight: '700', color: COLORS.textPrimary, marginBottom: 2 },
  bleBody:  { fontSize: FONTS.sm, color: COLORS.textMuted },
  reconnectBtn: { backgroundColor: COLORS.accentGlow, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.accent + '44', padding: SPACING.sm, alignItems: 'center', marginTop: SPACING.xs },
  reconnectTxt: { color: COLORS.accent, fontWeight: '700', fontSize: FONTS.sm },
});
