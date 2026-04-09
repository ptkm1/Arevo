import { useEffect } from 'react';
import { Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import {
  loadNotificationsModule,
  registerForExpoPushTokenAsync,
  syncExpoPushTokenToSupabase,
} from '@/services/push/pushNotifications';
import { appendNotificationToHistory } from '@/services/notifications/notificationHistory';

function openNotificationDeepLink(router: ReturnType<typeof useRouter>, data: Record<string, unknown>) {
  const url = typeof data.url === 'string' ? data.url : undefined;
  if (url?.startsWith('/')) {
    router.push(url as Parameters<typeof router.push>[0]);
  }
}

export function PushNotificationsRegistrar(): null {
  const { user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (Platform.OS === 'web' || !user) return;

    let cancelled = false;

    (async () => {
      const token = await registerForExpoPushTokenAsync();
      if (cancelled || !token) return;
      const { error } = await syncExpoPushTokenToSupabase(user.id, token);
      if (error && __DEV__) {
        console.warn('[push] Falha ao guardar token no Supabase:', error.message);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    if (Platform.OS === 'web') return;

    let cancelled = false;
    let subResponse: { remove: () => void } | undefined;
    let subReceived: { remove: () => void } | undefined;

    (async () => {
      const Notifications = await loadNotificationsModule();
      if (cancelled || !Notifications) return;

      const last = await Notifications.getLastNotificationResponseAsync();
      if (!cancelled && last) {
        void appendNotificationToHistory(last.notification);
        const data = last.notification.request.content.data as Record<string, unknown>;
        openNotificationDeepLink(router, data);
      }
      if (cancelled) return;

      subReceived = Notifications.addNotificationReceivedListener((notification) => {
        void appendNotificationToHistory(notification);
      });

      subResponse = Notifications.addNotificationResponseReceivedListener((response) => {
        // Histórico: não duplicar — `addNotificationReceivedListener` já regista a entrega;
        // ao tocar, o mesmo payload voltaria a ser gravado com outro `date` nativo.
        const data = response.notification.request.content.data as Record<string, unknown>;
        openNotificationDeepLink(router, data);
      });
    })();

    return () => {
      cancelled = true;
      subResponse?.remove();
      subReceived?.remove();
    };
  }, [router]);

  return null;
}
