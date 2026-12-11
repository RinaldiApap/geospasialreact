import { DarkTheme, DefaultTheme, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform } from 'react-native';

import { AnimatedSplashOverlay } from '@/components/animated-icon';
import AppTabs from '@/components/app-tabs';
import { GeoProvider, useGeo } from '@/context/GeoContext';

if (Platform.OS !== 'web') {
  SplashScreen.preventAutoHideAsync();
}

const TaliabuDarkTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#070D17',
    card: '#0B1320',
    text: '#F8FAFC',
    border: '#1E293B',
    primary: '#14B8A6',
  },
};

const TaliabuLightTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: '#F1F5F9',
    card: '#FFFFFF',
    text: '#0F172A',
    border: '#E2E8F0',
    primary: '#0D9488',
  },
};

function ThemedApp() {
  const { themeMode, palette } = useGeo();

  useEffect(() => {
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      document.documentElement.style.colorScheme = themeMode;
      document.documentElement.style.backgroundColor = palette.bgPage;
      document.body.style.backgroundColor = palette.bgPage;
    }
  }, [themeMode, palette.bgPage]);

  return (
    <ThemeProvider value={themeMode === 'dark' ? TaliabuDarkTheme : TaliabuLightTheme}>
      {Platform.OS !== 'web' && <AnimatedSplashOverlay />}
      <AppTabs />
    </ThemeProvider>
  );
}

export default function TabLayout() {
  useEffect(() => {
    if (Platform.OS === 'web') {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, []);

  return (
    <GeoProvider>
      <ThemedApp />
    </GeoProvider>
  );
}
