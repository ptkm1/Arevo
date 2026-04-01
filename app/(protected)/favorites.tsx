import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/ui/ThemeProvider';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useSubScreenBack } from '@/hooks/useSubScreenBack';

export default function FavoritesScreen(): JSX.Element {
  const { tokens } = useTheme();
  const { onBackPress } = useSubScreenBack('/(tabs)/profile');
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <ScreenTitle title="Meus Locais Favoritos" onBackPress={onBackPress} align="left" />
      <ScrollView contentContainerStyle={styles.container}>
        <View style={[styles.card, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }]}><Text style={[styles.text, { color: tokens.colors.text }]}>Em breve: sua lista de locais favoritos.</Text></View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 20 },
  card: { borderRadius: 12, padding: 16, borderWidth: 1 },
  text: {},
});
