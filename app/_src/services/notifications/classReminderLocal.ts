import { Platform } from 'react-native';
import { classDateTimeSaoPaulo, normalizeYmd } from '@/lib/aulasSchedule';
import { CLASS_REMINDER_MINUTES_BEFORE } from '@/config/classReminder';
import {
  loadSchedulingBundle,
  saveSchedulingBundle,
} from '@/services/notifications/schedulingBundleStorage';
import type { ClassReminderStoredEntry } from '@/services/notifications/schedulingTypes';
import {
  ensureDefaultAndroidChannel,
  ensureNotificationPermissionAsync,
  getNativeNotificationsModule,
} from '@/services/push/pushNotifications';

export type { ClassReminderStoredEntry } from '@/services/notifications/schedulingTypes';

export function buildClassReminderNotificationId(
  userId: string,
  aulaId: string,
  dataAulaYmd: string,
): string {
  const d = normalizeYmd(dataAulaYmd);
  return `arevo-class-${userId}-${aulaId}-${d}`;
}

function buildReminderBody(
  entry: Pick<
    ClassReminderStoredEntry,
    'titulo' | 'horario' | 'arenaNome' | 'arenaCidade' | 'minutesBefore'
  >,
): string {
  const city = entry.arenaCidade ? ` — ${entry.arenaCidade}` : '';
  return `Faltam ${entry.minutesBefore} min: ${entry.titulo} às ${entry.horario} na ${entry.arenaNome}${city}.`;
}

async function upsertEntry(entry: ClassReminderStoredEntry): Promise<void> {
  const bundle = await loadSchedulingBundle();
  const next = bundle.reminders.filter((e) => e.notificationId !== entry.notificationId);
  next.unshift(entry);
  bundle.reminders = next.slice(0, 80);
  await saveSchedulingBundle(bundle);
}

async function removeEntryByNotificationId(notificationId: string): Promise<void> {
  const bundle = await loadSchedulingBundle();
  bundle.reminders = bundle.reminders.filter((e) => e.notificationId !== notificationId);
  await saveSchedulingBundle(bundle);
}

export type ScheduleClassReminderInput = {
  userId: string;
  aulaId: string;
  dataAulaYmd: string;
  titulo: string;
  horario: string;
  arenaNome: string;
  arenaCidade?: string | null;
  minutesBefore?: number;
};

export type ScheduleClassReminderResult =
  | { ok: true }
  | { ok: false; reason: 'web' | 'no-module' | 'permission-denied' | 'too-late' | 'class-past' };

export async function scheduleClassReminderForEnrollment(
  input: ScheduleClassReminderInput,
): Promise<ScheduleClassReminderResult> {
  if (Platform.OS === 'web') return { ok: false, reason: 'web' };

  const Notifications = await getNativeNotificationsModule();
  if (!Notifications) return { ok: false, reason: 'no-module' };

  const minutesBefore = input.minutesBefore ?? CLASS_REMINDER_MINUTES_BEFORE;
  const dataYmd = normalizeYmd(input.dataAulaYmd);
  const classStart = classDateTimeSaoPaulo(dataYmd, input.horario);
  const now = Date.now();

  if (classStart.getTime() <= now) {
    return { ok: false, reason: 'class-past' };
  }

  const reminderAt = new Date(classStart.getTime() - minutesBefore * 60 * 1000);
  if (reminderAt.getTime() <= now) {
    return { ok: false, reason: 'too-late' };
  }

  const allowed = await ensureNotificationPermissionAsync(Notifications);
  if (!allowed) return { ok: false, reason: 'permission-denied' };

  await ensureDefaultAndroidChannel();

  const notificationId = buildClassReminderNotificationId(input.userId, input.aulaId, dataYmd);
  await Notifications.cancelScheduledNotificationAsync(notificationId).catch(() => {});

  const arenaCidade = input.arenaCidade ?? null;
  const entry: ClassReminderStoredEntry = {
    notificationId,
    userId: input.userId,
    aulaId: input.aulaId,
    dataAula: dataYmd,
    titulo: input.titulo,
    horario: input.horario,
    arenaNome: input.arenaNome,
    arenaCidade,
    classStartIso: classStart.toISOString(),
    reminderFireAtIso: reminderAt.toISOString(),
    minutesBefore,
  };

  const title = 'A tua aula começa em breve';
  const body = buildReminderBody(entry);

  await Notifications.scheduleNotificationAsync({
    identifier: notificationId,
    content: {
      title,
      body,
      data: { url: '/(tabs)/aulas', aulaId: input.aulaId, dataAula: dataYmd },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: reminderAt,
      ...(Platform.OS === 'android' ? { channelId: 'default' } : {}),
    },
  });

  await upsertEntry(entry);
  return { ok: true };
}

export async function cancelClassReminderForEnrollment(
  userId: string,
  aulaId: string,
  dataAulaYmd: string,
): Promise<void> {
  if (Platform.OS === 'web') return;
  const notificationId = buildClassReminderNotificationId(userId, aulaId, normalizeYmd(dataAulaYmd));
  const Notifications = await getNativeNotificationsModule();
  if (Notifications) {
    await Notifications.cancelScheduledNotificationAsync(notificationId).catch(() => {});
  }
  await removeEntryByNotificationId(notificationId);
}

export async function cancelAllClassRemindersForUser(userId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  const Notifications = await getNativeNotificationsModule();
  const bundle = await loadSchedulingBundle();
  const mine = bundle.reminders.filter((e) => e.userId === userId);
  for (const e of mine) {
    if (Notifications) {
      await Notifications.cancelScheduledNotificationAsync(e.notificationId).catch(() => {});
    }
  }
  bundle.reminders = bundle.reminders.filter((e) => e.userId !== userId);
  await saveSchedulingBundle(bundle);
}

export async function getClassRemindersForUser(userId: string): Promise<ClassReminderStoredEntry[]> {
  const bundle = await loadSchedulingBundle();
  return bundle.reminders.filter((e) => e.userId === userId);
}

export async function resyncClassRemindersFromStorageForUser(userId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  const Notifications = await getNativeNotificationsModule();
  if (!Notifications) return;

  const allowed = await ensureNotificationPermissionAsync(Notifications);
  if (!allowed) return;

  await ensureDefaultAndroidChannel();

  const now = Date.now();
  const bundle = await loadSchedulingBundle();
  const staleIds: string[] = [];

  for (const e of bundle.reminders.filter((x) => x.userId === userId)) {
    const start = Date.parse(e.classStartIso);
    const fire = Date.parse(e.reminderFireAtIso);
    if (Number.isNaN(start) || Number.isNaN(fire) || start <= now || fire <= now) {
      await Notifications.cancelScheduledNotificationAsync(e.notificationId).catch(() => {});
      staleIds.push(e.notificationId);
    }
  }

  if (staleIds.length > 0) {
    bundle.reminders = bundle.reminders.filter((x) => !staleIds.includes(x.notificationId));
    await saveSchedulingBundle(bundle);
  }

  const active = bundle.reminders.filter((x) => x.userId === userId);
  for (const e of active) {
    const fire = Date.parse(e.reminderFireAtIso);
    const title = 'A tua aula começa em breve';
    const body = buildReminderBody(e);

    await Notifications.cancelScheduledNotificationAsync(e.notificationId).catch(() => {});
    await Notifications.scheduleNotificationAsync({
      identifier: e.notificationId,
      content: {
        title,
        body,
        data: { url: '/(tabs)/aulas', aulaId: e.aulaId, dataAula: e.dataAula },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: new Date(fire),
        ...(Platform.OS === 'android' ? { channelId: 'default' } : {}),
      },
    });
  }
}
