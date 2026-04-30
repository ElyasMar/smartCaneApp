// SensorChip — animated mini sensor status chip for the home strip
import React, { useRef, useEffect } from 'react';
import { View, Text, StyleSheet, Animated, TouchableOpacity } from 'react-native';
import { COLORS, FONTS, RADIUS, SPACING } from '../constants/theme';

export default function SensorChip({ icon, label, value, color, alert, onPress }) {
  const pulse = useRef(new Animated.Value(1)).current;
  const glow  = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (alert) {
      const p = Animated.loop(Animated.sequence([
        Animated.timing(pulse, { toValue: 1.05, duration: 500, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1,    duration: 500, useNativeDriver: true }),
      ]));
      const g = Animated.loop(Animated.sequence([
        Animated.timing(glow, { toValue: 1, duration: 600, useNativeDriver: false }),
        Animated.timing(glow, { toValue: 0.3, duration: 600, useNativeDriver: false }),
      ]));
      p.start(); g.start();
      return () => { p.stop(); g.stop(); };
    } else {
      pulse.setValue(1);
      glow.setValue(0);
    }
  }, [alert]);

  const borderColor = glow.interpolate({
    inputRange: [0, 1],
    outputRange: [(color ?? COLORS.border) + '44', color ?? COLORS.border],
  });

  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.75} style={st.touch}>
      <Animated.View style={[
        st.chip,
        { transform: [{ scale: pulse }] },
      ]}>
        <Animated.View style={[st.inner, { borderColor }]}>
          {/* Alert dot */}
          {alert && <View style={[st.alertDot, { backgroundColor: color }]} />}
          <Text style={st.icon}>{icon}</Text>
          <Text style={st.label}>{label}</Text>
          <Text style={[st.value, { color: color ?? COLORS.textSecondary }]} numberOfLines={1}>
            {value}
          </Text>
        </Animated.View>
      </Animated.View>
    </TouchableOpacity>
  );
}

const st = StyleSheet.create({
  touch: { flex: 1 },
  chip:  { flex: 1 },
  inner: {
    flex: 1,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    padding: SPACING.sm,
    alignItems: 'center',
    position: 'relative',
    minHeight: 72,
    justifyContent: 'center',
  },
  alertDot: {
    position: 'absolute', top: 5, right: 5,
    width: 6, height: 6, borderRadius: 3,
  },
  icon:  { fontSize: 18, marginBottom: 3 },
  label: { fontSize: FONTS.xs - 1, color: COLORS.textMuted, fontWeight: '600', letterSpacing: 0.3, marginBottom: 2 },
  value: { fontSize: FONTS.xs, fontWeight: '800', textAlign: 'center' },
});
