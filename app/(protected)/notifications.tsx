import { SafeAreaView } from 'react-native-safe-area-context';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useSubScreenBack } from '@/hooks/useSubScreenBack';
import { useTheme } from '@/ui/ThemeProvider';
import { useAuth } from '@/hooks/useAuth';
import { useEffect, useState } from 'react';
import { supabase } from '@/services/supabase/client';
import { Bell } from 'lucide-react-native';

interface NotificationRow {
  id: string;
  title: string;
  message: string;
  type: string;
  created_at: string;
  read_at: string | null;
}

export default function NotificationsScreen(): JSX.Element {
  const { tokens } = useTheme();
  const { onBackPress } = useSubScreenBack('/(tabs)/profile');
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [items, setItems] = useState<NotificationRow[]>([]);

  useEffect(() => {
    const load = async () => {
      if (!user?.id) { setLoading(false); return; }
      try {
        const { data } = await supabase
          .from('notifications')
          .select('id, title, message, type, created_at, read_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false })
          .limit(50);
        setItems(data || []);
      } catch {}
      finally { setLoading(false); }
    };
    load();
  }, [user?.id]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <ScreenTitle
        title="Notificações"
        subtitle="Mensagens e atualizações da sua conta"
        align="left"
        onBackPress={onBackPress}
      />
      <View style={[styles.container]}>
        <View style={[styles.card, { backgroundColor: tokens.colors.bgSoft, borderColor: tokens.colors.stroke }] }>
          {loading ? (
            <ActivityIndicator color={tokens.colors.primary} />
          ) : items.length === 0 ? (
            <View style={styles.emptyRow}>
              <Bell color={tokens.colors.textMuted} size={18} />
              <Text style={[styles.emptyText, { color: tokens.colors.text }]}>Você não tem notificações no momento.</Text>
            </View>
          ) : (
            items.map((n) => (
              <View key={n.id} style={styles.itemRow}>
                <View style={styles.itemIcon}><Bell color={tokens.colors.primary} size={16} /></View>
                <View style={styles.itemContent}>
                  <Text style={[styles.itemTitle, { color: tokens.colors.textStrong }]}>{n.title}</Text>
                  <Text style={[styles.itemMessage, { color: tokens.colors.text }]}>{n.message}</Text>
                </View>
              </View>
            ))
          )}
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
  itemTitle: { fontSize: 14, fontWeight: '700' },
  itemMessage: { fontSize: 13 },
  emptyRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  emptyText: { fontSize: 13, flex: 1, flexShrink: 1, textAlign: 'left' },
});
