import React, { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useSubScreenBack } from '@/hooks/useSubScreenBack';
import { useTheme } from '@/ui/ThemeProvider';
import AsyncStorage from '@react-native-async-storage/async-storage';

export default function LanguageScreen(): JSX.Element {
  const { tokens } = useTheme();
  const { onBackPress } = useSubScreenBack('/(tabs)/profile');
  const [lang, setLang] = useState<'pt' | 'en'>('pt');

  useEffect(() => {
    AsyncStorage.getItem('lang').then((v) => setLang(v === 'en' ? 'en' : 'pt'));
  }, []);

  async function choose(value: 'pt' | 'en') {
    setLang(value);
    await AsyncStorage.setItem('lang', value);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <ScreenTitle
        title="Idioma"
        subtitle="Selecione o idioma do app"
        align="left"
        onBackPress={onBackPress}
      />
      <View style={[styles.container]}>
        <View style={[styles.card, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }]}>
          <View style={styles.segmentRow}>
            <TouchableOpacity
              style={[styles.segmentButton, lang === 'pt' ? [styles.segmentActive, { borderColor: tokens.colors.primary, backgroundColor: tokens.colors.primary }] : { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg }]}
              onPress={() => choose('pt')}
            >
              <Text style={[styles.segmentText, lang === 'pt' ? { color: tokens.colors.bg } : { color: tokens.colors.textStrong }]}>Português</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.segmentButton, lang === 'en' ? [styles.segmentActive, { borderColor: tokens.colors.primary, backgroundColor: tokens.colors.primary }] : { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg }]}
              onPress={() => choose('en')}
            >
              <Text style={[styles.segmentText, lang === 'en' ? { color: tokens.colors.bg } : { color: tokens.colors.textStrong }]}>Inglês</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingVertical: 20 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16 },
  segmentRow: { flexDirection: 'row', gap: 8 },
  segmentButton: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8 },
  segmentActive: {},
  segmentText: { fontSize: 14, fontWeight: '700' },
});
