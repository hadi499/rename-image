import { Stack } from 'expo-router';
import * as NavigationBar from 'expo-navigation-bar';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Platform } from 'react-native';

SplashScreen.preventAutoHideAsync();

export default function AppLayout() {
  useEffect(() => {
    SplashScreen.hideAsync();

    // Atur navigation bar Android agar tombolnya berwarna gelap
    // (terlihat di background putih homepage)
    if (Platform.OS === 'android') {
      NavigationBar.setStyle('dark');
    }
  }, []);

  return (
    <Stack screenOptions={{ headerShown: false }} />
  );
}
