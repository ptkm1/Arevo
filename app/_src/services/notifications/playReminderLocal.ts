import {
  ensureNotificationPermissionAsync,
  getNativeNotificationsModule,
} from "@/services/push/pushNotifications";
import { Platform } from "react-native";

const DEV_TEST_NOTIFICATION_ID = "arevo-dev-test-local";

async function ensureAndroidDefaultChannel(
  Notifications: NonNullable<
    Awaited<ReturnType<typeof getNativeNotificationsModule>>
  >,
): Promise<void> {
  if (Platform.OS !== "android") return;
  await Notifications.setNotificationChannelAsync("default", {
    name: "Padrão",
    importance: Notifications.AndroidImportance.DEFAULT,
    vibrationPattern: [0, 250, 250, 250],
    lightColor: "#FF6B00",
  });
}

/**
 * Dispara uma notificação local única daqui a N segundos (só para testar pipeline).
 * Pede permissão se ainda não existir.
 */
export async function scheduleTestLocalNotificationInSeconds(
  delaySeconds: number,
): Promise<{ ok: boolean; reason?: string }> {
  if (Platform.OS === "web") return { ok: false, reason: "web" };
  const Notifications = await getNativeNotificationsModule();
  if (!Notifications) return { ok: false, reason: "no-module" };

  const allowed = await ensureNotificationPermissionAsync(Notifications);
  if (!allowed) return { ok: false, reason: "permission-denied" };

  await ensureAndroidDefaultChannel(Notifications);
  await Notifications.cancelScheduledNotificationAsync(
    DEV_TEST_NOTIFICATION_ID,
  ).catch(() => {});

  const fireDate = new Date(Date.now() + Math.max(1, delaySeconds) * 1000);
  await Notifications.scheduleNotificationAsync({
    identifier: DEV_TEST_NOTIFICATION_ID,
    content: {
      title: "Teste Arevo",
      body: `Notificação de teste — disparada após ${delaySeconds}s.`,
      data: { url: "/(protected)/arenas" },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: fireDate,
      ...(Platform.OS === "android" ? { channelId: "default" } : {}),
    },
  });

  return { ok: true };
}
