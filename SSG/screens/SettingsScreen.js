import React, { useRef, useEffect } from 'react';
import { View, Text, Switch, StyleSheet, StatusBar, ScrollView, TouchableOpacity, Linking, Animated } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import GlassCard from '../components/GlassCard';
import { COLORS, FONTS, SPACING, RADIUS } from '../constants/theme';

function ToggleRow({ icon, title, sub, value, onChange, accentColor }) {
  const c = accentColor ?? COLORS.accent;
  return (
    <View style={s.tRow}>
      <View style={[s.tIconWrap, { backgroundColor: c + '15', borderColor: c + '30' }]}>
        <Text style={s.tIcon}>{icon}</Text>
      </View>
      <View style={s.tText}>
        <Text style={s.tTitle}>{title}</Text>
        {sub && <Text style={s.tSub}>{sub}</Text>}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        trackColor={{ false: COLORS.bgElevated, true: c + 'AA' }}
        thumbColor={value ? '#fff' : COLORS.textMuted}
        ios_backgroundColor={COLORS.bgElevated}
      />
    </View>
  );
}

function InfoRow({ icon, label, value, onPress }) {
  return (
    <TouchableOpacity
      style={s.infoRow}
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={onPress ? 0.7 : 1}
    >
      <Text style={s.infoIcon}>{icon}</Text>
      <Text style={s.infoLabel}>{label}</Text>
      <Text style={[s.infoValue, onPress && { color: COLORS.accent }]}>{value}</Text>
    </TouchableOpacity>
  );
}

function BadgeRow({ icon, label, color }) {
  return (
    <View style={s.badgeRow}>
      <Text style={s.badgeRowIcon}>{icon}</Text>
      <Text style={s.badgeRowLabel}>{label}</Text>
      <View style={[s.badge, { backgroundColor: color + '20', borderColor: color + '44' }]}>
        <Text style={[s.badgeTxt, { color }]}>ON</Text>
      </View>
    </View>
  );
}

function Div() { return <View style={s.div} />; }

function Section({ title }) {
  return <Text style={s.section}>{title}</Text>;
}

export default function SettingsScreen({ guardian }) {
  const { settings, updateSetting } = guardian;

  const headerOp = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(headerOp, { toValue: 1, duration: 450, useNativeDriver: true }).start();
  }, []);

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />
      <ScrollView contentContainerStyle={s.scroll} showsVerticalScrollIndicator={false}>

        <Animated.View style={{ opacity: headerOp }}>
          <Text style={s.pageTitle}>Settings</Text>
          <Text style={s.pageSub}>Customize your guardian</Text>
        </Animated.View>

        {/* Alert preferences */}
        <Section title="ALERT PREFERENCES" />
        <GlassCard delay={50} accentColor={COLORS.danger}>
          <ToggleRow icon="🔊" title="Alert sound"   sub="Play audio on fall detection"    value={settings.soundEnabled}     onChange={v => updateSetting('soundEnabled', v)}     accentColor={COLORS.danger} />
          <Div />
          <ToggleRow icon="📳" title="Vibration"     sub="Vibrate phone on fall"            value={settings.vibrationEnabled} onChange={v => updateSetting('vibrationEnabled', v)} accentColor={COLORS.danger} />
          <Div />
          <ToggleRow icon="🔈" title="Voice alert"   sub='"Your stick has fallen" via TTS'  value={settings.speechEnabled}    onChange={v => updateSetting('speechEnabled', v)}    accentColor={COLORS.danger} />
          <Div />
          <ToggleRow icon="🔁" title="Repeat alerts" sub="Re-alert every 8s until reset"   value={settings.repeatedAlerts}   onChange={v => updateSetting('repeatedAlerts', v)}   accentColor={COLORS.danger} />
        </GlassCard>

        {/* Battery alerts */}
        <Section title="BATTERY ALERTS" />
        <GlassCard delay={100} accentColor={COLORS.warning}>
          <BadgeRow icon="✅" label="Fully charged (≥ 95%)"    color={COLORS.safe}    />
          <Div />
          <BadgeRow icon="🔋" label="Low battery alert (≤ 20%)" color={COLORS.warning} />
          <Div />
          <BadgeRow icon="🪫" label="Critical alert (≤ 10%)"    color={COLORS.danger}  />
        </GlassCard>

        {/* Hardware */}
        <Section title="HARDWARE" />
        <GlassCard delay={150} accentColor={COLORS.accent}>
          <InfoRow icon="🔵" label="Bluetooth device" value="Not connected" />
          <Div />
          <InfoRow icon="📡" label="Wi-Fi / MQTT"     value="Not configured" />
          <Div />
          <View style={s.hwNote}>
            <Text style={s.hwNoteTxt}>
              Connect ESP32-S3 via BLE for live fall, GPS, LiDAR, IR, and battery data.
            </Text>
          </View>
        </GlassCard>

        {/* Emergency contact (future) */}
        <Section title="EMERGENCY CONTACT" />
        <GlassCard delay={200} accentColor={COLORS.purple}>
          <View style={s.futureRow}>
            <View style={[s.futureIconWrap, { backgroundColor: COLORS.purple + '15' }]}>
              <Text style={s.futureIcon}>👤</Text>
            </View>
            <View style={s.futureText}>
              <Text style={s.futureTitle}>Add emergency contact</Text>
              <Text style={s.futureSub}>Send SMS to a caregiver on fall — coming soon</Text>
            </View>
            <View style={[s.soon, { backgroundColor: COLORS.purple + '20', borderColor: COLORS.purple + '55' }]}>
              <Text style={[s.soonTxt, { color: COLORS.purple }]}>Soon</Text>
            </View>
          </View>
        </GlassCard>

        {/* App info */}
        <Section title="APP INFO" />
        <GlassCard delay={250} accentColor={COLORS.textMuted}>
          <InfoRow icon="📱" label="Version"       value="2.0.0" />
          <Div />
          <InfoRow icon="🛡️" label="Build"         value="Smart Stick Guardian" />
          <Div />
          <InfoRow icon="📖" label="Documentation" value="View →" onPress={() => Linking.openURL('https://github.com')} />
        </GlassCard>

        <Text style={s.footer}>Smart Stick Guardian · Assistive Technology{'\n'}Designed for visually impaired users</Text>

      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:      { flex: 1, backgroundColor: COLORS.bg },
  scroll:    { paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, paddingBottom: 100 },
  pageTitle: { fontSize: FONTS.xxl, fontWeight: '800', color: COLORS.textPrimary, paddingTop: SPACING.sm },
  pageSub:   { fontSize: FONTS.sm, color: COLORS.textMuted, marginTop: 3, marginBottom: SPACING.lg },

  section:   { fontSize: FONTS.xs, color: COLORS.textMuted, fontWeight: '700', letterSpacing: 2, marginBottom: SPACING.sm, marginTop: SPACING.lg },

  tRow:      { flexDirection: 'row', alignItems: 'center', paddingVertical: SPACING.sm, gap: SPACING.md },
  tIconWrap: { width: 36, height: 36, borderRadius: RADIUS.sm, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tIcon:     { fontSize: 18 },
  tText:     { flex: 1 },
  tTitle:    { fontSize: FONTS.md, color: COLORS.textPrimary, fontWeight: '600' },
  tSub:      { fontSize: FONTS.xs, color: COLORS.textMuted, marginTop: 2, lineHeight: 15 },

  infoRow:   { flexDirection: 'row', alignItems: 'center', paddingVertical: SPACING.sm, gap: SPACING.sm },
  infoIcon:  { fontSize: 18, width: 26, textAlign: 'center' },
  infoLabel: { flex: 1, fontSize: FONTS.md, color: COLORS.textSecondary, fontWeight: '500' },
  infoValue: { fontSize: FONTS.sm, color: COLORS.textMuted, fontWeight: '600' },

  badgeRow:      { flexDirection: 'row', alignItems: 'center', paddingVertical: SPACING.sm, gap: SPACING.sm },
  badgeRowIcon:  { fontSize: 18, width: 26, textAlign: 'center' },
  badgeRowLabel: { flex: 1, fontSize: FONTS.md, color: COLORS.textSecondary, fontWeight: '500' },
  badge:         { borderRadius: RADIUS.full, paddingHorizontal: SPACING.sm, paddingVertical: 3, borderWidth: 1 },
  badgeTxt:      { fontSize: FONTS.xs, fontWeight: '800', letterSpacing: 0.5 },

  div:       { height: 1, backgroundColor: COLORS.border, marginLeft: 46 },

  hwNote:    { paddingTop: SPACING.sm },
  hwNoteTxt: { fontSize: FONTS.xs, color: COLORS.textMuted, lineHeight: 17 },

  futureRow:     { flexDirection: 'row', alignItems: 'center', gap: SPACING.md, opacity: 0.6 },
  futureIconWrap:{ width: 36, height: 36, borderRadius: RADIUS.sm, alignItems: 'center', justifyContent: 'center' },
  futureIcon:    { fontSize: 18 },
  futureText:    { flex: 1 },
  futureTitle:   { fontSize: FONTS.md, color: COLORS.textPrimary, fontWeight: '600' },
  futureSub:     { fontSize: FONTS.xs, color: COLORS.textMuted, marginTop: 2 },
  soon:          { borderRadius: RADIUS.full, paddingHorizontal: SPACING.sm, paddingVertical: 3, borderWidth: 1 },
  soonTxt:       { fontSize: FONTS.xs, fontWeight: '800', letterSpacing: 0.3 },

  footer: { fontSize: FONTS.xs, color: COLORS.textMuted, textAlign: 'center', marginTop: SPACING.xl, lineHeight: 20 },
});
