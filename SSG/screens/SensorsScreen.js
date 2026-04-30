import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, StatusBar, TouchableOpacity, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../components/GlassCard';
import { COLORS, FONTS, SPACING, RADIUS } from '../constants/theme';
import { formatDist, getLidarZone } from '../services/sensorService';
import { BLE_STATUS } from '../services/bluetoothService';

// ── Animated LiDAR arc ────────────────────────────────────────
function LidarGauge({ dist }) {
  const anim  = useRef(new Animated.Value(0)).current;
  const MAX   = 300;
  const pct   = dist > 0 ? Math.min(1, dist / MAX) : 0;
  const zone  = getLidarZone(dist);
  const color = zone?.color ?? COLORS.textMuted;

  useEffect(() => {
    Animated.timing(anim, { toValue: pct, duration: 400, useNativeDriver: false }).start();
  }, [pct]);

  const barW = anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] });

  return (
    <View style={lg.wrap}>
      <View style={lg.topRow}>
        <Text style={lg.dist}>{dist > 0 ? formatDist(dist) : '—'}</Text>
        <View style={[lg.badge, { backgroundColor: color + '22', borderColor: color + '55' }]}>
          <View style={[lg.badgeDot, { backgroundColor: color }]} />
          <Text style={[lg.badgeTxt, { color }]}>{zone?.label ?? 'No signal'}</Text>
        </View>
      </View>
      <View style={lg.track}>
        {/* Threshold markers */}
        <View style={[lg.marker, { left: `${(40/MAX)*100}%`, backgroundColor: COLORS.danger }]} />
        <View style={[lg.marker, { left: `${(80/MAX)*100}%`, backgroundColor: COLORS.warning }]} />
        <Animated.View style={[lg.fill, { width: barW, backgroundColor: color }]} />
      </View>
      <View style={lg.scaleRow}>
        <Text style={[lg.scaleTxt, { color: COLORS.danger }]}>Danger 40cm</Text>
        <Text style={[lg.scaleTxt, { color: COLORS.warning }]}>Caution 80cm</Text>
        <Text style={lg.scaleTxt}>300cm</Text>
      </View>
    </View>
  );
}
const lg = StyleSheet.create({
  wrap:      { paddingVertical: SPACING.sm },
  topRow:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.sm },
  dist:      { fontSize: FONTS.xxl, fontWeight: '800', color: COLORS.textPrimary },
  badge:     { flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: RADIUS.full, borderWidth: 1, paddingHorizontal: SPACING.sm, paddingVertical: 4 },
  badgeDot:  { width: 6, height: 6, borderRadius: 3 },
  badgeTxt:  { fontSize: FONTS.xs, fontWeight: '700', letterSpacing: 0.4 },
  track:     { height: 10, backgroundColor: COLORS.bgElevated, borderRadius: RADIUS.full, overflow: 'hidden', position: 'relative', marginBottom: SPACING.xs },
  marker:    { position: 'absolute', top: 0, bottom: 0, width: 1.5, zIndex: 2 },
  fill:      { height: '100%', borderRadius: RADIUS.full },
  scaleRow:  { flexDirection: 'row', justifyContent: 'space-between' },
  scaleTxt:  { fontSize: 9, color: COLORS.textMuted, fontWeight: '500' },
});

// ── IR sensor visual ──────────────────────────────────────────
function IrPanel({ left, right }) {
  const lPulse = useRef(new Animated.Value(1)).current;
  const rPulse = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const animate = (anim, active) => {
      if (active) {
        return Animated.loop(Animated.sequence([
          Animated.timing(anim, { toValue: 1.08, duration: 400, useNativeDriver: true }),
          Animated.timing(anim, { toValue: 1,    duration: 400, useNativeDriver: true }),
        ])).start();
      } else { anim.setValue(1); }
    };
    animate(lPulse, left); animate(rPulse, right);
  }, [left, right]);

  const SideBox = ({ active, label, anim }) => {
    const c = active ? COLORS.danger : COLORS.safe;
    return (
      <Animated.View style={[ir.box, { borderColor: c + '55', backgroundColor: c + '0D', transform: [{ scale: anim }] }]}>
        <View style={[ir.indicator, { backgroundColor: c }]} />
        <Text style={[ir.sideLabel, { color: c }]}>{label}</Text>
        <Text style={[ir.sideStatus, { color: c }]}>{active ? 'OBSTACLE' : 'Clear'}</Text>
      </Animated.View>
    );
  };

  return (
    <View style={ir.wrap}>
      <SideBox active={left}  label="◀  Left"  anim={lPulse} />
      <View style={ir.center}>
        <Text style={ir.stickEmoji}>🦯</Text>
        <Text style={ir.centerLbl}>TCRT5000</Text>
      </View>
      <SideBox active={right} label="Right  ▶" anim={rPulse} />
    </View>
  );
}
const ir = StyleSheet.create({
  wrap:       { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm, paddingVertical: SPACING.sm },
  box:        { flex: 1, borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, alignItems: 'center', gap: 4 },
  indicator:  { width: 10, height: 10, borderRadius: 5 },
  sideLabel:  { fontSize: FONTS.xs, fontWeight: '700', letterSpacing: 0.4 },
  sideStatus: { fontSize: FONTS.xs, fontWeight: '600', opacity: 0.8 },
  center:     { alignItems: 'center', paddingHorizontal: SPACING.sm },
  stickEmoji: { fontSize: 28, marginBottom: 2 },
  centerLbl:  { fontSize: 9, color: COLORS.textMuted, fontWeight: '600', letterSpacing: 0.3 },
});

// ── Test button ───────────────────────────────────────────────
function TestBtn({ label, onPress, color }) {
  return (
    <TouchableOpacity
      style={[tb.btn, { borderColor: color + '55', backgroundColor: color + '10' }]}
      onPress={onPress}
      accessibilityLabel={label}
    >
      <Text style={[tb.txt, { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}
const tb = StyleSheet.create({
  btn: { flex: 1, paddingVertical: SPACING.sm, borderRadius: RADIUS.md, borderWidth: 1, alignItems: 'center', minWidth: '45%' },
  txt: { fontSize: FONTS.sm, fontWeight: '700', letterSpacing: 0.3 },
});

// ── Row ───────────────────────────────────────────────────────
function Row({ icon, label, value, valueColor }) {
  return (
    <View style={rw.row}>
      <Text style={rw.icon}>{icon}</Text>
      <Text style={rw.label}>{label}</Text>
      <Text style={[rw.value, valueColor && { color: valueColor }]}>{value}</Text>
    </View>
  );
}
const rw = StyleSheet.create({
  row:   { flexDirection: 'row', alignItems: 'center', paddingVertical: SPACING.sm, gap: SPACING.sm },
  icon:  { fontSize: 17, width: 24, textAlign: 'center' },
  label: { flex: 1, fontSize: FONTS.md, color: COLORS.textSecondary, fontWeight: '500' },
  value: { fontSize: FONTS.md, color: COLORS.textPrimary, fontWeight: '700' },
});

function Div() { return <View style={{ height: 1, backgroundColor: COLORS.border, marginLeft: 40 }} />; }

// ── Main ──────────────────────────────────────────────────────
export default function SensorsScreen({ guardian }) {
  const { sensors, bleStatus, reconnectBLE, toggleVibration, toggleAudio, testVibration, testBeep, isConnected } = guardian;
  const { lidar, ir, motors, audio } = sensors;

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        {/* Header */}
        <View style={s.header}>
          <View>
            <Text style={s.title}>Sensors</Text>
            <Text style={s.sub}>Live hardware dashboard</Text>
          </View>
          <View style={[s.bleChip, { borderColor: (isConnected ? COLORS.safe : COLORS.danger) + '55', backgroundColor: (isConnected ? COLORS.safe : COLORS.danger) + '0F' }]}>
            <View style={[s.bleDot, { backgroundColor: isConnected ? COLORS.safe : COLORS.danger }]} />
            <Text style={[s.bleTxt, { color: isConnected ? COLORS.safe : COLORS.danger }]}>
              {bleStatus === BLE_STATUS.SCANNING ? 'Scanning…' : bleStatus === BLE_STATUS.CONNECTING ? 'Connecting…' : isConnected ? 'Connected' : 'Offline'}
            </Text>
          </View>
        </View>

        {/* LiDAR */}
        <GlassCard delay={0} accentColor={lidar?.warning ? COLORS.danger : COLORS.accent} glowColor={lidar?.warning ? COLORS.danger : undefined}>
          <Text style={s.cardTitle}>TF-Luna LiDAR</Text>
          <LidarGauge dist={lidar?.dist} />
          {lidar?.warning && (
            <View style={s.warnBanner}>
              <Text style={s.warnTxt}>⚠  Obstacle within 80 cm — slowing recommended</Text>
            </View>
          )}
        </GlassCard>

        {/* IR */}
        <GlassCard delay={60} accentColor={ir?.left || ir?.right ? COLORS.danger : COLORS.safe}>
          <Text style={s.cardTitle}>IR Obstacle Sensors</Text>
          <IrPanel left={ir?.left ?? false} right={ir?.right ?? false} />
        </GlassCard>

        {/* Vibration */}
        <GlassCard delay={120} accentColor={COLORS.purple}>
          <Text style={s.cardTitle}>Vibration Motors</Text>
          <Row icon="📳" label="Status" value={motors?.vibEnabled ? 'Enabled' : 'Disabled'} valueColor={motors?.vibEnabled ? COLORS.safe : COLORS.textMuted} />
          <Div />
          <View style={s.btnGrid}>
            <TestBtn label="◀ Left"  onPress={() => testVibration('left')}  color={COLORS.accent} />
            <TestBtn label="Right ▶" onPress={() => testVibration('right')} color={COLORS.accent} />
            <TestBtn label="Both"    onPress={() => testVibration('both')}  color={COLORS.safe}   />
            <TestBtn
              label={motors?.vibEnabled ? 'Disable' : 'Enable'}
              onPress={() => toggleVibration(!motors?.vibEnabled)}
              color={motors?.vibEnabled ? COLORS.danger : COLORS.safe}
            />
          </View>
          <Text style={s.hint}>Left/right motors alert to IR obstacles. Both = fall or LiDAR danger.</Text>
        </GlassCard>

        {/* Audio */}
        <GlassCard delay={180} accentColor={COLORS.warning}>
          <Text style={s.cardTitle}>Audio — MAX98357 I2S</Text>
          <Row icon="🔊" label="Amplifier" value="MAX98357" />
          <Div />
          <Row icon="🔉" label="Speaker"   value="8 Ω · 3 W" />
          <Div />
          <Row icon={audio?.audEnabled ? '🔊' : '🔇'} label="Audio alerts"
            value={audio?.audEnabled ? 'Enabled' : 'Disabled'}
            valueColor={audio?.audEnabled ? COLORS.safe : COLORS.textMuted} />
          <Div />
          <View style={s.btnGrid}>
            <TestBtn label="440 Hz"    onPress={() => testBeep(440)}  color={COLORS.accent}  />
            <TestBtn label="880 Hz"    onPress={() => testBeep(880)}  color={COLORS.accent}  />
            <TestBtn label="Fall tone" onPress={() => testBeep(1200)} color={COLORS.danger}  />
            <TestBtn
              label={audio?.audEnabled ? 'Mute' : 'Unmute'}
              onPress={() => toggleAudio(!audio?.audEnabled)}
              color={audio?.audEnabled ? COLORS.danger : COLORS.safe}
            />
          </View>
        </GlassCard>

        {/* BLE */}
        <GlassCard delay={240} accentColor={COLORS.accent} glowColor={isConnected ? COLORS.accent : undefined}>
          <Text style={s.cardTitle}>Bluetooth LE</Text>
          <Row icon="📶" label="Device"   value="SmartStick_ESP32S3" />
          <Div />
          <Row icon="🔗" label="Status"   value={bleStatus} valueColor={isConnected ? COLORS.safe : COLORS.danger} />
          <Div />
          <Row icon="⚡" label="Data rate" value="~200 Hz" />
          {!isConnected && (
            <TouchableOpacity onPress={reconnectBLE} style={s.reconnect} accessibilityLabel="Scan">
              <Text style={s.reconnectTxt}>🔍  Scan for SmartStick_ESP32S3</Text>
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

  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.lg, paddingTop: SPACING.sm },
  title:  { fontSize: FONTS.xxl, fontWeight: '800', color: COLORS.textPrimary },
  sub:    { fontSize: FONTS.xs, color: COLORS.textMuted, marginTop: 2 },
  bleChip:{ flexDirection: 'row', alignItems: 'center', gap: 5, borderRadius: RADIUS.full, borderWidth: 1, paddingHorizontal: SPACING.md, paddingVertical: 6 },
  bleDot: { width: 7, height: 7, borderRadius: 4 },
  bleTxt: { fontSize: FONTS.xs, fontWeight: '800', letterSpacing: 0.5 },

  cardTitle: { fontSize: FONTS.lg, fontWeight: '800', color: COLORS.textPrimary, marginBottom: SPACING.md },

  warnBanner: { marginTop: SPACING.sm, backgroundColor: COLORS.dangerGlow, borderRadius: RADIUS.sm, borderWidth: 1, borderColor: COLORS.danger + '44', padding: SPACING.sm },
  warnTxt:    { color: COLORS.danger, fontWeight: '700', fontSize: FONTS.sm },

  btnGrid:  { flexDirection: 'row', flexWrap: 'wrap', gap: SPACING.sm, marginVertical: SPACING.sm },
  hint:     { fontSize: 10, color: COLORS.textMuted, textAlign: 'center', marginTop: 4 },

  reconnect:    { marginTop: SPACING.md, backgroundColor: COLORS.accentGlow, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.accent + '44', padding: SPACING.md, alignItems: 'center' },
  reconnectTxt: { color: COLORS.accent, fontWeight: '700', fontSize: FONTS.md },
});
