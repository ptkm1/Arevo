import React from 'react';
import { View, ActivityIndicator, StyleSheet, Image } from 'react-native';
import { useTheme } from '@/ui/ThemeProvider';

export function Loading() {
  const { tokens } = useTheme();
  return (
    <View style={[styles.container, { backgroundColor: tokens.colors.bg }]}>
      <Image source={require('../../../assets/splash-icon.png')} style={{ width: 100, height: 100, marginBottom: 16 }} />
      <ActivityIndicator size="large" color={tokens.colors.primary} />
    </View>
  );
}

export default Loading;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
