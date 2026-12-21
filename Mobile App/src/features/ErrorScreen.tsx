import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';

/** Last resort if a screen crashes. Uses nothing from the rest of the app, because that may be what failed. */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  useEffect(() => SplashScreen.hide(), []);
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: 28, gap: 12, backgroundColor: '#f7f9fb' }}>
      <Text style={{ fontFamily: 'Outfit', fontWeight: '600', fontSize: 24, color: '#0f1c2e' }}>Something went wrong</Text>
      <Text style={{ fontFamily: 'Outfit', fontSize: 16, lineHeight: 24, color: '#46566b' }}>
        This screen could not be shown. Your scans are safe on your account.
      </Text>
      <Pressable
        accessibilityRole="button"
        onPress={() => void retry()}
        style={{ marginTop: 12, height: 54, borderRadius: 14, backgroundColor: '#02717f', alignItems: 'center', justifyContent: 'center' }}
      >
        <Text style={{ fontFamily: 'Outfit', fontWeight: '600', fontSize: 17, color: '#ffffff' }}>Try again</Text>
      </Pressable>
    </View>
  );
}
