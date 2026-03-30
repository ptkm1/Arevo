import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@/ui/ThemeProvider';

type Align = 'left' | 'center';

interface ScreenTitleProps {
  title: string;
  subtitle?: string;
  align?: Align;
  addTopInset?: boolean;
  transparent?: boolean;
}

export function ScreenTitle({ title, subtitle, align = 'center', addTopInset = false, transparent = false }: ScreenTitleProps): JSX.Element {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(8)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [opacity, translateY]);

  const paddingTop = addTopInset ? insets.top + 12 : 12;

  return (
    <Animated.View
      style={[
        styles.wrapper,
        transparent
          ? { paddingTop, backgroundColor: 'transparent', borderBottomWidth: 0 }
          : { paddingTop, backgroundColor: tokens.colors.bg, borderBottomColor: tokens.colors.stroke },
        { opacity, transform: [{ translateY }] },
      ]}
    >
      <View style={[styles.inner, { paddingHorizontal: 20 }] }>
        <Text style={[styles.title, { color: tokens.colors.primary, textAlign: align }] }>{title}</Text>
        {subtitle ? (
          <Text style={[styles.subtitle, { color: tokens.colors.textMuted, textAlign: align }]}>{subtitle}</Text>
        ) : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  inner: {
    gap: 6,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  subtitle: {
    fontSize: 16,
  },
});
