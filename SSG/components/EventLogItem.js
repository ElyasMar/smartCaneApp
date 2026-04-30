import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS, FONTS, SPACING, RADIUS } from '../constants/theme';
import { LOG_TYPES } from '../services/logService';

const CFG = {
  [LOG_TYPES.FALL_DETECTED]:       { color: COLORS.danger,  bg: 'rgba(255,68,68,0.08)',   border: 'rgba(255,68,68,0.22)',   dot: COLORS.danger  },
  [LOG_TYPES.STATUS_RESET]:        { color: COLORS.safe,    bg: 'rgba(0,245,147,0.06)',   border: 'rgba(0,245,147,0.2)',    dot: COLORS.safe    },
  [LOG_TYPES.APP_STARTED]:         { color: COLORS.accent,  bg: 'rgba(0,212,255,0.06)',   border: 'rgba(0,212,255,0.18)',   dot: COLORS.accent  },
  [LOG_TYPES.DEVICE_CONNECTED]:    { color: COLORS.accent,  bg: 'rgba(0,212,255,0.06)',   border: 'rgba(0,212,255,0.18)',   dot: COLORS.accent  },
  [LOG_TYPES.DEVICE_DISCONNECTED]: { color: COLORS.textMuted, bg: 'rgba(255,255,255,0.02)', border: COLORS.border,          dot: COLORS.textMuted },
  [LOG_TYPES.BATTERY_LOW]:         { color: COLORS.warning, bg: 'rgba(255,184,0,0.06)',   border: 'rgba(255,184,0,0.22)',   dot: COLORS.warning },
  [LOG_TYPES.BATTERY_CRITICAL]:    { color: COLORS.danger,  bg: 'rgba(255,68,68,0.08)',   border: 'rgba(255,68,68,0.22)',   dot: COLORS.danger  },
  [LOG_TYPES.BATTERY_FULL]:        { color: COLORS.safe,    bg: 'rgba(0,245,147,0.06)',   border: 'rgba(0,245,147,0.2)',    dot: COLORS.safe    },
  [LOG_TYPES.GPS_ACQUIRED]:        { color: COLORS.accent,  bg: 'rgba(0,212,255,0.06)',   border: 'rgba(0,212,255,0.18)',   dot: COLORS.accent  },
};

export default function EventLogItem({ entry }) {
  const cfg = CFG[entry.type] ?? { color: COLORS.textSecondary, bg: 'rgba(255,255,255,0.02)', border: COLORS.border, dot: COLORS.textMuted };
  return (
    <View style={[st.row, { backgroundColor: cfg.bg, borderColor: cfg.border }]}>
      <View style={[st.dotWrap]}>
        <View style={[st.dot, { backgroundColor: cfg.dot }]} />
        <View style={[st.line, { backgroundColor: cfg.dot + '20' }]} />
      </View>
      <View style={st.body}>
        <Text style={[st.label, { color: cfg.color }]}>{entry.label}</Text>
        <Text style={st.time}>{entry.displayDate} · {entry.displayTime}</Text>
      </View>
    </View>
  );
}

const st = StyleSheet.create({
  row:    { flexDirection: 'row', borderRadius: RADIUS.md, borderWidth: 1, padding: SPACING.md, marginBottom: SPACING.sm },
  dotWrap:{ alignItems: 'center', marginRight: SPACING.sm, paddingTop: 3 },
  dot:    { width: 9, height: 9, borderRadius: 5 },
  line:   { width: 1.5, flex: 1, marginTop: 4 },
  body:   { flex: 1 },
  label:  { fontSize: FONTS.md, fontWeight: '700', marginBottom: 3 },
  time:   { fontSize: FONTS.xs, color: COLORS.textMuted, letterSpacing: 0.2 },
});
