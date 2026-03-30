import React, { useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StyleSheet, Text, View, Switch } from 'react-native';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useTheme } from '@/ui/ThemeProvider';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Settings } from 'lucide-react-native';

export default function ManageNotificationsScreen(): JSX.Element {
  const { tokens } = useTheme();
  const [notifNews, setNotifNews] = useState(true);
  const [notifInfo, setNotifInfo] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem('notif_news').then((v) => setNotifNews(v !== 'false'));
    AsyncStorage.getItem('notif_info').then((v) => setNotifInfo(v !== 'false'));
  }, []);

  

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <ScreenTitle title="Gerenciar Notificações" subtitle="Escolha quais avisos deseja receber" align="center" />
      <View style={[styles.container]}>
        <View style={[styles.card, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }] }>
          <View style={styles.headerRow}>
            <Settings color={tokens.colors.primary} size={18} />
            <Text style={[styles.headerLabel, { color: tokens.colors.textStrong }]}>Preferências</Text>
          </View>
          <View style={styles.rowBetween}>
            <Text style={[styles.switchLabel, { color: tokens.colors.textStrong }]}>Novidades</Text>
            <Switch
              value={notifNews}
              onValueChange={async (v) => { setNotifNews(v); await AsyncStorage.setItem('notif_news', v ? 'true' : 'false'); }}
              trackColor={{ false: tokens.colors.stroke, true: tokens.colors.primary }}
              thumbColor={tokens.colors.bg}
            />
          </View>
          <View style={styles.rowBetween}>
            <Text style={[styles.switchLabel, { color: tokens.colors.textStrong }]}>Informativos</Text>
            <Switch
              value={notifInfo}
              onValueChange={async (v) => { setNotifInfo(v); await AsyncStorage.setItem('notif_info', v ? 'true' : 'false'); }}
              trackColor={{ false: tokens.colors.stroke, true: tokens.colors.primary }}
              thumbColor={tokens.colors.bg}
            />
          </View>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingVertical: 20 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerLabel: { fontSize: 16, fontWeight: '700' },
  switchLabel: { fontSize: 14, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
