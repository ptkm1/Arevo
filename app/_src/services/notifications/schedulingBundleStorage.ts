import AsyncStorage from '@react-native-async-storage/async-storage';
import { normalizeYmd } from '@/lib/aulasSchedule';
import type {
  ClassReminderStoredEntry,
  SchedulingBundle,
  TrainingSessionEntry,
} from '@/services/notifications/schedulingTypes';

const BUNDLE_KEY = 'arevo_scheduling_bundle_v1';
const LEGACY_REMINDERS_KEY = 'arevo_class_reminders_v1';

function isClassReminderStoredEntry(x: unknown): x is ClassReminderStoredEntry {
  return (
    typeof x === 'object' &&
    x !== null &&
    typeof (x as ClassReminderStoredEntry).notificationId === 'string' &&
    typeof (x as ClassReminderStoredEntry).userId === 'string'
  );
}

export async function loadSchedulingBundle(): Promise<SchedulingBundle> {
  try {
    const raw = await AsyncStorage.getItem(BUNDLE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as unknown;
      if (
        p &&
        typeof p === 'object' &&
        Array.isArray((p as SchedulingBundle).reminders) &&
        Array.isArray((p as SchedulingBundle).trainingSessions)
      ) {
        return {
          reminders: (p as SchedulingBundle).reminders.filter(isClassReminderStoredEntry),
          trainingSessions: ((p as SchedulingBundle).trainingSessions as unknown[]).filter(
            (s): s is TrainingSessionEntry =>
              typeof s === 'object' &&
              s !== null &&
              typeof (s as TrainingSessionEntry).userId === 'string' &&
              typeof (s as TrainingSessionEntry).aulaId === 'string' &&
              typeof (s as TrainingSessionEntry).dataAulaYmd === 'string',
          ),
        };
      }
    }

    const legacy = await AsyncStorage.getItem(LEGACY_REMINDERS_KEY);
    let reminders: ClassReminderStoredEntry[] = [];
    if (legacy) {
      const parsed = JSON.parse(legacy) as unknown;
      if (Array.isArray(parsed)) {
        reminders = parsed.filter(isClassReminderStoredEntry);
      }
      await AsyncStorage.removeItem(LEGACY_REMINDERS_KEY);
    }

    const bundle: SchedulingBundle = { reminders, trainingSessions: [] };
    await AsyncStorage.setItem(BUNDLE_KEY, JSON.stringify(bundle));
    return bundle;
  } catch {
    return { reminders: [], trainingSessions: [] };
  }
}

export async function saveSchedulingBundle(bundle: SchedulingBundle): Promise<void> {
  await AsyncStorage.setItem(BUNDLE_KEY, JSON.stringify(bundle));
}

export async function appendTrainingSessionIfNew(
  userId: string,
  aulaId: string,
  dataAulaYmd: string,
): Promise<boolean> {
  const ymd = normalizeYmd(dataAulaYmd);
  const bundle = await loadSchedulingBundle();
  const exists = bundle.trainingSessions.some(
    (s) => s.userId === userId && s.aulaId === aulaId && s.dataAulaYmd === ymd,
  );
  if (exists) return false;
  bundle.trainingSessions.unshift({
    userId,
    aulaId,
    dataAulaYmd: ymd,
    loggedAt: new Date().toISOString(),
  });
  bundle.trainingSessions = bundle.trainingSessions.slice(0, 500);
  await saveSchedulingBundle(bundle);
  return true;
}

export async function getTrainingSessionsForUser(userId: string): Promise<TrainingSessionEntry[]> {
  const bundle = await loadSchedulingBundle();
  return bundle.trainingSessions.filter((s) => s.userId === userId);
}

export async function removeTrainingSessionsForUser(userId: string): Promise<void> {
  const bundle = await loadSchedulingBundle();
  bundle.trainingSessions = bundle.trainingSessions.filter((s) => s.userId !== userId);
  await saveSchedulingBundle(bundle);
}
