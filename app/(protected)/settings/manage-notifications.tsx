import React, { useCallback, useEffect, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Alert, Linking, Platform, Pressable, StyleSheet, Text, View, Switch } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useSubScreenBack } from '@/hooks/useSubScreenBack';
import { useAuth } from '@/hooks/useAuth';
import { scheduleTestLocalNotificationInSeconds } from '@/services/notifications/playReminderLocal';
import { resyncClassRemindersFromStorageForUser } from '@/services/notifications/classReminderLocal';
import { syncTrainingEngagementNotifications } from '@/services/notifications/trainingEngagementNotifications';
import {
  getPushPermissionStatus,
  isExpoRemotePushRuntimeSupported,
  registerForExpoPushTokenAsync,
  requestPushPermissionsAsync,
  syncExpoPushTokenToSupabase,
  type PushPermissionStatus,
} from '@/services/push/pushNotifications';
import { useTheme } from '@/ui/ThemeProvider';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Bell, Settings } from 'lucide-react-native';

export default function ManageNotificationsScreen(): JSX.Element {
  const { tokens } = useTheme();
  const { onBackPress } = useSubScreenBack('/(tabs)/profile');
  const { user } = useAuth();
  const [notifNews, setNotifNews] = useState(true);
  const [notifInfo, setNotifInfo] = useState(true);
  const [pushPermission, setPushPermission] = useState<PushPermissionStatus>('undetermined');

  const refreshPushPermission = useCallback(async () => {
    setPushPermission(await getPushPermissionStatus());
  }, []);

  useEffect(() => {
    AsyncStorage.getItem('notif_news').then((v) => setNotifNews(v !== 'false'));
    AsyncStorage.getItem('notif_info').then((v) => setNotifInfo(v !== 'false'));
  }, []);

  useEffect(() => {
    if (Platform.OS === 'web') return;
    refreshPushPermission();
  }, [refreshPushPermission]);

  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === 'web' || !user) return;
      void refreshPushPermission().then(async () => {
        await resyncClassRemindersFromStorageForUser(user.id);
        await syncTrainingEngagementNotifications(user.id);
      });
    }, [user?.id, refreshPushPermission]),
  );

  const onTestLocalIn10s = async () => {
    if (Platform.OS === 'web') return;
    const r = await scheduleTestLocalNotificationInSeconds(10);
    if (r.ok) {
      Alert.alert(
        'Teste agendado',
        'Em ~10 segundos deve aparecer uma notificação. Com a app em primeiro plano também deve surgir o banner (iOS/Android recentes).',
      );
    } else if (r.reason === 'no-module') {
      Alert.alert(
        'Indisponível',
        'Notificações nativas não estão disponíveis neste ambiente (ex.: Expo Go Android). Usa npx expo run:android ou um build de desenvolvimento.',
      );
    } else {
      Alert.alert('Permissão necessária', 'Concede notificações à app nas definições do sistema.');
    }
  };

  const onRequestSystemPush = async () => {
    if (Platform.OS === 'web') return;
    await requestPushPermissionsAsync();
    await refreshPushPermission();
    if (!user) return;
    const token = await registerForExpoPushTokenAsync();
    if (token) {
      await syncExpoPushTokenToSupabase(user.id, token);
    }
    await resyncClassRemindersFromStorageForUser(user.id);
    await syncTrainingEngagementNotifications(user.id);
  };

  const pushStatusLabel =
    pushPermission === 'granted'
      ? 'Ativas neste dispositivo'
      : pushPermission === 'denied'
        ? 'Bloqueadas nas definições do sistema'
        : 'Ainda não configuradas';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <ScreenTitle
        title="Gerenciar Notificações"
        subtitle="Escolha quais avisos deseja receber"
        align="left"
        onBackPress={onBackPress}
      />
      <View style={[styles.container]}>
        {Platform.OS !== 'web' ? (
          <View
            style={[
              styles.card,
              { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke },
            ]}
          >
            <View style={styles.headerRow}>
              <Bell color={tokens.colors.primary} size={18} />
              <Text style={[styles.headerLabel, { color: tokens.colors.textStrong }]}>Push no telemóvel</Text>
            </View>
            {!isExpoRemotePushRuntimeSupported() ? (
              <Text style={[styles.hint, { color: tokens.colors.textMuted }]}>
                No Expo Go para Android, o módulo de notificações não está disponível (SDK 53+): push
                remoto, permissões e lembretes locais. Usa um development build com{' '}
                <Text style={{ fontWeight: '700' }}>npx expo run:android</Text> ou EAS Build.
              </Text>
            ) : (
              <Text style={[styles.hint, { color: tokens.colors.textMuted }]}>{pushStatusLabel}</Text>
            )}
            {isExpoRemotePushRuntimeSupported() && pushPermission !== 'granted' ? (
              <Pressable
                onPress={onRequestSystemPush}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  { backgroundColor: tokens.colors.primary, opacity: pressed ? 0.88 : 1 },
                ]}
              >
                <Text style={[styles.primaryBtnText, { color: tokens.colors.bg }]}>Pedir permissão</Text>
              </Pressable>
            ) : null}
            {isExpoRemotePushRuntimeSupported() && pushPermission === 'denied' ? (
              <Pressable
                onPress={() => Linking.openSettings()}
                style={({ pressed }) => [
                  styles.secondaryBtn,
                  { borderColor: tokens.colors.stroke, opacity: pressed ? 0.88 : 1 },
                ]}
              >
                <Text style={[styles.secondaryBtnText, { color: tokens.colors.textStrong }]}>
                  Abrir definições do sistema
                </Text>
              </Pressable>
            ) : null}
            {__DEV__ && isExpoRemotePushRuntimeSupported() ? (
              <Pressable
                onPress={onTestLocalIn10s}
                style={({ pressed }) => [
                  styles.devTestBtn,
                  { borderColor: tokens.colors.primary, opacity: pressed ? 0.88 : 1 },
                ]}
              >
                <Text style={[styles.devTestBtnText, { color: tokens.colors.primary }]}>
                  [Dev] Testar notificação local em 10s
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <View
            style={[
              styles.card,
              { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke },
            ]}
          >
            <Text style={[styles.hint, { color: tokens.colors.textMuted }]}>
              Notificações push nativas não estão disponíveis na versão web.
            </Text>
          </View>
        )}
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
  container: { paddingHorizontal: 20, paddingVertical: 20, gap: 16 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 12 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  headerLabel: { fontSize: 16, fontWeight: '700' },
  hint: { fontSize: 13, lineHeight: 18 },
  primaryBtn: { paddingVertical: 12, paddingHorizontal: 16, borderRadius: 10, alignItems: 'center' },
  primaryBtnText: { fontSize: 15, fontWeight: '700' },
  secondaryBtn: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
  },
  secondaryBtnText: { fontSize: 15, fontWeight: '600' },
  devTestBtn: {
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  devTestBtnText: { fontSize: 13, fontWeight: '700' },
  switchLabel: { fontSize: 14, fontWeight: '600' },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
});
