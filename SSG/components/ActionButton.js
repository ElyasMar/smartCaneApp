// ActionButton — production glass morphism button with shimmer
import React, { useRef } from 'react';
import { TouchableOpacity, Text, StyleSheet, Animated, View, ActivityIndicator } from 'react-native';
import { COLORS, FONTS, SPACING, RADIUS } from '../constants/theme';

const VARIANTS = {
  danger:  { bg: '#FF444422', border: '#FF4444', text: '#FF6666', glow: '#FF444430', icon: '#FF4444' },
  success: { bg: '#00F59322', border: '#00F593', text: '#00F593', glow: '#00F59330', icon: '#00F593' },
  primary: { bg: '#00D4FF18', border: '#00D4FF', text: '#00D4FF', glow: '#00D4FF28', icon: '#00D4FF' },
  ghost:   { bg: 'transparent', border: '#2A4A7A', text: '#7A9BC4', glow: 'transparent', icon: '#7A9BC4' },
  purple:  { bg: '#A855F718', border: '#A855F7', text: '#A855F7', glow: '#A855F728', icon: '#A855F7' },
};

export default function ActionButton({
  label, onPress, variant = 'primary', icon,
  disabled = false, loading = false,
  size = 'large', style,
}) {
  const scale     = useRef(new Animated.Value(1)).current;
  const shimmer   = useRef(new Animated.Value(0)).current;
  const v         = VARIANTS[variant] ?? VARIANTS.primary;
  const isLarge   = size === 'large';
  const minHeight = isLarge ? 64 : 52;
  const fontSize  = isLarge ? FONTS.lg : FONTS.md;

  const onIn = () => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 0.97, tension: 400, friction: 12, useNativeDriver: true }),
      Animated.timing(shimmer, { toValue: 1, duration: 300, useNativeDriver: false }),
    ]).start();
  };

  const onOut = () => {
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, tension: 400, friction: 12, useNativeDriver: true }),
      Animated.timing(shimmer, { toValue: 0, duration: 200, useNativeDriver: false }),
    ]).start();
  };

  const bgColor = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [v.bg, v.border + '28'],
  });

  return (
    <Animated.View style={[st.wrap, { transform: [{ scale }] }, style]}>
      {/* Outer glow */}
      {!disabled && (
        <View style={[st.outerGlow, { backgroundColor: v.glow }]} />
      )}

      <TouchableOpacity
        onPress={onPress}
        onPressIn={onIn}
        onPressOut={onOut}
        disabled={disabled || loading}
        activeOpacity={1}
        accessible
        accessibilityRole="button"
        accessibilityLabel={label}
      >
        <Animated.View style={[
          st.btn,
          {
            minHeight,
            borderColor:     disabled ? COLORS.border      : v.border,
            backgroundColor: disabled ? COLORS.bgElevated  : bgColor,
            shadowColor:     disabled ? 'transparent'      : v.border,
          },
        ]}>
          {/* Inner highlight line at top */}
          {!disabled && (
            <View style={[st.highlight, { backgroundColor: v.border }]} />
          )}

          {loading ? (
            <ActivityIndicator color={v.text} size="small" />
          ) : (
            <View style={st.content}>
              {icon && (
                <Text style={[st.icon, { color: disabled ? COLORS.textMuted : v.icon, fontSize: isLarge ? 20 : 17 }]}>
                  {icon}
                </Text>
              )}
              <Text style={[st.label, {
                color: disabled ? COLORS.textMuted : v.text,
                fontSize,
                letterSpacing: isLarge ? 0.6 : 0.3,
              }]}>
                {label}
              </Text>
            </View>
          )}
        </Animated.View>
      </TouchableOpacity>
    </Animated.View>
  );
}

const st = StyleSheet.create({
  wrap:       { width: '100%', borderRadius: RADIUS.lg },
  outerGlow:  { position: 'absolute', top: -8, bottom: -8, left: -8, right: -8, borderRadius: RADIUS.xl },
  btn: {
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.lg,
    overflow: 'hidden',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.4,
    shadowRadius: 12,
    elevation: 8,
  },
  highlight: {
    position: 'absolute', top: 0, left: '20%', right: '20%',
    height: 1, opacity: 0.4, borderRadius: 1,
  },
  content:    { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  icon:       { fontWeight: '600' },
  label:      { fontWeight: '700' },
});
