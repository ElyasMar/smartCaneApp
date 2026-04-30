// ═══════════════════════════════════════════════════════════
// Design System — Smart Stick Guardian v3
// Production-grade dark UI: deep navy + neon accents
// ═══════════════════════════════════════════════════════════

export const COLORS = {
  // Backgrounds — layered depth
  bg:           '#070D1A',   // deepest
  bgCard:       '#0D1B33',   // card surface
  bgElevated:   '#132040',   // elevated / pressed
  bgGlass:      'rgba(13,27,51,0.75)',   // frosted glass

  // Primary accent — electric cyan
  accent:       '#00D4FF',
  accentDim:    '#0099CC',
  accentGlow:   'rgba(0,212,255,0.15)',
  accentGlow2:  'rgba(0,212,255,0.06)',

  // Status — safe
  safe:         '#00F593',
  safeDim:      '#00C274',
  safeGlow:     'rgba(0,245,147,0.14)',

  // Status — danger
  danger:       '#FF4444',
  dangerDim:    '#CC2222',
  dangerGlow:   'rgba(255,68,68,0.14)',

  // Status — warning
  warning:      '#FFB800',
  warningDim:   '#CC9400',
  warningGlow:  'rgba(255,184,0,0.14)',

  // Status — purple (secondary accent)
  purple:       '#A855F7',
  purpleGlow:   'rgba(168,85,247,0.14)',

  // Text hierarchy
  textPrimary:   '#F0F6FF',
  textSecondary: '#7A9BC4',
  textMuted:     '#3D5A7A',
  textDisabled:  '#253A50',

  // Borders
  border:       '#1A2E4A',
  borderActive: '#2A4A7A',
  borderGlow:   'rgba(0,212,255,0.25)',

  // Chart/graph
  chart1: '#00D4FF',
  chart2: '#00F593',
  chart3: '#A855F7',
  chart4: '#FFB800',
};

export const FONTS = {
  xs:      11,
  sm:      13,
  md:      15,
  lg:      17,
  xl:      21,
  xxl:     26,
  xxxl:    34,
  display: 46,
};

export const SPACING = {
  xs:  4,
  sm:  8,
  md:  16,
  lg:  24,
  xl:  32,
  xxl: 48,
};

export const RADIUS = {
  xs:   6,
  sm:   10,
  md:   16,
  lg:   22,
  xl:   30,
  full: 9999,
};

// Reusable shadow presets
export const SHADOWS = {
  card: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 20,
    elevation: 12,
  },
  glow_cyan: {
    shadowColor: '#00D4FF',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
  glow_green: {
    shadowColor: '#00F593',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
  glow_red: {
    shadowColor: '#FF4444',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
};
