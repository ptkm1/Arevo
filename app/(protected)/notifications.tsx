import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, Platform, StyleSheet, Text, View } from 'react-native';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useSubScreenBack } from '@/hooks/useSubScreenBack';
import { useTheme } from '@/ui/ThemeProvider';
import { useAuth } from '@/hooks/useAuth';
import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { useFocusEffect } from 'expo-router';
import { supabase } from '@/services/supabase/client';
import {
  getDeviceNotificationHistory,
  mergePresentedIntoHistory,
  type DeviceNotificationHistoryItem,
} from '@/services/notifications/notificationHistory';
import { getNativeNotificationsModule } from '@/services/push/pushNotifications';
import { Bell } from 'lucide-react-native';

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  type: string;
  created_at: string;
  read_at: string | null;
}

type UnifiedItem =
  | { kind: 'server'; key: string; title: string; message: string; at: string; read_at: string | null }
  | {
      kind: 'device';
      key: string;
      title: string;
      message: string;
      at: string;
      source: DeviceNotificationHistoryItem['source'];
    };

function mergeAndSort(server: NotificationRow[], device: DeviceNotificationHistoryItem[]): UnifiedItem[] {
  const serverItems: UnifiedItem[] = server.map((n) => ({
    kind: 'server',
    key: `s:${n.id}`,
    title: n.title,
    message: n.message,
    at: n.created_at,
    read_at: n.read_at,
  }));
  const deviceItems: UnifiedItem[] = device.map((d) => ({
    kind: 'device',
    key: `d:${d.entryKey}`,
    title: d.title,
    message: d.message,
    at: d.receivedAt,
    source: d.source,
  }));
  return [...serverItems, ...deviceItems].sort(
    (a, b) => new Date(b.at).getTime() - new Date(a.at).getTime(),
  );
}

function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString('pt-PT', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export default function NotificationsScreen(): JSX.Element {
  const { tokens } = useTheme();
  const { onBackPress } = useSubScreenBack('/(tabs)/profile');
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<UnifiedItem[]>([]);

  const load = useCallback(async () => {
    if (!user?.id) {
      setItems([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      if (Platform.OS !== 'web') {
        const Notifications = await getNativeNotificationsModule();
        if (Notifications) {
          const presented = await Notifications.getPresentedNotificationsAsync();
          await mergePresentedIntoHistory(presented);
        }
      }

      const [historyRes, deviceHistory] = await Promise.all([
        supabase
          .from('notifications')
          .select('id, title, message, type, created_at, read_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(50),
        Platform.OS === 'web' ? Promise.resolve([]) : getDeviceNotificationHistory(),
      ]);

      const serverRows = (historyRes.data || []) as NotificationRow[];
      setItems(mergeAndSort(serverRows, deviceHistory));
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const listBody: ReactNode = useMemo(() => {
    if (loading) {
      return <ActivityIndicator color={tokens.colors.primary} />;
    }
    if (items.length === 0) {
      return (
        <View style={styles.emptyRow}>
          <Bell color={tokens.colors.textMuted} size={18} />
          <Text style={[styles.emptyText, { color: tokens.colors.text }]}>
            Ainda não há notificações da conta nem registo local neste dispositivo.
          </Text>
        </View>
      );
    }
    return items.map((n) => (
      <View key={n.key} style={styles.itemRow}>
        <View style={styles.itemIcon}>
          <Bell color={tokens.colors.primary} size={16} />
        </View>
        <View style={styles.itemContent}>
          <View style={styles.itemTitleRow}>
            <Text style={[styles.itemTitle, { color: tokens.colors.textStrong }]}>{n.title}</Text>
            {n.kind === 'device' ? (
              <Text style={[styles.badge, { color: tokens.colors.primary, borderColor: tokens.colors.stroke }]}>
                {n.source === 'push' ? 'Push' : 'Local'}
              </Text>
            ) : null}
          </View>
          {n.message ? (
            <Text style={[styles.itemMessage, { color: tokens.colors.text }]}>{n.message}</Text>
          ) : null}
          <Text style={[styles.itemMeta, { color: tokens.colors.textMuted }]}>
            {n.kind === 'server' ? 'Conta' : 'Neste dispositivo'} · {formatWhen(n.at)}
          </Text>
        </View>
      </View>
    ));
  }, [items, loading, tokens.colors]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <ScreenTitle
        title="Notificações"
        subtitle="Conta, push e alertas deste telemóvel"
        align="left"
        onBackPress={onBackPress}
      />
      <View style={[styles.container]}>
        <View style={[styles.card, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }] }>
          {listBody}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { paddingHorizontal: 20, paddingVertical: 20 },
  card: { borderWidth: 1, borderRadius: 14, padding: 16, gap: 12, marginTop: 16 },
  itemRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  itemIcon: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF2FF' },
  itemContent: { flex: 1 },
  itemTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  itemTitle: { fontSize: 14, fontWeight: '700', flex: 1, flexShrink: 1 },
  badge: { fontSize: 11, fontWeight: '700', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8, borderWidth: 1, overflow: 'hidden' },
  itemMessage: { fontSize: 13 },
  itemMeta: { fontSize: 11, marginTop: 4 },
  emptyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  emptyText: { fontSize: 13, flex: 1, flexShrink: 1, textAlign: 'left' },
});
