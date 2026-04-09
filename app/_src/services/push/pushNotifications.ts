import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from '@/services/supabase/client';

type NotificationsModule = typeof import('expo-notifications');

let nativeNotificationsPromise: Promise<NotificationsModule | null> | null = null;
let handlerInstalled = false;

function installNotificationHandler(Notifications: NotificationsModule): void {
  if (handlerInstalled) return;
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

/**
 * Carrega `expo-notifications` só onde o runtime suporta o módulo nativo.
 * No Expo Go + Android (SDK 53+) **não** importamos o pacote — o import dispara erro no LogBox.
 */
export async function getNativeNotificationsModule(): Promise<NotificationsModule | null> {
  if (!isExpoRemotePushRuntimeSupported()) return null;
  if (!nativeNotificationsPromise) {
    nativeNotificationsPromise = (async () => {
      try {
        const Notifications = await import('expo-notifications');
        installNotificationHandler(Notifications);
        return Notifications;
      } catch {
        return null;
      }
    })();
  }
  return nativeNotificationsPromise;
}

/**
 * false na web e no Expo Go Android (SDK 53+): aí o `expo-notifications` não deve ser importado
 * (push remoto, permissões nativas e lembretes locais precisam de development build / loja).
 */
export function isExpoRemotePushRuntimeSupported(): boolean {
  if (Platform.OS === 'web') return false;
  if (Constants.appOwnership === 'expo' && Platform.OS === 'android') return false;
  return true;
}

async function loadNotificationsModuleForRemotePush(): Promise<NotificationsModule | null> {
  if (!isExpoRemotePushRuntimeSupported()) return null;
  return getNativeNotificationsModule();
}

export type PushPermissionStatus = 'granted' | 'denied' | 'undetermined';

export async function ensureDefaultAndroidChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const Notifications = await getNativeNotificationsModule();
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
  const Notifications = await getNativeNotificationsModule();
  if (!Notifications) return 'undetermined';
  const perm = await Notifications.getPermissionsAsync();
  if (perm.granted || perm.status === 'granted') return 'granted';
  if (perm.status === 'denied') return 'denied';
  return 'undetermined';
}

/**
 * Verifica se já há permissão; se não, chama o diálogo nativo (Android POST_NOTIFICATIONS / iOS).
 * Se o utilizador tiver marcado "não voltar a perguntar", `canAskAgain === false` e não há popup.
 */
export async function ensureNotificationPermissionAsync(
  preloaded?: NonNullable<Awaited<ReturnType<typeof getNativeNotificationsModule>>>,
): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const Notifications = preloaded ?? (await getNativeNotificationsModule());
  if (!Notifications) return false;

  const current = await Notifications.getPermissionsAsync();
  if (current.granted || current.status === 'granted') return true;
  if (
    Platform.OS === 'ios' &&
    current.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  ) {
    return true;
  }

  if (current.canAskAgain === false) return false;

  const next = await Notifications.requestPermissionsAsync({
    ios: {
      allowAlert: true,
      allowBadge: true,
      allowSound: true,
    },
  });

  if (next.granted || next.status === 'granted') return true;
  if (
    Platform.OS === 'ios' &&
    next.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL
  ) {
    return true;
  }
  return false;
}

export async function requestPushPermissionsAsync(): Promise<boolean> {
  return ensureNotificationPermissionAsync();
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

  const Notifications = await loadNotificationsModuleForRemotePush();
  if (!Notifications) return null;

  await ensureDefaultAndroidChannel();

  const allowed = await ensureNotificationPermissionAsync(Notifications);
  if (!allowed) return null;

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

/** Listeners de resposta / cold start (só onde push remoto é suportado). */
export async function loadNotificationsModule(): Promise<NotificationsModule | null> {
  return loadNotificationsModuleForRemotePush();
}
