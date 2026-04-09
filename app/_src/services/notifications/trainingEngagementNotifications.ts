import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { endOfWeek, format, getISOWeek, getISOWeekYear, startOfWeek } from 'date-fns';
import { getTodaySaoPaulo, normalizeYmd } from '@/lib/aulasSchedule';
import {
  appendTrainingSessionIfNew,
  getTrainingSessionsForUser,
  removeTrainingSessionsForUser,
} from '@/services/notifications/schedulingBundleStorage';
import {
  ensureDefaultAndroidChannel,
  ensureNotificationPermissionAsync,
  getNativeNotificationsModule,
} from '@/services/push/pushNotifications';

const MILESTONE_FLAGS_KEY = 'arevo_training_milestone_flags_v1';

const TREINO_NUDGE_ID = 'arevo-treino-nudge-3d';
const THREE_DAYS_SECONDS = 3 * 24 * 60 * 60;

type WeekFlags = { three?: boolean; seven?: boolean };
type MilestoneFlags = {
  week: Record<string, Record<string, WeekFlags>>;
  monthSummary: Record<string, Record<string, boolean>>;
};

function emptyFlags(): MilestoneFlags {
  return { week: {}, monthSummary: {} };
}

async function loadMilestoneFlags(): Promise<MilestoneFlags> {
  try {
    const raw = await AsyncStorage.getItem(MILESTONE_FLAGS_KEY);
    if (!raw) return emptyFlags();
    const p = JSON.parse(raw) as MilestoneFlags;
    return {
      week: typeof p.week === 'object' && p.week !== null ? p.week : {},
      monthSummary:
        typeof p.monthSummary === 'object' && p.monthSummary !== null ? p.monthSummary : {},
    };
  } catch {
    return emptyFlags();
  }
}

async function saveMilestoneFlags(f: MilestoneFlags): Promise<void> {
  await AsyncStorage.setItem(MILESTONE_FLAGS_KEY, JSON.stringify(f));
}

function weekKey(now: Date): string {
  return `${getISOWeekYear(now)}-W${String(getISOWeek(now)).padStart(2, '0')}`;
}

function countSessionsInCalendarWeek(
  sessions: { userId: string; dataAulaYmd: string }[],
  userId: string,
  now: Date,
): number {
  const start = startOfWeek(now, { weekStartsOn: 1 });
  const end = endOfWeek(now, { weekStartsOn: 1 });
  const a = format(start, 'yyyy-MM-dd');
  const b = format(end, 'yyyy-MM-dd');
  return sessions.filter(
    (s) => s.userId === userId && s.dataAulaYmd >= a && s.dataAulaYmd <= b,
  ).length;
}

/** Conta sessões cuja **data da aula** cai no mês civil yyyy-mm (string data). */
function countSessionsInCalendarMonth(
  sessions: { userId: string; dataAulaYmd: string }[],
  userId: string,
  monthPrefix: string,
): number {
  return sessions.filter((s) => s.userId === userId && s.dataAulaYmd.startsWith(monthPrefix)).length;
}

function isLastDayOfMonthSaoPaulo(): boolean {
  const today = getTodaySaoPaulo();
  const [y, m, d] = today.split('-').map(Number);
  const last = new Date(y, m, 0).getDate();
  return d === last;
}

function currentMonthPrefixFromSpToday(): string {
  return getTodaySaoPaulo().slice(0, 7);
}

async function presentLocalNotificationSoon(
  identifier: string,
  title: string,
  body: string,
  data: Record<string, unknown>,
): Promise<void> {
  if (Platform.OS === 'web') return;
  const Notifications = await getNativeNotificationsModule();
  if (!Notifications) return;
  const ok = await ensureNotificationPermissionAsync(Notifications);
  if (!ok) return;
  await ensureDefaultAndroidChannel();
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => {});
  const when = new Date(Date.now() + 1800);
  await Notifications.scheduleNotificationAsync({
    identifier,
    content: { title, body, data },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: when,
      ...(Platform.OS === 'android' ? { channelId: 'default' } : {}),
    },
  });
}

/**
 * Chamar após inscrição confirmada na API (independente do lembrete 30 min ter sido agendado).
 */
export async function recordTrainingEnrollmentAndEvaluateMilestones(
  userId: string,
  aulaId: string,
  dataAulaYmd: string,
): Promise<void> {
  if (Platform.OS === 'web') return;

  const appended = await appendTrainingSessionIfNew(userId, aulaId, normalizeYmd(dataAulaYmd));
  if (!appended) return;

  const sessions = await getTrainingSessionsForUser(userId);
  const now = new Date();
  const wk = weekKey(now);
  const countWeek = countSessionsInCalendarWeek(sessions, userId, now);

  const flags = await loadMilestoneFlags();
  if (!flags.week[userId]) flags.week[userId] = {};
  let wf = flags.week[userId][wk] ?? {};

  if (countWeek >= 3 && !wf.three) {
    wf = { ...wf, three: true };
    flags.week[userId][wk] = wf;
    await saveMilestoneFlags(flags);
    await presentLocalNotificationSoon(
      `arevo-milestone-3-${userId}-${wk}`,
      'Arevo',
      'Parabéns, você treinou 3x esta semana.',
      { url: '/(tabs)/aulas' },
    );
  }

  if (countWeek >= 7 && !wf.seven) {
    wf = { ...wf, seven: true };
    flags.week[userId][wk] = wf;
    await saveMilestoneFlags(flags);
    await presentLocalNotificationSoon(
      `arevo-milestone-7-${userId}-${wk}`,
      'Arevo',
      'Parabéns, você treinou 7x esta semana.',
      { url: '/(tabs)/aulas' },
    );
  }
}

/**
 * Último dia do mês (fuso São Paulo): envia resumo mensal uma vez por mês.
 */
export async function maybeNotifyMonthlyTrainingSummary(userId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  if (!isLastDayOfMonthSaoPaulo()) return;

  const monthKey = currentMonthPrefixFromSpToday();
  const flags = await loadMilestoneFlags();
  if (!flags.monthSummary[userId]) flags.monthSummary[userId] = {};
  if (flags.monthSummary[userId][monthKey]) return;

  const sessions = await getTrainingSessionsForUser(userId);
  const n = countSessionsInCalendarMonth(sessions, userId, monthKey);
  if (n < 1) return;

  flags.monthSummary[userId][monthKey] = true;
  await saveMilestoneFlags(flags);

  const body =
    n >= 20
      ? 'Parabéns, você treinou 20x este mês.'
      : `Parabéns, você treinou ${n}x este mês.`;

  await presentLocalNotificationSoon(
    `arevo-month-summary-${userId}-${monthKey}`,
    'Arevo',
    body,
    { url: '/(tabs)/aulas' },
  );
}

/**
 * Lembrete recorrente a cada 3 dias (marcação de treino).
 */
export async function ensureTreinoNudgeScheduled(): Promise<void> {
  if (Platform.OS === 'web') return;
  const Notifications = await getNativeNotificationsModule();
  if (!Notifications) return;
  const ok = await ensureNotificationPermissionAsync(Notifications);
  if (!ok) return;
  await ensureDefaultAndroidChannel();

  const list = await Notifications.getAllScheduledNotificationsAsync();
  if (list.some((r) => r.identifier === TREINO_NUDGE_ID)) return;

  await Notifications.scheduleNotificationAsync({
    identifier: TREINO_NUDGE_ID,
    content: {
      title: 'Arevo',
      body: 'Já marcou seu treino?',
      data: { url: '/(tabs)/aulas' },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: THREE_DAYS_SECONDS,
      repeats: true,
      ...(Platform.OS === 'android' ? { channelId: 'default' } : {}),
    },
  });
}

export async function syncTrainingEngagementNotifications(userId: string): Promise<void> {
  if (Platform.OS === 'web') return;
  await ensureTreinoNudgeScheduled();
  await maybeNotifyMonthlyTrainingSummary(userId);
}

/** Logout: remove sessões e marcos deste utilizador (o nudge de 3d fica no dispositivo). */
export async function clearTrainingEngagementForUser(userId: string): Promise<void> {
  await removeTrainingSessionsForUser(userId);

  const flags = await loadMilestoneFlags();
  delete flags.week[userId];
  delete flags.monthSummary[userId];
  await saveMilestoneFlags(flags);
}
