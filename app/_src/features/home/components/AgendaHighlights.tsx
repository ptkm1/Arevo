import { useEffect, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View, TouchableOpacity } from 'react-native';
import { CalendarRange, Clock3 } from 'lucide-react-native';
import { format, parseISO } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';
import { supabase } from '@/services/supabase/client';
import { useTheme } from '@/ui/ThemeProvider';
import { useRouter } from 'expo-router';

interface AgendaItem {
  id: string;
  titulo: string;
  data: string;
  horario: string;
  arena: {
    nome: string | null;
  } | null;
}

export function AgendaHighlights(): JSX.Element {
  const [items, setItems] = useState<AgendaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const { tokens } = useTheme();
  const router = useRouter();

  useEffect(() => {
    const loadItems = async () => {
      const today = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('aulas')
        .select('id, titulo, data, horario, arena:arena_id (nome)')
        .eq('ativo', true)
        .gte('data', today)
        .order('data', { ascending: true })
        .limit(5);

      if (!error && data) {
        setItems(data as AgendaItem[]);
      }
      setLoading(false);
    };

    loadItems();
  }, []);

  return (
    <View style={styles.container}>
      <TouchableOpacity activeOpacity={0.9} style={styles.headerRow} onPress={() => router.push('/(tabs)/arenas')}>
        <View>
          <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>Agenda de Aulas</Text>
          <Text style={[styles.sectionSubtitle, { color: tokens.colors.text }]}>Confira os próximos horários disponíveis</Text>
        </View>
        <CalendarRange color={tokens.colors.primary} size={28} />
      </TouchableOpacity>

      {loading ? (
        <ActivityIndicator size="large" color={tokens.colors.primary} style={{ marginTop: 24 }} />
      ) : items.length > 0 ? (
        <View style={styles.list}>
          {items.map((item) => (
            <View key={item.id} style={[styles.agendaCard, { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg }]}>
              <View>
                <Text style={[styles.agendaTitle, { color: tokens.colors.textStrong }]}>{item.titulo}</Text>
                <Text style={[styles.agendaArena, { color: tokens.colors.text }]}>{item.arena?.nome ?? 'Arena parceira'}</Text>
              </View>
              <View style={styles.agendaMetaRow}>
                <View style={[styles.metaChip, { backgroundColor: tokens.colors.bgSoft }] }>
                  <CalendarRange color={tokens.colors.primary} size={16} />
                  <Text style={[styles.metaText, { color: tokens.colors.primary }]}>{formatDate(item.data)}</Text>
                </View>
                <View style={[styles.metaChip, { backgroundColor: tokens.colors.bgSoft }] }>
                  <Clock3 color={tokens.colors.primary} size={16} />
                  <Text style={[styles.metaText, { color: tokens.colors.primary }]}>{item.horario}</Text>
                </View>
              </View>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export default AgendaHighlights;

const formatDate = (isoDate: string): string => {
  try {
    return format(parseISO(isoDate), "dd 'de' MMMM", { locale: ptBR });
  } catch {
    return isoDate;
  }
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 20,
    paddingBottom: 32,
    gap: 16,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
  },
  sectionSubtitle: {
    marginTop: 4,
    fontSize: 14,
  },
  list: {
    marginTop: 8,
    gap: 12,
  },
  agendaCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  agendaTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  agendaArena: {
    marginTop: 4,
    fontSize: 14,
  },
  agendaMetaRow: {
    flexDirection: 'row',
    gap: 12,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
  },
  metaText: {
    fontSize: 13,
    fontWeight: '600',
  },
  
});
