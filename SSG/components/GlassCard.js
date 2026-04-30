// GlassCard — reusable glassmorphism card with animated entrance
import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated } from 'react-native';
import { COLORS, RADIUS } from '../constants/theme';

export default function GlassCard({
  children,
  style,
  delay = 0,
  accentColor,
  noPad = false,
  glowColor,
}) {
  const opacity   = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(18)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1, duration: 400, delay, useNativeDriver: true,
      }),
      Animated.spring(translateY, {
        toValue: 0, tension: 100, friction: 12, delay, useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View style={[
      st.outer,
      glowColor && { shadowColor: glowColor, shadowOpacity: 0.2, shadowRadius: 16, elevation: 8 },
      { opacity, transform: [{ translateY }] },
      style,
    ]}>
      {accentColor && <View style={[st.accentTop, { backgroundColor: accentColor }]} />}
      <View style={[st.inner, noPad && st.noPad]}>
        {children}
      </View>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  outer: {
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    overflow: 'hidden',
    marginBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 16,
    elevation: 10,
  },
  accentTop: { height: 1.5, opacity: 0.7 },
  inner:     { padding: 16 },
  noPad:     { padding: 0 },
});
