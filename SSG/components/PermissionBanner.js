import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Linking } from 'react-native';
import { COLORS, FONTS, SPACING, RADIUS } from '../constants/theme';

export default function PermissionBanner({ visible }) {
  if (!visible) return null;
  return (
    <View style={styles.banner}>
      <Text style={styles.icon}>🔔</Text>
      <View style={styles.text}>
        <Text style={styles.title}>Notifications disabled</Text>
        <Text style={styles.body}>Enable them so fall alerts work in the background.</Text>
      </View>
      <TouchableOpacity onPress={() => Linking.openSettings()} style={styles.btn} accessibilityLabel="Open settings">
        <Text style={styles.btnTxt}>Fix</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.warningGlow, borderColor: COLORS.warning, borderWidth: 1, borderRadius: RADIUS.md, padding: SPACING.md, marginBottom: SPACING.md, gap: SPACING.sm },
  icon:   { fontSize: 20 },
  text:   { flex: 1 },
  title:  { color: COLORS.warning, fontSize: FONTS.sm, fontWeight: '700' },
  body:   { color: COLORS.textSecondary, fontSize: FONTS.xs, marginTop: 2, lineHeight: 16 },
  btn:    { backgroundColor: COLORS.warning, paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs, borderRadius: RADIUS.sm },
  btnTxt: { color: '#000', fontWeight: '700', fontSize: FONTS.sm },
});
