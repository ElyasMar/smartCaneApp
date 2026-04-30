import 'react-native-gesture-handler';
import React, { useEffect, useRef } from 'react';
import { Platform, View, Text, StyleSheet, Animated } from 'react-native';
import { StatusBar }          from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { GestureHandlerRootView }   from 'react-native-gesture-handler';
import { SafeAreaProvider }         from 'react-native-safe-area-context';
import * as Notifications from 'expo-notifications';

import HomeScreen       from './screens/HomeScreen';
import ConnectionScreen from './screens/ConnectionScreen';
import MapScreen        from './screens/MapScreen';
import SensorsScreen    from './screens/SensorsScreen';
import HistoryScreen    from './screens/HistoryScreen';
import SettingsScreen   from './screens/SettingsScreen';
import { useStickGuardian } from './hooks/useStickGuardian';
import { COLORS, FONTS }    from './constants/theme';
import { BLE_STATUS }       from './services/bluetoothService';

const Tab = createBottomTabNavigator();

const NAV_THEME = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: COLORS.bg, card: COLORS.bgCard,
    text: COLORS.textPrimary, border: COLORS.border, primary: COLORS.accent,
  },
};

function TabIcon({ label, focused, badge, isFallen }) {
  const icons = {
    Home:       focused ? '🏠' : '⌂',
    Connect:    '🔗',
    Map:        '🗺',
    Sensors:    '📡',
    History:    '📋',
    Settings:   '⚙️',
  };
  const scale = useRef(new Animated.Value(focused ? 1.1 : 0.9)).current;
  useEffect(() => {
    Animated.spring(scale, {
      toValue: focused ? 1.1 : 0.9,
      tension: 200, friction: 12, useNativeDriver: true,
    }).start();
  }, [focused]);

  return (
    <View style={ti.wrap}>
      <Animated.Text style={[ti.icon, { transform: [{ scale }] }]}>
        {icons[label]}
      </Animated.Text>
      {badge && (
        <View style={[ti.badge, {
          backgroundColor: label === 'Connect'
            ? COLORS.accent
            : isFallen ? COLORS.danger : COLORS.warning,
        }]} />
      )}
      {focused && (
        <View style={[ti.bar, {
          backgroundColor: isFallen ? COLORS.danger : COLORS.accent,
        }]} />
      )}
    </View>
  );
}

const ti = StyleSheet.create({
  wrap:  { alignItems: 'center', position: 'relative', paddingBottom: 2 },
  icon:  { fontSize: 20 },
  badge: { position: 'absolute', top: -1, right: -5, width: 8, height: 8, borderRadius: 4 },
  bar:   { position: 'absolute', bottom: -6, width: 20, height: 2.5, borderRadius: 2 },
});

export default function App() {
  const guardian = useStickGuardian();
  const { isFallen, sensors, bleStatus, isConnected } = guardian;

  const irAlert    = sensors?.ir?.left || sensors?.ir?.right;
  const lidarAlert = sensors?.lidar?.warning;
  const sensorAlert = irAlert || lidarAlert;

  useEffect(() => {
    const sub = Notifications.addNotificationResponseReceivedListener(() => {});
    return () => sub.remove();
  }, []);

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <StatusBar style="light" backgroundColor={COLORS.bg} />
        <NavigationContainer theme={NAV_THEME}>
          <Tab.Navigator
            screenOptions={({ route }) => ({
              headerShown: false,
              tabBarStyle: {
                backgroundColor: isFallen ? '#0D0505' : COLORS.bgCard,
                borderTopColor:  isFallen ? COLORS.danger + '33' : COLORS.border,
                borderTopWidth: 1,
                paddingTop: 6,
                height: Platform.OS === 'ios' ? 86 : 66,
                paddingBottom: Platform.OS === 'ios' ? 26 : 8,
              },
              tabBarActiveTintColor:   isFallen ? COLORS.danger : COLORS.accent,
              tabBarInactiveTintColor: COLORS.textMuted,
              tabBarLabelStyle: {
                fontSize: FONTS.xs - 1,
                fontWeight: '700',
                letterSpacing: 0.2,
                marginTop: 2,
              },
              tabBarIcon: ({ focused }) => (
                <TabIcon
                  label={route.name}
                  focused={focused}
                  isFallen={isFallen}
                  badge={
                    (route.name === 'Home'    && isFallen)                ||
                    (route.name === 'Sensors' && sensorAlert)             ||
                    (route.name === 'Connect' && !isConnected)
                  }
                />
              ),
            })}
          >
            <Tab.Screen name="Home">
              {() => <HomeScreen       guardian={guardian} />}
            </Tab.Screen>
            <Tab.Screen name="Connect">
              {() => <ConnectionScreen guardian={guardian} />}
            </Tab.Screen>
            <Tab.Screen name="Map">
              {() => <MapScreen        guardian={guardian} />}
            </Tab.Screen>
            <Tab.Screen name="Sensors">
              {() => <SensorsScreen    guardian={guardian} />}
            </Tab.Screen>
            <Tab.Screen name="History">
              {() => <HistoryScreen    guardian={guardian} />}
            </Tab.Screen>
            <Tab.Screen name="Settings">
              {() => <SettingsScreen   guardian={guardian} />}
            </Tab.Screen>
          </Tab.Navigator>
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
