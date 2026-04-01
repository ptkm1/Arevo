import { useEffect } from 'react';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { useRouter } from 'expo-router';
import { useAuth } from '@/hooks/useAuth';
import {
  registerForExpoPushTokenAsync,
  syncExpoPushTokenToSupabase,
} from '@/services/push/pushNotifications';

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

    let active = true;

    Notifications.getLastNotificationResponseAsync().then((response) => {
      if (!active || !response) return;
      const data = response.notification.request.content.data as Record<string, unknown>;
      openNotificationDeepLink(router, data);
    });

    const sub = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as Record<string, unknown>;
      openNotificationDeepLink(router, data);
    });

    return () => {
      active = false;
      sub.remove();
    };
  }, [router]);

  return null;
}
