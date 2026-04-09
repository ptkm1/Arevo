import AsyncStorage from '@react-native-async-storage/async-storage';

const STORAGE_KEY = 'arevo_device_notification_history_v2';
const MAX_ENTRIES = 100;

/**
 * Forma mínima aceite (compatível com `Notification` do expo-notifications;
 * `trigger` é `unknown` porque o tipo union do SDK nem sempre inclui `type`).
 */
export type NotificationHistoryPayload = {
  date: number;
  request: {
    identifier: string;
    content: { title?: string | null; body?: string | null };
    trigger: unknown;
  };
};

function triggerTypeFromUnknown(trigger: unknown): string | undefined {
  if (trigger && typeof trigger === 'object' && 'type' in trigger) {
    const t = (trigger as { type: unknown }).type;
    return typeof t === 'string' ? t : undefined;
  }
  return undefined;
}

export type DeviceNotificationHistoryItem = {
  entryKey: string;
  /** `expo-notifications` request identifier (ex.: lembrete local fixo). */
  requestId: string;
  title: string;
  message: string;
  receivedAt: string;
  source: 'local' | 'push';
};

/** Chave estável por entrega; o `date` nativo varia entre listener / central / resposta. */
function entryKeyFromNotification(n: NotificationHistoryPayload): string {
  const title = (n.request.content.title ?? '').trim() || 'Notificação';
  const message = (n.request.content.body ?? '').trim() || '';
  const minuteBucket = Math.floor(n.date / 60_000);
  return `${n.request.identifier}\0${minuteBucket}\0${title}\0${message}`;
}

function sourceFromTrigger(triggerType: string | undefined): 'local' | 'push' {
  return triggerType === 'push' ? 'push' : 'local';
}

function toStoredItem(n: NotificationHistoryPayload): DeviceNotificationHistoryItem {
  const title = n.request.content.title?.trim() || 'Notificação';
  const message = n.request.content.body?.trim() || '';
  return {
    entryKey: entryKeyFromNotification(n),
    requestId: n.request.identifier,
    title,
    message,
    receivedAt: new Date(n.date).toISOString(),
    source: sourceFromTrigger(triggerTypeFromUnknown(n.request.trigger)),
  };
}

const NEAR_DUPLICATE_MS = 90_000;

function isNearDuplicate(a: DeviceNotificationHistoryItem, b: DeviceNotificationHistoryItem): boolean {
  if (a.requestId !== b.requestId) return false;
  if (a.title !== b.title || a.message !== b.message) return false;
  const ta = Date.parse(a.receivedAt);
  const tb = Date.parse(b.receivedAt);
  if (Number.isNaN(ta) || Number.isNaN(tb)) return false;
  return Math.abs(ta - tb) < NEAR_DUPLICATE_MS;
}

function normalizeLegacyItem(x: DeviceNotificationHistoryItem): DeviceNotificationHistoryItem {
  const row = x as DeviceNotificationHistoryItem & { requestId?: string };
  if (typeof row.requestId === 'string' && row.requestId.length > 0) {
    return row;
  }
  const key = row.entryKey;
  if (key.includes('\0')) {
    return { ...row, requestId: key.split('\0')[0] ?? key };
  }
  const parts = key.split(':');
  const last = parts[parts.length - 1] ?? '';
  const requestId =
    parts.length >= 2 && /^\d+$/.test(last) ? parts.slice(0, -1).join(':') : key;
  return { ...row, requestId };
}

function isDuplicateAgainstList(entry: DeviceNotificationHistoryItem, list: DeviceNotificationHistoryItem[]): boolean {
  return list.some((e) => e.entryKey === entry.entryKey || isNearDuplicate(e, entry));
}

async function readRaw(): Promise<DeviceNotificationHistoryItem[]> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (x): x is DeviceNotificationHistoryItem =>
          typeof x === 'object' &&
          x !== null &&
          typeof (x as DeviceNotificationHistoryItem).entryKey === 'string' &&
          typeof (x as DeviceNotificationHistoryItem).receivedAt === 'string',
      )
      .map((x) => normalizeLegacyItem(x));
  } catch {
    return [];
  }
}

async function writeRaw(items: DeviceNotificationHistoryItem[]): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, MAX_ENTRIES)));
}

/** Chamado quando uma notificação é entregue com a app em execução. */
export async function appendNotificationToHistory(
  notification: NotificationHistoryPayload,
): Promise<void> {
  const entry = toStoredItem(notification);
  const current = await readRaw();
  if (isDuplicateAgainstList(entry, current)) return;
  await writeRaw([entry, ...current]);
}

/** Incorpora notificações ainda na central do sistema (evita perder entregas em segundo plano). */
export async function mergePresentedIntoHistory(
  presented: NotificationHistoryPayload[],
): Promise<void> {
  if (presented.length === 0) return;
  const current = await readRaw();
  const merged = [...current];
  for (const n of presented) {
    const entry = toStoredItem(n);
    if (!isDuplicateAgainstList(entry, merged)) {
      merged.unshift(entry);
    }
  }
  if (merged.length === current.length) return;
  await writeRaw(merged);
}

export async function getDeviceNotificationHistory(): Promise<DeviceNotificationHistoryItem[]> {
  return readRaw();
}
