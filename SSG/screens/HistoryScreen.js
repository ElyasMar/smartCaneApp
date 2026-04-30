import React, { useRef, useEffect } from 'react';
import { View, Text, FlatList, StyleSheet, StatusBar, TouchableOpacity, Alert, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import EventLogItem from '../components/EventLogItem';
import { COLORS, FONTS, SPACING, RADIUS } from '../constants/theme';
import { LOG_TYPES } from '../services/logService';

function StatCard({ value, label, color, delay }) {
  const op  = useRef(new Animated.Value(0)).current;
  const sc  = useRef(new Animated.Value(0.85)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(op, { toValue: 1, duration: 380, delay, useNativeDriver: true }),
      Animated.spring(sc, { toValue: 1, tension: 100, friction: 10, delay, useNativeDriver: true }),
    ]).start();
  }, []);
  return (
    <Animated.View style={[st.statCard, { opacity: op, transform: [{ scale: sc }], borderColor: color + '44', backgroundColor: color + '0D' }]}>
      <View style={[st.statDot, { backgroundColor: color }]} />
      <Text style={[st.statNum, { color }]}>{value}</Text>
      <Text style={st.statLabel}>{label}</Text>
    </Animated.View>
  );
}

export default function HistoryScreen({ guardian }) {
  const { eventLog, clearLog } = guardian;
  const falls  = eventLog.filter(e => e.type === LOG_TYPES.FALL_DETECTED).length;
  const resets = eventLog.filter(e => e.type === LOG_TYPES.STATUS_RESET).length;

  const askClear = () =>
    Alert.alert('Clear History', 'Delete all recorded events?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearLog },
    ]);

  // Header animation
  const headerOp = useRef(new Animated.Value(0)).current;
  const headerTY = useRef(new Animated.Value(-10)).current;
  useEffect(() => {
    Animated.parallel([
      Animated.timing(headerOp, { toValue: 1, duration: 400, useNativeDriver: true }),
      Animated.spring(headerTY, { toValue: 0, tension: 90, friction: 12, useNativeDriver: true }),
    ]).start();
  }, []);

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <View style={s.container}>

        {/* Header */}
        <Animated.View style={[s.header, { opacity: headerOp, transform: [{ translateY: headerTY }] }]}>
          <View>
            <Text style={s.title}>Event History</Text>
            <Text style={s.sub}>{eventLog.length} recorded events</Text>
          </View>
          {eventLog.length > 0 && (
            <TouchableOpacity onPress={askClear} style={s.clearBtn} accessibilityLabel="Clear history">
              <Text style={s.clearTxt}>Clear all</Text>
            </TouchableOpacity>
          )}
        </Animated.View>

        {/* Stats */}
        {eventLog.length > 0 && (
          <View style={s.statsRow}>
            <StatCard value={falls}          label="Falls"  color={COLORS.danger}  delay={0}   />
            <StatCard value={resets}         label="Resets" color={COLORS.safe}    delay={80}  />
            <StatCard value={eventLog.length} label="Total"  color={COLORS.accent}  delay={160} />
          </View>
        )}

        {/* Timeline */}
        <FlatList
          data={eventLog}
          keyExtractor={i => i.id}
          renderItem={({ item }) => <EventLogItem entry={item} />}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={s.list}
          ListEmptyComponent={
            <View style={s.empty}>
              <View style={s.emptyOrb}>
                <Text style={s.emptyOrbTxt}>📋</Text>
              </View>
              <Text style={s.emptyTitle}>No events yet</Text>
              <Text style={s.emptySub}>Fall detections and resets will appear here as a live timeline.</Text>
            </View>
          }
        />
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: COLORS.bg },
  container: { flex: 1, paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm },

  header:   { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: SPACING.lg, paddingTop: SPACING.sm },
  title:    { fontSize: FONTS.xxl, fontWeight: '800', color: COLORS.textPrimary },
  sub:      { fontSize: FONTS.xs,  color: COLORS.textMuted, marginTop: 3 },
  clearBtn: { backgroundColor: COLORS.dangerGlow, borderColor: COLORS.danger + '44', borderWidth: 1, borderRadius: RADIUS.full, paddingHorizontal: SPACING.md, paddingVertical: 6 },
  clearTxt: { color: COLORS.danger, fontSize: FONTS.sm, fontWeight: '700' },

  statsRow: { flexDirection: 'row', gap: SPACING.sm, marginBottom: SPACING.lg },
  list:     { paddingBottom: 100 },

  empty:      { alignItems: 'center', paddingTop: 60, paddingHorizontal: SPACING.xl },
  emptyOrb:   { width: 80, height: 80, borderRadius: 40, backgroundColor: COLORS.bgCard, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', marginBottom: SPACING.lg },
  emptyOrbTxt:{ fontSize: 36 },
  emptyTitle: { fontSize: FONTS.xl, fontWeight: '700', color: COLORS.textSecondary, marginBottom: SPACING.sm, textAlign: 'center' },
  emptySub:   { fontSize: FONTS.md, color: COLORS.textMuted, textAlign: 'center', lineHeight: 22 },
});

const st = StyleSheet.create({
  statCard: { flex: 1, borderRadius: RADIUS.lg, borderWidth: 1, alignItems: 'center', paddingVertical: SPACING.md, position: 'relative', overflow: 'hidden' },
  statDot:  { position: 'absolute', top: 8, right: 8, width: 6, height: 6, borderRadius: 3 },
  statNum:  { fontSize: FONTS.xxl + 4, fontWeight: '800', marginBottom: 3 },
  statLabel:{ fontSize: FONTS.xs, color: COLORS.textMuted, fontWeight: '600', letterSpacing: 0.5 },
});
