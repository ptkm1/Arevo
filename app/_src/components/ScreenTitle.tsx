import React, { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Pressable, StyleSheet, Text, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft } from 'lucide-react-native';
import { useTheme } from '@/ui/ThemeProvider';

type Align = 'left' | 'center';

export interface ScreenTitleProps {
  title: string;
  subtitle?: string;
  align?: Align;
  addTopInset?: boolean;
  transparent?: boolean;
  /** Botão voltar (telas empilhadas / detalhes) */
  onBackPress?: () => void;
  /** Conteúdo à direita da linha (ex.: badge) — usado com `onBackPress` */
  rightElement?: ReactNode;
}

export function ScreenTitle({
  title,
  subtitle,
  align = 'center',
  addTopInset = false,
  transparent = false,
  onBackPress,
  rightElement,
}: ScreenTitleProps): JSX.Element {
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(6)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 240, useNativeDriver: true }),
      Animated.timing(translateY, { toValue: 0, duration: 240, useNativeDriver: true }),
    ]).start();
  }, [opacity, translateY]);

  const paddingTop = addTopInset ? insets.top + 10 : 14;
  const horizontal = tokens.spacing.xl;

  const showAccent = !subtitle && !transparent;

  const titleStyle = [styles.title, { color: tokens.colors.textStrong, textAlign: align }];

  const subtitleStyle = [styles.subtitle, { color: tokens.colors.textMuted, textAlign: align }];

  const accentAlign: ViewStyle['alignSelf'] =
    align === 'center' && !onBackPress ? 'center' : 'flex-start';

  const shellStyle = [
    styles.shell,
    transparent
      ? {
          paddingTop,
          backgroundColor: 'transparent',
          borderBottomWidth: 0,
        }
      : {
          paddingTop,
          backgroundColor: tokens.colors.bg,
          borderBottomColor: tokens.colors.stroke,
        },
    { opacity, transform: [{ translateY }] },
  ];

  if (onBackPress) {
    return (
      <Animated.View style={shellStyle}>
        <View style={[styles.row, { paddingHorizontal: horizontal, paddingBottom: 16 }]}>
          <Pressable
            onPress={onBackPress}
            style={({ pressed }) => [
              styles.backBtn,
              { backgroundColor: tokens.colors.bgMuted, opacity: pressed ? 0.85 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            hitSlop={12}
          >
            <ChevronLeft color={tokens.colors.primary} size={26} strokeWidth={2.2} />
          </Pressable>

          <View
            style={[
              styles.titleColumn,
              align === 'center' ? styles.titleColumnCenter : styles.titleColumnStart,
            ]}
          >
            <Text style={titleStyle} numberOfLines={2}>
              {title}
            </Text>
            {showAccent ? <View style={[styles.accentBar, { backgroundColor: tokens.colors.accent, alignSelf: accentAlign }]} /> : null}
            {subtitle ? <Text style={subtitleStyle}>{subtitle}</Text> : null}
          </View>

          {rightElement ? (
            <View style={styles.rightSlot}>{rightElement}</View>
          ) : (
            <View style={styles.rowSpacer} />
          )}
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View style={shellStyle}>
      <View
        style={[
          styles.stack,
          { paddingHorizontal: horizontal, paddingBottom: 18 },
          align === 'center' && styles.stackCenter,
        ]}
      >
        <Text style={titleStyle}>{title}</Text>
        {showAccent ? (
          <View style={[styles.accentBar, { backgroundColor: tokens.colors.accent, alignSelf: accentAlign }]} />
        ) : null}
        {subtitle ? <Text style={subtitleStyle}>{subtitle}</Text> : null}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  shell: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  stack: {
    gap: 8,
  },
  stackCenter: {
    alignItems: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowSpacer: {
    width: 44,
    height: 44,
  },
  rightSlot: {
    minWidth: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  titleColumn: {
    flex: 1,
    minHeight: 44,
    justifyContent: 'center',
    gap: 6,
  },
  titleColumnCenter: {
    alignItems: 'center',
  },
  titleColumnStart: {
    alignItems: 'flex-start',
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.35,
    lineHeight: 28,
  },
  subtitle: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
    marginTop: 2,
  },
  accentBar: {
    width: 36,
    height: 3,
    borderRadius: 2,
    marginTop: 4,
  },
});
