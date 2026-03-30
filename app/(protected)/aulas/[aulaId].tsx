import { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Calendar, Clock, MapPin, Users } from 'lucide-react-native';
import { supabase } from '@/services/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale/pt-BR';
 
import { useTheme } from '@/ui/ThemeProvider';
import { SafeAreaView } from 'react-native-safe-area-context';

interface Aula {
  id: string;
  titulo: string;
  descricao: string | null;
  data: string;
  horario: string;
  duracao: number;
  nivel: string | null;
  tipo: string;
  max_alunos: number | null;
  preco: number | null;
  is_recorrente: boolean;
  dias_semana: string[] | null;
  aceita_totalpass: boolean;
  aceita_wellhub: boolean;
  professor_id: string;
  arena_id: string;
  arenas: {
    nome: string;
    endereco_cidade: string | null;
    telefone: string | null;
  } | null;
}

interface Inscricao {
  id: string;
  nome_aluno: string;
  telefone_aluno: string;
  data_inscricao: string;
}

export default function ClassDetailsScreen(): JSX.Element {
  const router = useRouter();
  const { aulaId } = useLocalSearchParams<{ aulaId: string }>();
  const { user } = useAuth();
  const { tokens } = useTheme();
  const insets = useSafeAreaInsets();
  const [aula, setAula] = useState<Aula | null>(null);
  const [inscricoes, setInscricoes] = useState<Inscricao[]>([]);
  const [loading, setLoading] = useState(true);
  const [myEnrollmentId, setMyEnrollmentId] = useState<string | null>(null);
  const [myEnrollmentDate, setMyEnrollmentDate] = useState<string | null>(null);

  const loadAula = useCallback(async (id: string) => {
    try {
      const { data, error } = await supabase
        .from('aulas')
        .select(
          'id, titulo, descricao, data, horario, duracao, nivel, tipo, max_alunos, is_recorrente, dias_semana, professor_id, arena_id, arenas (nome, endereco_cidade, telefone)'
        )
        .eq('id', id)
        .eq('ativo', true)
        .single();

      if (error) throw error;
      if (data) {
        setAula({ ...(data as any), is_recorrente: !!(data as any)?.is_recorrente });
      }
    } catch {
      Alert.alert('Erro', 'Aula não encontrada', [
        { text: 'OK', onPress: () => router.back() },
      ]);
    } finally {
      setLoading(false);
    }
  }, [router]);

  const loadInscricoes = useCallback(async (id: string) => {
    try {
      const { data, error } = await supabase
        .from('inscricoes_aulas')
        .select('id, nome_aluno, telefone_aluno, data_inscricao')
        .eq('aula_id', id)
        .order('data_inscricao', { ascending: false });

      if (error) throw error;
      setInscricoes(data || []);
    } catch {}
  }, []);

  const loadMyEnrollment = useCallback(async (id: string, userId: string) => {
    try {
      const { data } = await supabase
        .from('inscricoes_aulas')
        .select('id, data_aula')
        .eq('aula_id', id)
        .eq('user_id', userId)
        .order('data_inscricao', { ascending: false })
        .limit(1);
      setMyEnrollmentId((data && data[0]?.id) || null);
      setMyEnrollmentDate((data && (data[0] as any)?.data_aula) || null);
    } catch {
      setMyEnrollmentId(null);
      setMyEnrollmentDate(null);
    }
  }, []);

  useEffect(() => {
    if (aulaId) {
      loadAula(aulaId as string);
      loadInscricoes(aulaId as string);
      if (user?.id) loadMyEnrollment(aulaId as string, user.id);
    }
  }, [aulaId, user?.id, loadAula, loadInscricoes, loadMyEnrollment]);

  const formatDate = (dateString: string) => {
    try {
      const [year, month, day] = dateString.split('-').map(Number);
      const date = new Date(year, month - 1, day);
      return format(date, "dd 'de' MMMM 'de' yyyy", { locale: ptBR });
    } catch {
      return dateString;
    }
  };

  const formatDaysOfWeek = (days: string[] | null) => {
    if (!days || days.length === 0) return '';
    const dayMap: Record<string, string> = {
      domingo: 'Dom',
      segunda: 'Seg',
      terca: 'Ter',
      quarta: 'Qua',
      quinta: 'Qui',
      sexta: 'Sex',
      sabado: 'Sáb',
    };
    return days.map((d) => dayMap[d.toLowerCase()] || d).join(', ');
  };

  

  if (loading) {
    return (
      <SafeAreaView style={[styles.loadingContainer, { backgroundColor: tokens.colors.bg }]}>
        <ActivityIndicator size="large" color={tokens.colors.primary} />
      </SafeAreaView>
    );
  }

  if (!aula) {
    return (
      <View style={styles.container}>
        <Text style={styles.errorText}>Aula não encontrado</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <ScrollView style={[styles.container, { backgroundColor: tokens.colors.bg }] }>
      <TouchableOpacity style={[styles.backButton, { paddingTop: insets.top }]} onPress={() => router.back()}>
        <ArrowLeft color={tokens.colors.textStrong} size={20} />
        <Text style={[styles.backButtonText, { color: tokens.colors.textStrong }]}>Voltar</Text>
      </TouchableOpacity>

      <View style={styles.content}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: tokens.colors.textStrong }]}>{aula.titulo}</Text>
          
        </View>

        <View style={styles.section}>
          <View style={styles.infoItem}>
            <Calendar color={tokens.colors.primary} size={20} />
            <View style={styles.infoContent}>
              <Text style={[styles.infoLabel, { color: tokens.colors.text } ]}>Data</Text>
              <Text style={[styles.infoValue, { color: tokens.colors.textStrong } ]}>
                {aula.is_recorrente
                  ? `Recorrente - ${formatDaysOfWeek(aula.dias_semana)}`
                  : formatDate(aula.data)}
              </Text>
            </View>
          </View>

          <View style={styles.infoItem}>
            <Clock color={tokens.colors.primary} size={20} />
            <View style={styles.infoContent}>
              <Text style={[styles.infoLabel, { color: tokens.colors.text } ]}>Horário</Text>
              <Text style={[styles.infoValue, { color: tokens.colors.textStrong } ]}>
                {aula.horario} ({aula.duracao} minutos)
              </Text>
            </View>
          </View>

          {aula.arenas && (
            <View style={styles.infoItem}>
              <MapPin color={tokens.colors.primary} size={20} />
              <View style={styles.infoContent}>
                <Text style={[styles.infoLabel, { color: tokens.colors.text } ]}>Local</Text>
                <Text style={[styles.infoValue, { color: tokens.colors.textStrong } ]}>{aula.arenas.nome}</Text>
                {aula.arenas.endereco_cidade && (
                  <Text style={[styles.infoSubValue, { color: tokens.colors.textMuted }]}>{aula.arenas.endereco_cidade}</Text>
                )}
              </View>
            </View>
          )}

        <View style={styles.infoItem}>
          <Users color={tokens.colors.primary} size={20} />
          <View style={styles.infoContent}>
            <Text style={[styles.infoLabel, { color: tokens.colors.text } ]}>Vagas</Text>
            <Text style={[styles.infoValue, { color: tokens.colors.textStrong } ]}>
              {inscricoes.length}/{aula.max_alunos || '—'} alunos
            </Text>
          </View>
        </View>

        {myEnrollmentId && (
          <View style={{ marginTop: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
              <View style={[styles.enrolledBadge, { borderColor: tokens.colors.primary, backgroundColor: tokens.colors.bgSoft }]}>
                <Text style={[styles.enrolledBadgeText, { color: tokens.colors.primary }]}>Inscrição ativa</Text>
              </View>
            </View>
            <TouchableOpacity
              style={[styles.cancelButton, { borderColor: tokens.colors.danger }]}
              onPress={async () => {
                const dateStr = (myEnrollmentDate && myEnrollmentDate.includes('T')) ? myEnrollmentDate.split('T')[0] : (myEnrollmentDate || aula.data);
                const timeStr = aula.horario || '00:00';
                const [yy, mm, dd] = dateStr.split('-').map(Number);
                const [hh, mi] = timeStr.split(':').map(Number);
                const classTime = new Date(yy, (mm - 1), dd, hh, mi || 0, 0, 0);
                const now = new Date();
                const diffMs = classTime.getTime() - now.getTime();
                const diffMin = Math.floor(diffMs / 60000);
                if (diffMin >= 0 && diffMin < 15) {
                  Alert.alert('Cancelamento indisponível', 'Você só pode cancelar até 15 minutos antes do início da aula.');
                  return;
                }
                const confirmed = await new Promise<boolean>((resolve) => {
                  Alert.alert(
                    'Cancelar Aula',
                    'Tem certeza que deseja cancelar esta aula?',
                    [
                      { text: 'Não', style: 'cancel', onPress: () => resolve(false) },
                      { text: 'Sim', style: 'destructive', onPress: () => resolve(true) },
                    ]
                  );
                });
                if (!confirmed) return;
                try {
                  const { error } = await supabase
                    .from('inscricoes_aulas')
                    .delete()
                    .eq('id', myEnrollmentId)
                    .eq('user_id', user?.id || '');
                  if (error) throw error;
                  Alert.alert('Cancelado', 'Sua inscrição foi cancelada.');
                  setMyEnrollmentId(null);
                  loadInscricoes(aula.id);
                } catch (e: any) {
                  Alert.alert('Erro', e?.message || 'Não foi possível cancelar a aula');
                }
              }}
            >
              <Text style={[styles.cancelButtonText, { color: tokens.colors.danger }]}>Cancelar Aula</Text>
            </TouchableOpacity>
          </View>
        )}

          
        </View>

        
      </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 8,
  },
  backButtonText: {
    color: '#111827',
    fontSize: 16,
  },
  content: {
    padding: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: '#111827',
    flex: 1,
  },
  section: {
    marginBottom: 32,
  },
  infoItem: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  infoContent: {
    flex: 1,
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 4,
  },
  infoValue: {
    fontSize: 15,
    color: '#111827',
  },
  infoSubValue: {
    fontSize: 13,
    color: '#6B7280',
    marginTop: 2,
  },
  enrolledBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignSelf: 'flex-start',
  },
  enrolledBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  cancelButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  cancelButtonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  errorText: {
    fontSize: 16,
    color: '#6B7280',
    textAlign: 'center',
    marginTop: 40,
  },
});
