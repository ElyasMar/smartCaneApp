// ─────────────────────────────────────────────────────────────
// components/BatteryWidget.js
// Shows stick battery level, state, and simulated charge toggle
// ─────────────────────────────────────────────────────────────

import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { COLORS, FONTS, SPACING, RADIUS } from '../constants/theme';
import {
  getBatteryColor,
  getBatteryIcon,
  BATTERY_THRESHOLDS,
} from '../services/batteryService';

export default function BatteryWidget({
  level,
  charging,
  state,
  onToggleCharging,
  onSimulateLow,
}) {
  const fillAnim  = useRef(new Animated.Value(level)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  const color = getBatteryColor(state);
  const icon  = getBatteryIcon(state);

  // Animate bar fill when level changes
  useEffect(() => {
    Animated.timing(fillAnim, {
      toValue: level,
      duration: 600,
      useNativeDriver: false,
    }).start();
  }, [level]);

  // Pulse animation while charging
  useEffect(() => {
    if (charging) {
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, { toValue: 0.6, duration: 700, useNativeDriver: true }),
          Animated.timing(pulseAnim, { toValue: 1,   duration: 700, useNativeDriver: true }),
        ])
      );
      anim.start();
      return () => anim.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [charging]);

  const barWidth = fillAnim.interpolate({
    inputRange:  [0, 100],
    outputRange: ['0%', '100%'],
  });

  const isCritical = state === 'critical';
  const isLow      = state === 'low';

  return (
    <View style={[styles.card, isCritical && styles.cardCritical]}>
      {/* Header row */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <Animated.Text style={[styles.icon, { opacity: charging ? pulseAnim : 1 }]}>
            {icon}
          </Animated.Text>
          <View>
            <Text style={styles.title}>Stick Battery</Text>
            <Text style={[styles.stateLabel, { color }]}>
              {charging ? '⚡ Charging…' : state === 'full' ? '✓ Fully charged' : state === 'critical' ? '⚠ Critically low' : state === 'low' ? 'Low battery' : 'Normal'}
            </Text>
          </View>
        </View>
        <Text style={[styles.percent, { color }]}>{level}%</Text>
      </View>

      {/* Battery bar */}
      <View style={styles.barTrack}>
        {/* Segment markers */}
        {[25, 50, 75].map(pct => (
          <View key={pct} style={[styles.marker, { left: `${pct}%` }]} />
        ))}
        <Animated.View
          style={[styles.barFill, { width: barWidth, backgroundColor: color }]}
        />
      </View>

      {/* Level labels */}
      <View style={styles.barLabels}>
        <Text style={styles.barLabel}>0%</Text>
        <View style={styles.thresholdChip}>
          <View style={[styles.thresholdDot, { backgroundColor: COLORS.danger }]} />
          <Text style={styles.barLabel}>Critical {BATTERY_THRESHOLDS.CRITICAL}%</Text>
        </View>
        <View style={styles.thresholdChip}>
          <View style={[styles.thresholdDot, { backgroundColor: COLORS.warning }]} />
          <Text style={styles.barLabel}>Low {BATTERY_THRESHOLDS.LOW}%</Text>
        </View>
        <Text style={styles.barLabel}>100%</Text>
      </View>

      {/* Warning */}
      {(isCritical || isLow) && (
        <View style={[styles.warn, { borderColor: color, backgroundColor: color + '18' }]}>
          <Text style={[styles.warnTxt, { color }]}>
            {isCritical
              ? '⚠ Charge your stick immediately — it may shut off soon!'
              : '🔋 Battery is low. Charge soon to stay connected.'}
          </Text>
        </View>
      )}

      {/* Action buttons */}
      <View style={styles.actions}>
        <TouchableOpacity
          style={[styles.btn, charging && styles.btnActive]}
          onPress={onToggleCharging}
          accessibilityLabel={charging ? 'Stop charging simulation' : 'Simulate charging'}
        >
          <Text style={[styles.btnTxt, charging && styles.btnTxtActive]}>
            {charging ? '⚡ Stop Charging' : '🔌 Simulate Charging'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.btnGhost}
          onPress={onSimulateLow}
          accessibilityLabel="Simulate low battery"
        >
          <Text style={styles.btnGhostTxt}>🪫 Test Low Battery</Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.note}>
        Simulation active — real data arrives from ESP32 via BLE/MQTT
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    marginBottom: SPACING.md,
  },
  cardCritical: { borderColor: COLORS.danger },

  header:    { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SPACING.md },
  titleRow:  { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  icon:      { fontSize: 28 },
  title:     { fontSize: FONTS.md, fontWeight: '700', color: COLORS.textPrimary },
  stateLabel:{ fontSize: FONTS.xs, fontWeight: '600', marginTop: 2 },
  percent:   { fontSize: FONTS.xxxl, fontWeight: '800' },

  barTrack: {
    height: 16,
    backgroundColor: COLORS.bgElevated,
    borderRadius: RADIUS.full,
    overflow: 'hidden',
    marginBottom: SPACING.sm,
    position: 'relative',
  },
  barFill: {
    height: '100%',
    borderRadius: RADIUS.full,
  },
  marker: {
    position: 'absolute',
    top: 0, bottom: 0,
    width: 1,
    backgroundColor: COLORS.bg,
    zIndex: 1,
  },
  barLabels: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: SPACING.md },
  barLabel:  { fontSize: 9, color: COLORS.textMuted, fontWeight: '500' },
  thresholdChip: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  thresholdDot:  { width: 5, height: 5, borderRadius: 3 },

  warn:    { borderRadius: RADIUS.sm, borderWidth: 1, padding: SPACING.sm, marginBottom: SPACING.md },
  warnTxt: { fontSize: FONTS.sm, fontWeight: '600', lineHeight: 18 },

  actions:   { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.sm },
  btn: {
    flex: 1, paddingVertical: SPACING.sm, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: COLORS.borderActive,
    alignItems: 'center', backgroundColor: COLORS.bgElevated,
  },
  btnActive: { backgroundColor: 'rgba(79,195,247,0.15)', borderColor: COLORS.accent },
  btnTxt:    { fontSize: FONTS.sm, fontWeight: '600', color: COLORS.textSecondary },
  btnTxtActive: { color: COLORS.accent },
  btnGhost: {
    flex: 1, paddingVertical: SPACING.sm, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: 'rgba(255,179,0,0.3)',
    alignItems: 'center', backgroundColor: 'rgba(255,179,0,0.08)',
  },
  btnGhostTxt: { fontSize: FONTS.sm, fontWeight: '600', color: COLORS.warning },
  note: { fontSize: 10, color: COLORS.textMuted, textAlign: 'center', marginTop: 2 },
});
