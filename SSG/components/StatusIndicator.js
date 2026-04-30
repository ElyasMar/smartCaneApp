// StatusIndicator — production animated orb with ripple rings
import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { COLORS, FONTS, SPACING, RADIUS } from '../constants/theme';
import { STATUS } from '../hooks/useStickGuardian';

export default function StatusIndicator({ status }) {
  const fallen = status === STATUS.FALLEN;

  // Animations
  const appear  = useRef(new Animated.Value(0)).current;
  const pulse   = useRef(new Animated.Value(1)).current;
  const ring1   = useRef(new Animated.Value(0)).current;
  const ring2   = useRef(new Animated.Value(0)).current;
  const ring3   = useRef(new Animated.Value(0)).current;
  const glow    = useRef(new Animated.Value(0.4)).current;
  const iconRot = useRef(new Animated.Value(0)).current;

  // Entrance
  useEffect(() => {
    Animated.spring(appear, {
      toValue: 1, tension: 80, friction: 8, useNativeDriver: true,
    }).start();
  }, []);

  // Status change flash
  const flash = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(flash, { toValue: 0.7, duration: 80, useNativeDriver: true }),
      Animated.spring(flash, { toValue: 1, tension: 200, friction: 10, useNativeDriver: true }),
    ]).start();
  }, [fallen]);

  // Ripple rings when fallen
  useEffect(() => {
    if (!fallen) {
      ring1.setValue(0); ring2.setValue(0); ring3.setValue(0);
      pulse.setValue(1); glow.setValue(0.4);
      return;
    }

    const makeRipple = (anim, delay) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(delay),
          Animated.timing(anim, { toValue: 1, duration: 1800, useNativeDriver: true }),
          Animated.timing(anim, { toValue: 0, duration: 0, useNativeDriver: true }),
        ])
      );

    const pulseLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.06, duration: 650, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1,    duration: 650, useNativeDriver: true }),
      ])
    );
    const glowLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(glow, { toValue: 1,   duration: 800, useNativeDriver: true }),
        Animated.timing(glow, { toValue: 0.3, duration: 800, useNativeDriver: true }),
      ])
    );

    const r1 = makeRipple(ring1, 0);
    const r2 = makeRipple(ring2, 500);
    const r3 = makeRipple(ring3, 1000);

    r1.start(); r2.start(); r3.start();
    pulseLoop.start(); glowLoop.start();

    return () => { r1.stop(); r2.stop(); r3.stop(); pulseLoop.stop(); glowLoop.stop(); };
  }, [fallen]);

  const color = fallen ? COLORS.danger : COLORS.safe;
  const shadowColor = fallen ? COLORS.danger : COLORS.accent;

  const ringStyle = (anim) => ({
    position: 'absolute',
    width: 260, height: 260,
    borderRadius: 130,
    borderWidth: 1.5,
    borderColor: color,
    transform: [{
      scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1.6] }),
    }],
    opacity: anim.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.6, 0] }),
  });

  return (
    <Animated.View style={[st.wrap, { opacity: appear, transform: [{ scale: appear }] }]}>
      {/* Ripple rings */}
      {fallen && (
        <>
          <Animated.View style={ringStyle(ring1)} />
          <Animated.View style={ringStyle(ring2)} />
          <Animated.View style={ringStyle(ring3)} />
        </>
      )}

      {/* Outer glow halo */}
      <Animated.View style={[st.halo, {
        backgroundColor: color,
        opacity: fallen ? glow.interpolate({ inputRange: [0, 1], outputRange: [0.05, 0.12] }) : 0.06,
      }]} />

      {/* Main card */}
      <Animated.View style={[st.card, {
        borderColor: color,
        transform: [{ scale: Animated.multiply(pulse, flash) }],
        shadowColor,
      }]}>

        {/* Top accent line */}
        <View style={[st.accentLine, { backgroundColor: color }]} />

        {/* Icon orb */}
        <View style={[st.orbWrap, { shadowColor }]}>
          <View style={[st.orbOuter, { borderColor: color + '40', backgroundColor: color + '08' }]}>
            <View style={[st.orbInner, { borderColor: color, backgroundColor: color + '18' }]}>
              <Animated.View style={{ opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [fallen ? 0.8 : 1, 1] }) }}>
                <Text style={[st.orbIcon, { color }]}>
                  {fallen ? '⚠' : '✓'}
                </Text>
              </Animated.View>
            </View>
          </View>
        </View>

        {/* Status text */}
        <Text style={st.eyebrow}>STICK STATUS</Text>
        <Text style={[st.statusWord, { color }]}>
          {fallen ? 'FALLEN' : 'SAFE'}
        </Text>
        <Text style={[st.desc, { color: fallen ? COLORS.danger + 'CC' : COLORS.textSecondary }]}>
          {fallen ? 'Fall alert triggered — check immediately' : 'Monitoring active · All clear'}
        </Text>

        {/* Live indicator dots */}
        <View style={st.dotRow}>
          {[0, 1, 2].map(i => (
            <Animated.View key={i} style={[st.dot, {
              backgroundColor: color,
              opacity: fallen
                ? glow.interpolate({ inputRange: [0, 1], outputRange: [0.2 + i * 0.2, 1] })
                : new Animated.Value(0.4 + i * 0.15),
              transform: [{ scale: fallen
                ? glow.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.2] })
                : new Animated.Value(1),
              }],
            }]} />
          ))}
        </View>
      </Animated.View>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap:       { alignItems: 'center', marginVertical: SPACING.lg, position: 'relative' },
  halo:       { position: 'absolute', width: 300, height: 300, borderRadius: 150 },
  card: {
    width: 300,
    backgroundColor: COLORS.bgCard,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    alignItems: 'center',
    paddingTop: 0,
    paddingBottom: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 24,
    elevation: 16,
    overflow: 'hidden',
  },
  accentLine: { width: '60%', height: 2, borderRadius: 1, marginBottom: SPACING.xl },
  orbWrap: {
    marginBottom: SPACING.lg,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 10,
  },
  orbOuter: {
    width: 100, height: 100, borderRadius: 50,
    borderWidth: 1, alignItems: 'center', justifyContent: 'center',
  },
  orbInner: {
    width: 78, height: 78, borderRadius: 39,
    borderWidth: 1.5, alignItems: 'center', justifyContent: 'center',
  },
  orbIcon:    { fontSize: 34, fontWeight: '700' },
  eyebrow:    { fontSize: FONTS.xs, color: COLORS.textMuted, letterSpacing: 4, fontWeight: '700', marginBottom: 6 },
  statusWord: { fontSize: FONTS.xxxl, fontWeight: '800', letterSpacing: 3, marginBottom: SPACING.sm },
  desc:       { fontSize: FONTS.sm, textAlign: 'center', lineHeight: 20, marginBottom: SPACING.lg, paddingHorizontal: SPACING.sm },
  dotRow:     { flexDirection: 'row', gap: 7 },
  dot:        { width: 7, height: 7, borderRadius: 3.5 },
});
