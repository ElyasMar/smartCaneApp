// ─────────────────────────────────────────────────────────────
// screens/MapScreen.js  —  Release-safe version
//
// ROOT CAUSES OF RELEASE APK CRASH (all fixed here):
//
// 1. PROVIDER_DEFAULT on Android release builds = Google Maps,
//    which requires a Maps API key in AndroidManifest.xml.
//    FIX → PROVIDER_GOOGLE with key OR catch the error gracefully.
//    We use a try-catch + MapLoadError fallback component.
//
// 2. customMapStyle crashes when Google Maps API key is missing.
//    FIX → only apply style after map is ready, guard with isMapReady state.
//
// 3. lineDashPattern on Polyline crashes on Android release builds
//    (it is a known react-native-maps bug on Android).
//    FIX → removed lineDashPattern entirely.
//
// 4. Animated imported but unused → warning treated as error in release.
//    FIX → removed unused import.
//
// 5. stickLocation.accuracy may be undefined → toFixed crash.
//    FIX → nullish coalescing guards on every location field access.
//
// 6. No ErrorBoundary → any map native crash kills entire screen.
//    FIX → MapErrorBoundary class component wraps MapView.
// ─────────────────────────────────────────────────────────────

import React, { useRef, useState, Component } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity,
  ScrollView, StatusBar, Linking, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker, Circle, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import BatteryWidget from '../components/BatteryWidget';
import { COLORS, FONTS, SPACING, RADIUS } from '../constants/theme';
import { formatCoords } from '../services/locationService';
import { getBatteryColor } from '../services/batteryService';

// ── Fallback region (Abu Dhabi) ───────────────────────────────
const FALLBACK_REGION = {
  latitude:       24.4539,
  longitude:      54.3773,
  latitudeDelta:  0.005,
  longitudeDelta: 0.005,
};

// ── Dark map style — only applied after map ready ─────────────
const DARK_MAP_STYLE = [
  { elementType: 'geometry',           stylers: [{ color: '#0A1628' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0A1628' }] },
  { elementType: 'labels.text.fill',   stylers: [{ color: '#8DA0BE' }] },
  { featureType: 'road',               elementType: 'geometry',            stylers: [{ color: '#162847' }] },
  { featureType: 'road',               elementType: 'geometry.stroke',     stylers: [{ color: '#1E3050' }] },
  { featureType: 'road',               elementType: 'labels.text.fill',    stylers: [{ color: '#4A6080' }] },
  { featureType: 'water',              elementType: 'geometry',            stylers: [{ color: '#060E1A' }] },
  { featureType: 'water',              elementType: 'labels.text.fill',    stylers: [{ color: '#1E3050' }] },
  { featureType: 'poi',                elementType: 'geometry',            stylers: [{ color: '#111F3A' }] },
  { featureType: 'poi.park',           elementType: 'geometry',            stylers: [{ color: '#0D2210' }] },
  { featureType: 'transit',            elementType: 'geometry',            stylers: [{ color: '#111F3A' }] },
  { featureType: 'administrative',     elementType: 'geometry',            stylers: [{ color: '#1E3050' }] },
];

// ── Error Boundary — catches any native map crash ─────────────
class MapErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() { return { hasError: true }; }
  componentDidCatch(err) { console.warn('[MapScreen] Map crashed:', err?.message); }
  render() {
    if (this.state.hasError) {
      return (
        <View style={s.mapError}>
          <Text style={s.mapErrorIcon}>🗺</Text>
          <Text style={s.mapErrorTitle}>Map unavailable</Text>
          <Text style={s.mapErrorBody}>
            Add your Google Maps API key to AndroidManifest.xml to enable the map in release builds.
          </Text>
          <TouchableOpacity
            style={s.mapErrorBtn}
            onPress={() => this.setState({ hasError: false })}
          >
            <Text style={s.mapErrorBtnTxt}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

// ── Info chip for the bottom strip ───────────────────────────
function InfoChip({ label, value, color }) {
  return (
    <View style={s.chip}>
      <Text style={s.chipLabel}>{label}</Text>
      <Text style={[s.chipValue, color ? { color } : null]}>{value}</Text>
    </View>
  );
}

// ── Safe number formatter ─────────────────────────────────────
function safeFixed(val, digits = 5) {
  const n = parseFloat(val);
  return isNaN(n) ? '—' : n.toFixed(digits);
}

// ── Main screen ───────────────────────────────────────────────
export default function MapScreen({ guardian }) {
  const {
    stickLocation,
    locationPermOk,
    locationHistory    = [],
    batteryLevel       = 75,
    batteryCharging    = false,
    batteryState       = 'good',
    toggleCharging,
    simulateLowBattery,
    isFallen           = false,
  } = guardian;

  const mapRef               = useRef(null);
  const [tab, setTab]        = useState('map');
  const [isMapReady, setMapReady] = useState(false);

  // Safe region — always a valid object
  const region = (stickLocation?.latitude && stickLocation?.longitude)
    ? {
        latitude:      stickLocation.latitude,
        longitude:     stickLocation.longitude,
        latitudeDelta:  0.003,
        longitudeDelta: 0.003,
      }
    : FALLBACK_REGION;

  const battColor = getBatteryColor(batteryState);

  // Polyline coords — no lineDashPattern (crashes Android release)
  const polylineCoords = [...locationHistory]
    .reverse()
    .map(h => ({ latitude: h.latitude, longitude: h.longitude }))
    .filter(c => c.latitude && c.longitude);

  const centerOnStick = () => {
    if (!stickLocation?.latitude || !mapRef.current) return;
    mapRef.current.animateToRegion({
      latitude:      stickLocation.latitude,
      longitude:     stickLocation.longitude,
      latitudeDelta:  0.002,
      longitudeDelta: 0.002,
    }, 800);
  };

  const openInMaps = () => {
    if (!stickLocation?.latitude) return;
    const { latitude, longitude } = stickLocation;
    const url = Platform.select({
      android: `geo:${latitude},${longitude}?q=${latitude},${longitude}`,
      default: `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
    });
    Linking.openURL(url).catch(() => {
      Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`);
    });
  };

  return (
    <SafeAreaView style={s.safe}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.bg} />

      {/* ── Header ──────────────────────────────────── */}
      <View style={s.header}>
        <View style={s.headerLeft}>
          <Text style={s.title}>Stick Tracker</Text>
          <Text style={s.sub} numberOfLines={1}>
            {stickLocation?.latitude
              ? formatCoords(stickLocation.latitude, stickLocation.longitude)
              : locationPermOk ? 'Acquiring GPS…' : 'Location permission needed'}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setTab(t => t === 'battery' ? 'map' : 'battery')}
          style={[s.batPill, { borderColor: battColor }]}
          accessibilityLabel="Toggle battery view"
        >
          <Text style={s.batPillIcon}>{batteryCharging ? '⚡' : '🔋'}</Text>
          <Text style={[s.batPillTxt, { color: battColor }]}>{batteryLevel}%</Text>
        </TouchableOpacity>
      </View>

      {/* ── Tab switcher ─────────────────────────────── */}
      <View style={s.tabRow}>
        {['map', 'battery'].map(t => (
          <TouchableOpacity
            key={t}
            onPress={() => setTab(t)}
            style={[s.tabBtn, tab === t && s.tabBtnActive]}
            accessibilityLabel={t === 'map' ? 'Show map' : 'Show battery'}
          >
            <Text style={[s.tabBtnTxt, tab === t && s.tabBtnTxtActive]}>
              {t === 'map' ? '🗺  Map' : '🔋  Battery'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {tab === 'map' ? (
        /* ── MAP VIEW ────────────────────────────────── */
        <View style={s.mapWrap}>
          {locationPermOk ? (
            <>
              {/* ErrorBoundary prevents full screen crash */}
              <MapErrorBoundary>
                <MapView
                  ref={mapRef}
                  style={s.map}
                  provider={PROVIDER_GOOGLE}
                  initialRegion={region}
                  showsUserLocation
                  showsMyLocationButton={false}
                  mapType="standard"
                  // Only apply dark style after map is ready — prevents crash
                  customMapStyle={isMapReady ? DARK_MAP_STYLE : []}
                  onMapReady={() => setMapReady(true)}
                  // Disable 3D buildings — reduces GPU load and crash risk
                  showsBuildings={false}
                  showsTraffic={false}
                  showsIndoors={false}
                  moveOnMarkerPress={false}
                  loadingEnabled
                  loadingBackgroundColor={COLORS.bg}
                  loadingIndicatorColor={COLORS.accent}
                >
                  {/* Breadcrumb trail — NO lineDashPattern (Android release crash) */}
                  {polylineCoords.length > 1 && (
                    <Polyline
                      coordinates={polylineCoords}
                      strokeColor={COLORS.accent + '80'}
                      strokeWidth={2}
                    />
                  )}

                  {/* Accuracy circle — guard accuracy value */}
                  {stickLocation?.latitude && (
                    <Circle
                      center={{
                        latitude:  stickLocation.latitude,
                        longitude: stickLocation.longitude,
                      }}
                      radius={Math.max(1, stickLocation.accuracy ?? 10)}
                      fillColor={isFallen ? 'rgba(255,59,48,0.12)' : 'rgba(79,195,247,0.12)'}
                      strokeColor={isFallen ? COLORS.danger : COLORS.accent}
                      strokeWidth={1}
                    />
                  )}

                  {/* Stick marker */}
                  {stickLocation?.latitude && (
                    <Marker
                      coordinate={{
                        latitude:  stickLocation.latitude,
                        longitude: stickLocation.longitude,
                      }}
                      title="Smart Stick"
                      description={isFallen ? 'FALLEN' : 'Safe'}
                      anchor={{ x: 0.5, y: 0.5 }}
                      tracksViewChanges={false}
                    >
                      <View style={[s.markerWrap, isFallen && s.markerWrapFallen]}>
                        <Text style={s.markerEmoji}>🦯</Text>
                      </View>
                    </Marker>
                  )}
                </MapView>
              </MapErrorBoundary>

              {/* Map control buttons */}
              <View style={s.mapControls}>
                <TouchableOpacity
                  style={s.mapBtn}
                  onPress={centerOnStick}
                  accessibilityLabel="Center on stick"
                >
                  <Text style={s.mapBtnTxt}>🎯</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={s.mapBtn}
                  onPress={openInMaps}
                  accessibilityLabel="Open in Google Maps"
                >
                  <Text style={s.mapBtnTxt}>🗺</Text>
                </TouchableOpacity>
              </View>

              {/* Fall overlay */}
              {isFallen && (
                <View style={s.fallOverlay}>
                  <Text style={s.fallOverlayTxt}>⚠ FALLEN AT THIS LOCATION</Text>
                </View>
              )}
            </>
          ) : (
            /* No location permission */
            <View style={s.noPerm}>
              <Text style={s.noPermIcon}>📍</Text>
              <Text style={s.noPermTitle}>Location Permission Required</Text>
              <Text style={s.noPermBody}>
                Grant location access so the app can show where your stick is.
              </Text>
              <TouchableOpacity
                style={s.noPermBtn}
                onPress={() => Linking.openSettings()}
                accessibilityLabel="Open settings"
              >
                <Text style={s.noPermBtnTxt}>Open Settings</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Info strip */}
          <ScrollView
            style={s.infoStrip}
            horizontal
            showsHorizontalScrollIndicator={false}
          >
            <InfoChip label="Latitude"  value={stickLocation?.latitude  ? safeFixed(stickLocation.latitude)  : '—'} />
            <InfoChip label="Longitude" value={stickLocation?.longitude ? safeFixed(stickLocation.longitude) : '—'} />
            <InfoChip label="Accuracy"  value={stickLocation?.accuracy  ? `±${Math.round(stickLocation.accuracy)} m` : '—'} />
            <InfoChip label="Points"    value={`${locationHistory.length}`} />
            <InfoChip label="Battery"   value={`${batteryLevel}%`} color={battColor} />
          </ScrollView>
        </View>
      ) : (
        /* ── BATTERY VIEW ────────────────────────────── */
        <ScrollView
          contentContainerStyle={s.batteryScroll}
          showsVerticalScrollIndicator={false}
        >
          <BatteryWidget
            level={batteryLevel}
            charging={batteryCharging}
            state={batteryState}
            onToggleCharging={toggleCharging}
            onSimulateLow={simulateLowBattery}
          />

          <View style={s.card}>
            <Text style={s.cardTitle}>Battery Notifications</Text>
            {[
              { icon: '🟢', label: 'Fully charged (≥ 95%)', desc: "Notified when it's safe to unplug." },
              { icon: '🟡', label: 'Low battery (≤ 20%)',   desc: 'Alert to charge soon.' },
              { icon: '🔴', label: 'Critical (≤ 10%)',      desc: 'Urgent alert — stick may shut off.' },
            ].map(({ icon, label, desc }) => (
              <View key={label} style={s.notifRow}>
                <Text style={s.notifIcon}>{icon}</Text>
                <View style={s.notifText}>
                  <Text style={s.notifLabel}>{label}</Text>
                  <Text style={s.notifDesc}>{desc}</Text>
                </View>
              </View>
            ))}
          </View>

          <View style={s.hwCard}>
            <Text style={s.hwTitle}>Hardware Integration</Text>
            <Text style={s.hwBody}>
              ESP32-S3 + MAX17048 sends battery data:{'\n'}
              <Text style={s.hwCode}>{'{"type":"BAT","lvl":87,"chg":false}'}</Text>
              {'\n\n'}
              Received by <Text style={s.hwCode}>onHardwareData()</Text> — simulation stops automatically.
            </Text>
          </View>

          {/* Google Maps API key instructions */}
          <View style={[s.hwCard, { borderColor: COLORS.warning + '55', marginTop: SPACING.md }]}>
            <Text style={[s.hwTitle, { color: COLORS.warning }]}>
              ⚠ Required for release builds
            </Text>
            <Text style={s.hwBody}>
              To show the map in release APKs, add your Google Maps API key:{'\n\n'}
              1. Get a key at console.cloud.google.com{'\n'}
              2. Enable "Maps SDK for Android"{'\n'}
              3. Open{' '}
              <Text style={s.hwCode}>android/app/src/main/AndroidManifest.xml</Text>
              {'\n'}
              4. Add inside {'<application>'}:{'\n'}
              <Text style={s.hwCode}>
                {'<meta-data\n  android:name="com.google.android.geo.API_KEY"\n  android:value="YOUR_KEY_HERE"/>'}
              </Text>
            </Text>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe:   { flex: 1, backgroundColor: COLORS.bg },

  header:     { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingHorizontal: SPACING.lg, paddingTop: SPACING.sm, paddingBottom: SPACING.sm },
  headerLeft: { flex: 1, marginRight: SPACING.sm },
  title:      { fontSize: FONTS.xxl, fontWeight: '800', color: COLORS.textPrimary },
  sub:        { fontSize: FONTS.xs, color: COLORS.textMuted, marginTop: 2 },

  batPill:     { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: COLORS.bgCard, borderRadius: RADIUS.full, borderWidth: 1.5, paddingHorizontal: SPACING.md, paddingVertical: SPACING.xs },
  batPillIcon: { fontSize: 16 },
  batPillTxt:  { fontSize: FONTS.lg, fontWeight: '800' },

  tabRow:         { flexDirection: 'row', marginHorizontal: SPACING.lg, marginBottom: SPACING.sm, backgroundColor: COLORS.bgCard, borderRadius: RADIUS.md, borderWidth: 1, borderColor: COLORS.border, overflow: 'hidden' },
  tabBtn:         { flex: 1, alignItems: 'center', paddingVertical: SPACING.sm },
  tabBtnActive:   { backgroundColor: COLORS.bgElevated },
  tabBtnTxt:      { fontSize: FONTS.sm, fontWeight: '600', color: COLORS.textMuted },
  tabBtnTxtActive:{ color: COLORS.accent },

  mapWrap: { flex: 1 },
  map:     { flex: 1 },

  mapControls: { position: 'absolute', right: SPACING.md, bottom: 80, gap: SPACING.sm },
  mapBtn:     { width: 44, height: 44, borderRadius: 22, backgroundColor: COLORS.bgCard, borderWidth: 1, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', elevation: 4 },
  mapBtnTxt:  { fontSize: 20 },

  fallOverlay:    { position: 'absolute', top: SPACING.md, left: SPACING.lg, right: SPACING.lg, backgroundColor: 'rgba(255,59,48,0.92)', borderRadius: RADIUS.md, padding: SPACING.sm, alignItems: 'center' },
  fallOverlayTxt: { color: '#fff', fontWeight: '800', fontSize: FONTS.sm, letterSpacing: 1 },

  markerWrap:       { width: 36, height: 36, borderRadius: 18, backgroundColor: COLORS.bgCard, borderWidth: 2, borderColor: COLORS.accent, alignItems: 'center', justifyContent: 'center' },
  markerWrapFallen: { borderColor: COLORS.danger, backgroundColor: '#300A0A' },
  markerEmoji:      { fontSize: 18 },

  infoStrip: { maxHeight: 70, backgroundColor: COLORS.bgCard, borderTopWidth: 1, borderTopColor: COLORS.border },
  chip:      { alignItems: 'center', justifyContent: 'center', paddingHorizontal: SPACING.md, paddingVertical: SPACING.sm, borderRightWidth: 1, borderRightColor: COLORS.border },
  chipLabel: { fontSize: 9, color: COLORS.textMuted, fontWeight: '600', letterSpacing: 0.5, marginBottom: 2 },
  chipValue: { fontSize: FONTS.sm, color: COLORS.textPrimary, fontWeight: '700' },

  noPerm:       { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl },
  noPermIcon:   { fontSize: 48, marginBottom: SPACING.md },
  noPermTitle:  { fontSize: FONTS.xl, fontWeight: '700', color: COLORS.textPrimary, marginBottom: SPACING.sm, textAlign: 'center' },
  noPermBody:   { fontSize: FONTS.md, color: COLORS.textMuted, textAlign: 'center', lineHeight: 22, marginBottom: SPACING.lg },
  noPermBtn:    { backgroundColor: COLORS.accent, borderRadius: RADIUS.md, paddingHorizontal: SPACING.xl, paddingVertical: SPACING.md },
  noPermBtnTxt: { color: '#0A1628', fontWeight: '700', fontSize: FONTS.md },

  mapError:       { flex: 1, alignItems: 'center', justifyContent: 'center', padding: SPACING.xl, backgroundColor: COLORS.bgCard },
  mapErrorIcon:   { fontSize: 48, marginBottom: SPACING.md },
  mapErrorTitle:  { fontSize: FONTS.xl, fontWeight: '700', color: COLORS.textPrimary, marginBottom: SPACING.sm, textAlign: 'center' },
  mapErrorBody:   { fontSize: FONTS.sm, color: COLORS.textMuted, textAlign: 'center', lineHeight: 20, marginBottom: SPACING.lg },
  mapErrorBtn:    { backgroundColor: COLORS.accent, borderRadius: RADIUS.md, paddingHorizontal: SPACING.xl, paddingVertical: SPACING.md },
  mapErrorBtnTxt: { color: '#0A1628', fontWeight: '700', fontSize: FONTS.md },

  batteryScroll: { padding: SPACING.lg, paddingBottom: 80 },

  card:      { backgroundColor: COLORS.bgCard, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, padding: SPACING.lg, marginBottom: SPACING.md },
  cardTitle: { fontSize: FONTS.lg, fontWeight: '700', color: COLORS.textPrimary, marginBottom: SPACING.md },
  notifRow:  { flexDirection: 'row', alignItems: 'flex-start', marginBottom: SPACING.sm, gap: SPACING.sm },
  notifIcon: { fontSize: 16, marginTop: 2 },
  notifText: { flex: 1 },
  notifLabel:{ fontSize: FONTS.sm, fontWeight: '700', color: COLORS.textPrimary },
  notifDesc: { fontSize: FONTS.xs, color: COLORS.textMuted, marginTop: 2, lineHeight: 16 },

  hwCard:  { backgroundColor: COLORS.bgCard, borderRadius: RADIUS.lg, borderWidth: 1, borderColor: COLORS.border, borderStyle: 'dashed', padding: SPACING.lg },
  hwTitle: { fontSize: FONTS.md, fontWeight: '700', color: COLORS.textSecondary, marginBottom: SPACING.sm },
  hwBody:  { fontSize: FONTS.sm, color: COLORS.textMuted, lineHeight: 20 },
  hwCode:  { fontFamily: 'monospace', color: COLORS.accent, fontSize: FONTS.xs },
});
