import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from '@/services/supabase/client';

type NotificationsModule = typeof import('expo-notifications');

let notificationsLoadPromise: Promise<NotificationsModule | null> | null = null;
let handlerInstalled = false;

/**
 * No Expo Go + Android (SDK 53+), push remoto foi removido; importar `expo-notifications`
 * executa efeitos que geram erro. Em development build / standalone, funciona.
 */
export function isExpoRemotePushRuntimeSupported(): boolean {
  if (Platform.OS === 'web') return false;
  if (Constants.appOwnership === 'expo' && Platform.OS === 'android') return false;
  return true;
}

async function loadNotificationsModule(): Promise<NotificationsModule | null> {
  if (!isExpoRemotePushRuntimeSupported()) return null;
  if (!notificationsLoadPromise) {
    notificationsLoadPromise = (async () => {
      try {
        const Notifications = await import('expo-notifications');
        if (!handlerInstalled) {
          handlerInstalled = true;
          Notifications.setNotificationHandler({
            handleNotification: async () => ({
              shouldPlaySound: true,
              shouldSetBadge: true,
              shouldShowBanner: true,
              shouldShowList: true,
            }),
          });
        }
        return Notifications;
      } catch {
        return null;
      }
    })();
  }
  return notificationsLoadPromise;
}

export type PushPermissionStatus = 'granted' | 'denied' | 'undetermined';

export async function ensureDefaultAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const Notifications = await loadNotificationsModule();
  if (!Notifications) return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Padrão',
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: '#FF6B00',
  });
}

export async function getPushPermissionStatus(): Promise<PushPermissionStatus> {
  if (Platform.OS === 'web') return 'undetermined';
  const Notifications = await loadNotificationsModule();
  if (!Notifications) return 'undetermined';
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'granted') return 'granted';
  if (status === 'denied') return 'denied';
  return 'undetermined';
}

export async function requestPushPermissionsAsync(): Promise<boolean> {
  const Notifications = await loadNotificationsModule();
  if (!Notifications) return false;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

function resolveEasProjectId(): string | undefined {
  return (
    (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ??
    Constants.easConfig?.projectId
  );
}

/** Obtém o token Expo Push (development build / loja; não no Expo Go Android). */
export async function registerForExpoPushTokenAsync(): Promise<string | null> {
  if (Platform.OS === 'web') return null;
  if (!Device.isDevice) return null;

  const Notifications = await loadNotificationsModule();
  if (!Notifications) return null;

  await ensureDefaultAndroidChannel();

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;
  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') return null;

  const projectId = resolveEasProjectId();
  if (!projectId) {
    if (__DEV__) {
      console.warn('[push] Defina extra.eas.projectId no app.json para obter token de push.');
    }
    return null;
  }

  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return data;
}

export async function syncExpoPushTokenToSupabase(
  userId: string,
  expoPushToken: string,
): Promise<{ error: Error | null }> {
  const platform =
    Platform.OS === 'ios' ? 'ios' : Platform.OS === 'android' ? 'android' : 'web';
  const now = new Date().toISOString();

  const { error } = await supabase.from('user_push_tokens').upsert(
    {
      user_id: userId,
      expo_push_token: expoPushToken,
      platform,
      updated_at: now,
    },
    { onConflict: 'user_id,expo_push_token' },
  );

  return { error: error ? new Error(error.message) : null };
}

/** Para efeitos que precisam do módulo (listeners, cold start). */
export { loadNotificationsModule };
