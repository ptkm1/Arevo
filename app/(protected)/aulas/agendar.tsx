import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, UIManager, View } from 'react-native';
import { endOfMonth, format, startOfDay, startOfMonth, parse } from 'date-fns';
 
import { useLocalSearchParams } from 'expo-router';
import { Calendar, MapPin, Users, Check } from 'lucide-react-native';
import { supabase } from '@/services/supabase/client';
import { useAuth } from '@/hooks/useAuth';
 
import DateTimePicker from '@react-native-community/datetimepicker';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '@/ui/ThemeProvider';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScreenTitle } from '@/components/ScreenTitle';
import { useSubScreenBack } from '@/hooks/useSubScreenBack';
import { scheduleClassReminderForEnrollment } from '@/services/notifications/classReminderLocal';
import { recordTrainingEnrollmentAndEvaluateMilestones } from '@/services/notifications/trainingEngagementNotifications';

interface ArenaItem {
  id: string;
  nome: string;
  endereco_bairro: string | null;
  endereco_cidade: string | null;
}

interface AulaItem {
  id: string;
  titulo: string;
  data: string;
  horario: string;
  duracao: number;
  max_alunos: number | null;
  arenas: { nome: string; endereco_cidade: string | null } | null;
  descricao?: string | null;
  tipo?: string | null;
  nivel?: string | null;
  is_recorrente?: boolean | null;
  dias_semana?: string[] | null;
  preco?: number | null;
  aceita_totalpass?: boolean | null;
  aceita_wellhub?: boolean | null;
  arena_id?: string;
  professor_id?: string;
}

export default function ScheduleClassScreen() {
  const { user } = useAuth();
  const { arenaId } = useLocalSearchParams<{ arenaId?: string }>();
  const { tokens } = useTheme();
  const { onBackPress } = useSubScreenBack('/(tabs)/aulas');
  

  const [arenas, setArenas] = useState<ArenaItem[]>([]);
  const [selectedArenaId, setSelectedArenaId] = useState<string | null>(typeof arenaId === 'string' ? arenaId : null);
  const [search, setSearch] = useState('');
  const [classes, setClasses] = useState<AulaItem[]>([]);
  const [loadingArenas, setLoadingArenas] = useState(false);
  const [loadingClasses, setLoadingClasses] = useState(false);
  const [currentMonth] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [, setAvailableDates] = useState<Set<string>>(new Set());
  
  
  const [showPicker, setShowPicker] = useState(false);
  const [capacityByClass, setCapacityByClass] = useState<Record<string, { max_alunos: number; vagas_disponiveis: number; current_inscricoes: number; is_full: boolean }>>({});
  const [scheduledByClass, setScheduledByClass] = useState<Record<string, boolean>>({});
  const [busyEnrollId, setBusyEnrollId] = useState<string | null>(null);
  
  const debugLog = (...args: any[]) => {
    try {
      console.log('[Agendar]', ...args);
    } catch {}
  };

  const loadArenas = React.useCallback(async () => {
    setLoadingArenas(true);
    try {
      if (selectedArenaId) {
        const { data, error } = await supabase
          .from('arenas')
          .select('id, nome, endereco_bairro, endereco_cidade')
          .eq('id', selectedArenaId)
          .single();
        if (error) throw error;
        setArenas(data ? [data as ArenaItem] : []);
      } else {
        const { data, error } = await supabase
          .from('arenas')
          .select('id, nome, endereco_bairro, endereco_cidade')
          .eq('ativo', true)
          .order('nome', { ascending: true });
        if (error) throw error;
        setArenas(data || []);
      }
    } catch {
      Alert.alert('Erro', 'Não foi possível carregar arenas');
    } finally {
      setLoadingArenas(false);
    }
  }, [selectedArenaId]);

  useEffect(() => {
    loadArenas();
  }, [loadArenas]);

  useEffect(() => {
    setSelectedDate(null);
    setClasses([]);
    setAvailableDates(new Set());
    if (!selectedArenaId) return;
    const start = format(startOfMonth(currentMonth), 'yyyy-MM-dd');
    const end = format(endOfMonth(currentMonth), 'yyyy-MM-dd');
    loadAvailabilityForMonth(selectedArenaId, start, end);
  }, [selectedArenaId, currentMonth]);

  useEffect(() => {
    if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
      UIManager.setLayoutAnimationEnabledExperimental(true);
    }
  }, []);

  const filteredArenas = useMemo(() => {
    if (selectedArenaId) return arenas.filter((a) => a.id === selectedArenaId);
    if (!search) return arenas;
    const q = search.toLowerCase();
    return arenas.filter((a) =>
      [a.nome, a.endereco_cidade, a.endereco_bairro].filter(Boolean).some((v) => v?.toLowerCase().includes(q)),
    );
  }, [arenas, search, selectedArenaId]);

  

  const loadClassesForDate = async (arena: string, date: string) => {
    setLoadingClasses(true);
    try {
      const targetDate = convertToBrasiliaDate(`${date}T00:00:00`);
      debugLog('loadClassesForDate:start', { arena, date, targetDate });

      const { data: nonRecurring, error: nonErr, status: nrStatus, statusText: nrStatusText } = await supabase
        .from('aulas')
        .select('id, titulo, descricao, data, horario, duracao, tipo, nivel, max_alunos, is_recorrente, dias_semana, arena_id, professor_id')
        .eq('arena_id', arena)
        .eq('ativo', true)
        .eq('is_recorrente', false)
        .eq('data', targetDate);
      debugLog('nonRecurring:response', { status: nrStatus, statusText: nrStatusText, error: nonErr?.message, count: (nonRecurring || []).length });
      if (nonErr) throw nonErr;

      const { data: recurring, error: recErr, status: recStatus, statusText: recStatusText } = await supabase
        .from('aulas')
        .select('id, titulo, descricao, data, horario, duracao, tipo, nivel, max_alunos, is_recorrente, dias_semana, arena_id, professor_id')
        .eq('arena_id', arena)
        .eq('ativo', true)
        .eq('is_recorrente', true);
      debugLog('recurring:response', { status: recStatus, statusText: recStatusText, error: recErr?.message, count: (recurring || []).length });
      if (recErr) throw recErr;

      const dayMapping: Record<string, number> = { domingo: 0, segunda: 1, terca: 2, quarta: 3, quinta: 4, sexta: 5, sabado: 6 };
      const baseDate = parse(targetDate, 'yyyy-MM-dd', new Date());
      const dayOfWeek = baseDate.getDay();
      const dayName = Object.keys(dayMapping).find((k) => dayMapping[k] === dayOfWeek);
      const now = new Date();
      const fifteenMinutesFromNow = new Date(now.getTime() + 15 * 60 * 1000);

      const expandedRecurring: AulaItem[] = [];
      (recurring || []).forEach((a: any) => {
        if (Array.isArray(a.dias_semana) && dayName && a.dias_semana.includes(dayName)) {
          const classDateTime = new Date(baseDate);
          const [hh, mm] = String(a.horario || '').split(':');
          classDateTime.setHours(parseInt(hh || '0', 10), parseInt(mm || '0', 10), 0, 0);
          const isToday = baseDate.toDateString() === now.toDateString();
          if (!isToday || classDateTime > fifteenMinutesFromNow) {
            expandedRecurring.push({ ...a, data: targetDate, id: `${a.id}-${targetDate}`, arenas: a.arenas ?? null });
          }
        }
      });

      let rows: AulaItem[] = ([ ...(nonRecurring || []), ...expandedRecurring ]
        .map((r) => ({ ...(r as any), arenas: (r as any).arenas ?? null })) as AulaItem[]);
      rows.sort((a, b) => String(a.horario).localeCompare(String(b.horario)));
      debugLog('merged:rows', { count: rows.length, sample: rows.slice(0, 3) });

      const classIds = rows.map((r) => (r.id.length > 36 && r.id.includes('-') ? r.id.slice(0, -11) : r.id));
      if (classIds.length > 0) {
        debugLog('capacity:request', { class_ids: classIds, target_date: targetDate });
        const { data: capacity, error: capErr, status: capStatus, statusText: capStatusText } = await supabase.rpc('get_capacity_for_classes', { class_ids: classIds, target_date: targetDate });
        debugLog('capacity:response', { status: capStatus, statusText: capStatusText, error: capErr?.message, count: (capacity || []).length });
        if (!capErr && capacity) {
          const map: Record<string, { max_alunos: number; vagas_disponiveis: number; current_inscricoes: number; is_full: boolean }> = {};
          capacity.forEach((c: any) => {
            map[c.aula_id] = { max_alunos: c.max_alunos, vagas_disponiveis: c.vagas_disponiveis, current_inscricoes: c.current_inscricoes, is_full: c.is_full };
          });
          setCapacityByClass(map);
        } else {
          setCapacityByClass({});
        }
        if (user?.id) {
          const { data: enrolled } = await supabase
            .from('inscricoes_aulas')
            .select('aula_id')
            .eq('user_id', user.id)
            .eq('data_aula', targetDate)
            .in('aula_id', classIds);
          const scheduledMap: Record<string, boolean> = {};
          (enrolled || []).forEach((row: any) => { scheduledMap[row.aula_id] = true; });
          setScheduledByClass(scheduledMap);
        } else {
          setScheduledByClass({});
        }
      } else {
        setCapacityByClass({});
        setScheduledByClass({});
      }

      setClasses(rows || []);
    } catch (e) {
      debugLog('loadClassesForDate:error', { message: (e as any)?.message });
      Alert.alert('Erro', 'Não foi possível carregar aulas');
    } finally {
      setLoadingClasses(false);
    }
  };

  // Realtime sync: reflect scheduling and cancellation instantly
  useEffect(() => {
    let ch: any = null;
    const setup = async () => {
      if (!user?.id) return;
      ch = supabase
        .channel(`schedule-sync-${user.id}`)
        .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'inscricoes_aulas', filter: `user_id=eq.${user.id}` }, (payload: any) => {
          const row = payload?.new || payload?.record;
          const rowDate = (String(row?.data_aula || '').split('T')[0]);
          if (!selectedDate || rowDate !== selectedDate) return;
          const key = String(row?.aula_id || '');
          if (key) {
            setScheduledByClass((prev) => ({ ...prev, [key]: true }));
          }
        })
        .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'inscricoes_aulas', filter: `user_id=eq.${user.id}` }, (payload: any) => {
          const row = payload?.old || payload?.record;
          const rowDate = (String(row?.data_aula || '').split('T')[0]);
          if (!selectedDate || rowDate !== selectedDate) return;
          const key = String(row?.aula_id || '');
          if (key) {
            setScheduledByClass((prev) => { const copy = { ...prev }; delete copy[key]; return copy; });
          }
        })
        .subscribe();
    };
    setup();
    return () => { if (ch) supabase.removeChannel(ch); };
  }, [user?.id, selectedDate]);

  const loadAvailabilityForMonth = async (arena: string, start: string, end: string) => {
    try {
      const { data, error } = await supabase
        .from('aulas')
        .select('data')
        .eq('arena_id', arena)
        .eq('ativo', true)
        .gte('data', start)
        .lte('data', end);
      if (error) throw error;
      const set = new Set<string>();
      (data || []).forEach((row: { data: string }) => {
        const d = typeof row.data === 'string' && row.data.includes('T') ? row.data.split('T')[0] : row.data;
        set.add(d);
      });
      setAvailableDates(set);
    } catch {
      setAvailableDates(new Set());
    }
  };

  const handleEnroll = async (aula: AulaItem) => {
    if (!user) return;
    try {
      setBusyEnrollId(aula.id);
      const { data: authUserRes } = await supabase.auth.getUser();
      const authUid = authUserRes?.user?.id || null;
      debugLog('auth:context', { authUid, localUserId: user.id });
      if (!authUid || authUid !== user.id) {
        await supabase.auth.refreshSession();
        const { data: authUserRes2 } = await supabase.auth.getUser();
        const authUid2 = authUserRes2?.user?.id || null;
        debugLog('auth:refresh', { authUid2 });
        if (!authUid2 || authUid2 !== user.id) {
          Alert.alert('Sessão expirada', 'Faça login novamente para agendar');
          return;
        }
      }

      const originalId = /-\d{4}-\d{2}-\d{2}$/.test(aula.id) ? aula.id.slice(0, -11) : aula.id;
      const effectiveDate = aula.data.includes('T') ? aula.data.split('T')[0] : aula.data;
      const targetDate = convertToBrasiliaDate(`${effectiveDate}T00:00:00`);
      debugLog('enroll:start', { originalId, effectiveDate, targetDate, arenaId: selectedArenaId });

      if (!isBookingOpenTwoDaysBefore(targetDate)) {
        Alert.alert('Agendamento indisponível', 'Esta aula só poderá ser agendada 2 dias antes do dia da aula');
        return;
      }

      const arenaId = selectedArenaId || '';
      if (!arenaId) {
        Alert.alert('Erro', 'Arena não selecionada');
        return;
      }

      const cap = capacityByClass[originalId];
      if (cap?.is_full) {
        Alert.alert('Aula lotada', 'Não há vagas disponíveis');
        return;
      }

      debugLog('sameArena:request', { p_user_id: user.id, p_arena_id: arenaId, p_data_aula: targetDate, p_exclude_aula_id: originalId });
      const { data: sameArenaCheck, error: sameArenaErr, status: sameArenaStatus, statusText: sameArenaStatusText } = await supabase.rpc('check_same_arena_enrollment', {
        p_user_id: user.id,
        p_arena_id: arenaId,
        p_data_aula: targetDate,
        p_exclude_aula_id: originalId,
      }).single();
      debugLog('sameArena:response', { status: sameArenaStatus, statusText: sameArenaStatusText, error: sameArenaErr?.message, data: sameArenaCheck });

      if (sameArenaCheck?.has_enrollment) {
        Alert.alert('Limite atingido', 'Você já tem uma aula agendada nesta arena para este dia');
        return;
      }

      // Evitar duplicidade: já inscrito na mesma aula e data
      const { data: existingEnroll } = await supabase
        .from('inscricoes_aulas')
        .select('id')
        .eq('user_id', user.id)
        .eq('aula_id', originalId)
        .eq('data_aula', targetDate)
        .limit(1);
      if (existingEnroll && existingEnroll.length > 0) {
        setScheduledByClass((prev) => ({ ...prev, [originalId]: true }));
        Alert.alert('Já inscrito', 'Você já está inscrito nesta aula');
        setBusyEnrollId(null);
        return;
      }

      const { data: profileData, error: profileError } = await supabase
        .from('profiles')
        .select('nome, telefone')
        .eq('user_id', user.id)
        .single();
      if (profileError) throw profileError;
      const { data: banInfo } = await supabase.rpc('get_arena_ban_status', { target_arena_id: arenaId });
      const banned = Array.isArray(banInfo) ? !!banInfo[0]?.banned : !!(banInfo as any)?.banned;
      if (banned) {
        const banEndDate = Array.isArray(banInfo) ? banInfo[0]?.ban_end : (banInfo as any)?.ban_end;
        const endStr = banEndDate ? new Date(banEndDate).toLocaleDateString('pt-BR') : '';
        Alert.alert('Agendamento bloqueado', `Você está bloqueado para agendar nesta arena até ${endStr}`);
        return;
      }
      const { error } = await supabase
        .from('inscricoes_aulas')
        .insert({
          aula_id: originalId,
          user_id: user.id,
          data_aula: targetDate,
          nome_aluno: profileData?.nome || user.email || 'Aluno',
          telefone_aluno: profileData?.telefone ?? '',
        });
      if (error) {
        const msg = error.message || '';
        debugLog('insert:error', { code: (error as any)?.code, message: msg, details: (error as any)?.details, hint: (error as any)?.hint });
        try {
          await supabase.auth.refreshSession();
          const { data: rpcData, error: rpcErr, status: rpcStatus, statusText: rpcStatusText } = await supabase.rpc('subscribe_experimental', {
            p_aula_id: originalId,
            p_data_aula: targetDate,
            p_voucher: '',
          });
          debugLog('rpc:subscribe_experimental:response', { status: rpcStatus, statusText: rpcStatusText, error: rpcErr?.message, data: rpcData });
          if (!rpcErr) {
            setScheduledByClass((prev) => ({ ...prev, [originalId]: true }));
            void recordTrainingEnrollmentAndEvaluateMilestones(user.id, originalId, targetDate);
            const ar = arenas.find((x) => x.id === arenaId);
            if (ar) {
              void scheduleClassReminderForEnrollment({
                userId: user.id,
                aulaId: originalId,
                dataAulaYmd: targetDate,
                titulo: aula.titulo,
                horario: String(aula.horario),
                arenaNome: ar.nome,
                arenaCidade: ar.endereco_cidade,
              });
            }
            Alert.alert('Sucesso', 'Aula agendada com sucesso!');
            setBusyEnrollId(null);
            return;
          }
        } catch (e) {
          debugLog('rpc:subscribe_experimental:catch', { message: (e as any)?.message });
        }
        if (msg.includes('CLASS_FULL')) {
          Alert.alert('Aula lotada', 'Não há vagas disponíveis');
        } else if (msg.includes('ALREADY_SUBSCRIBED')) {
          Alert.alert('Já inscrito', 'Você já está inscrito nesta aula');
        } else if (msg.includes('ARENA_DAY_LIMIT')) {
          Alert.alert('Limite atingido', 'Você já possui um agendamento nesta arena para o dia');
        } else if (msg.includes('WEEKLY_LIMIT_REACHED')) {
          Alert.alert('Limite semanal', 'Limite de agendamentos semanais atingido');
        } else if (msg.includes('row-level security policy')) {
          try {
            const { data: banInfo2 } = await supabase.rpc('get_arena_ban_status', { target_arena_id: arenaId });
            const banned2 = Array.isArray(banInfo2) ? !!banInfo2[0]?.banned : !!(banInfo2 as any)?.banned;
            if (banned2) {
              const banEndDate2 = Array.isArray(banInfo2) ? banInfo2[0]?.ban_end : (banInfo2 as any)?.ban_end;
              const endStr2 = banEndDate2 ? new Date(banEndDate2).toLocaleDateString('pt-BR') : '';
              Alert.alert('Agendamento bloqueado', `Você está bloqueado para agendar nesta arena até ${endStr2}`);
            } else {
              Alert.alert('Erro', 'Permissão negada pela política de segurança. Tente novamente mais tarde.');
            }
          } catch {
            Alert.alert('Erro', 'Permissão negada pela política de segurança. Tente novamente mais tarde.');
          }
        } else {
          Alert.alert('Erro', 'Não foi possível agendar a aula');
        }
        return;
      }
      setScheduledByClass((prev) => ({ ...prev, [originalId]: true }));
      void recordTrainingEnrollmentAndEvaluateMilestones(user.id, originalId, targetDate);
      const ar = arenas.find((x) => x.id === arenaId);
      if (ar) {
        void scheduleClassReminderForEnrollment({
          userId: user.id,
          aulaId: originalId,
          dataAulaYmd: targetDate,
          titulo: aula.titulo,
          horario: String(aula.horario),
          arenaNome: ar.nome,
          arenaCidade: ar.endereco_cidade,
        });
      }
      Alert.alert('Sucesso', 'Aula agendada com sucesso!');
      setBusyEnrollId(null);
    } catch (e: any) {
      debugLog('enroll:error', { message: e?.message });
      Alert.alert('Erro', e.message || 'Não foi possível agendar a aula');
      setBusyEnrollId(null);
    }
  };

  

  const formatDisplayDate = (dateStr: string): string => {
    try {
      const d = dateStr.includes('T') ? new Date(dateStr) : parse(dateStr, 'yyyy-MM-dd', new Date());
      return format(d, 'dd/MM/yyyy');
    } catch {
      return dateStr;
    }
  };

  const classDateTimeInUTC = (dateStr: string, timeStr: string): Date => {
    const parts = (timeStr || '').split(':');
    const hh = (parts[0] || '00').padStart(2, '0');
    const mm = (parts[1] || '00').padStart(2, '0');
    const iso = `${dateStr}T${hh}:${mm}:00-03:00`;
    return new Date(iso);
  };

  const convertToBrasiliaDate = (dateStr: string): string => {
    const d = new Date(dateStr);
    const brasilia = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Sao_Paulo',
      year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(d);
    return brasilia; // YYYY-MM-DD
  };

  const isBookingOpenTwoDaysBefore = (classDate: string): boolean => {
    const start = classDateTimeInUTC(classDate, '00:00');
    const cutoff = new Date(start.getTime() - 2 * 24 * 60 * 60 * 1000);
    return new Date() >= cutoff;
  };

  const handlePickerChange = (event: any, d?: Date) => {
    if (Platform.OS === 'android') {
      if (event?.type === 'dismissed') {
        setShowPicker(false);
        return;
      }
      if (event?.type === 'set' && d && selectedArenaId) {
        const stored = format(d, 'yyyy-MM-dd');
        setSelectedDate(stored);
        loadClassesForDate(selectedArenaId, stored);
        setShowPicker(false);
        return;
      }
    } else {
      if (d && selectedArenaId) {
        const stored = format(d, 'yyyy-MM-dd');
        setSelectedDate(stored);
        loadClassesForDate(selectedArenaId, stored);
        setShowPicker(false);
      }
    }
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <ScrollView style={[styles.container, { backgroundColor: tokens.colors.bg }]}>
      <ScreenTitle title="Agendar Aula" onBackPress={onBackPress} align="left" />
        {selectedArenaId && arenas.length > 0 && (
          <View style={styles.selectedArenaRow}>
            <MapPin color={tokens.colors.primary} size={18} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.selectedArenaName, { color: tokens.colors.textStrong }]}>{arenas[0].nome}</Text>
              <Text style={[styles.selectedArenaCity, { color: tokens.colors.textMuted }]}>{arenas[0].endereco_cidade || ''}</Text>
            </View>
          </View>
        )}

      {!selectedArenaId && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>Escolha uma Arena</Text>
          <View style={[styles.searchRow, { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bgSoft }]}>
            <MapPin color={tokens.colors.textMuted} size={18} />
            <TextInput
              style={[styles.searchInput, { color: tokens.colors.textStrong }]}
              placeholder="Buscar arena..."
              placeholderTextColor={tokens.colors.textMuted}
              value={search}
              onChangeText={setSearch}
            />
          </View>
          {loadingArenas ? (
            <ActivityIndicator style={{ marginTop: 12 }} color={tokens.colors.primary} />
          ) : (
            <View style={styles.arenaList}>
              {filteredArenas.map((a) => (
                <TouchableOpacity
                  key={a.id}
                  style={[
                    styles.arenaItem,
                    { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg },
                    selectedArenaId === a.id && { borderColor: tokens.colors.primary, backgroundColor: tokens.colors.bgSoft },
                  ]}
                  onPress={async () => { setSelectedArenaId(a.id); await AsyncStorage.setItem('selected_arena_id', a.id); }}
                >
                  <Text style={[styles.arenaName, { color: tokens.colors.textStrong }]}>{a.nome}</Text>
                  <Text style={[styles.arenaCity, { color: tokens.colors.textMuted }]}>{a.endereco_cidade || ''}</Text>
                </TouchableOpacity>
              ))}
              {filteredArenas.length === 0 && (
                <Text style={[styles.emptyText, { color: tokens.colors.textMuted }]}>Nenhuma arena encontrada</Text>
              )}
            </View>
          )}
        </View>
      )}

      {selectedArenaId && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>Selecione uma data</Text>
          <View style={[styles.dateRow, { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bgSoft }]}>
            <Text style={[styles.dateText, { color: tokens.colors.textStrong }]}>
              {selectedDate ? formatDisplayDate(selectedDate) : 'Nenhuma data selecionada'}
            </Text>
            <TouchableOpacity style={[styles.dateButton, { backgroundColor: tokens.colors.primary }]} onPress={() => setShowPicker(true)}>
              <Text style={[styles.dateButtonText, { color: tokens.colors.bg }]}>Selecionar</Text>
            </TouchableOpacity>
          </View>
      {showPicker && (
        <View style={styles.modalOverlay}>
          <TouchableOpacity style={styles.overlayBg} onPress={() => setShowPicker(false)} />
          <View style={styles.modalCard}>
            <DateTimePicker
              value={selectedDate ? parse(selectedDate, 'yyyy-MM-dd', new Date()) : new Date()}
              mode="date"
              display={Platform.OS === 'android' ? 'calendar' : 'inline'}
              minimumDate={startOfDay(new Date())}
              onChange={handlePickerChange}
            />
          </View>
        </View>
      )}
          
          <Text style={[styles.sectionTitle, { marginTop: 12, color: tokens.colors.textStrong }]}>Horários disponíveis</Text>
          {loadingClasses ? (
            <View style={styles.skeletonList}>
              {[1,2].map((i) => (
                <View key={i} style={[styles.skeletonCard, { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg }]}>
                  <View style={styles.skeletonLine} />
                  <View style={[styles.skeletonLine, { width: '60%' }]} />
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.classList}>
              {classes.map((c) => (
                <View key={c.id} style={[styles.classCard, { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bg }]}>
                  <View style={styles.classRow}>
                    <Calendar color={tokens.colors.textMuted} size={16} />
                    <Text style={[styles.classText, { color: tokens.colors.text }]}>{formatDisplayDate(c.data)} • {c.horario}</Text>
                  </View>
                  <Text style={[styles.classTitle, { color: tokens.colors.textStrong }]}>{c.titulo}</Text>
                  
                  {(
                    <View style={styles.classRow}>
                      <Users color={tokens.colors.textMuted} size={16} />
                      <Text style={[styles.classText, { color: tokens.colors.text }]}>
                        Máx. {(capacityByClass[(c.id.includes('-') ? c.id.slice(0, -11) : c.id)]?.max_alunos) ?? (c.max_alunos ?? 0)} alunos
                        {typeof capacityByClass[(c.id.includes('-') ? c.id.slice(0, -11) : c.id)]?.vagas_disponiveis === 'number' &&
                          ` • ${capacityByClass[(c.id.includes('-') ? c.id.slice(0, -11) : c.id)]!.vagas_disponiveis} vagas`}
                      </Text>
                    </View>
                  )}
                  {capacityByClass[(c.id.includes('-') ? c.id.slice(0, -11) : c.id)]?.is_full && (
                    <Text style={[styles.fullText, { color: tokens.colors.danger }]}>Sem vagas</Text>
                  )}
                  {(() => {
                    const idKey = (c.id.includes('-') ? c.id.slice(0, -11) : c.id);
                    const isFull = !!capacityByClass[idKey]?.is_full;
                    const isScheduled = !!scheduledByClass[idKey];
                    const disabled = isFull || isScheduled || busyEnrollId === c.id;
                    return (
                      <TouchableOpacity
                        disabled={disabled}
                        style={[
                          styles.primaryButton,
                          disabled ? { backgroundColor: tokens.colors.bgMuted } : { backgroundColor: tokens.colors.primary },
                        ]}
                        onPress={() => handleEnroll(c)}
                      >
                        {isScheduled ? (
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <Check color={tokens.colors.textMuted} size={16} />
                            <Text style={[styles.primaryButtonText, { color: tokens.colors.textMuted }]}>Agendado</Text>
                          </View>
                        ) : (
                          <Text style={[styles.primaryButtonText, { color: tokens.colors.bg }]}>Agendar</Text>
                        )}
                      </TouchableOpacity>
                    );
                  })()}
                </View>
              ))}
              {classes.length === 0 && (
                <Text style={[styles.emptyText, { color: tokens.colors.textMuted }]}>Nenhuma aula disponível</Text>
              )}
            </View>
          )}
        </View>
      )}
    </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  selectedArenaRow: { marginTop: 8, flexDirection: 'row', alignItems: 'center', gap: 8 },
  selectedArenaName: { color: '#111827', fontSize: 16, fontWeight: '700' },
  selectedArenaCity: { color: '#6B7280', fontSize: 14 },
  section: { paddingHorizontal: 20, paddingBottom: 20 },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#111827', marginBottom: 12 },
  skeletonList: { marginTop: 12, gap: 12 },
  skeletonCard: { borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, padding: 12, backgroundColor: '#FFFFFF', gap: 8 },
  skeletonLine: { height: 12, backgroundColor: '#F3F4F6', borderRadius: 6, width: '80%' },
  fullText: { color: '#DC2626', fontWeight: '700', marginTop: 6 },
  searchRow: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12,
    paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: '#F9FAFB',
  },
  searchInput: { flex: 1, fontSize: 16, color: '#111827' },
  arenaList: { marginTop: 12 },
  arenaItem: {
    padding: 12, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12,
    marginBottom: 8, backgroundColor: '#FFFFFF',
  },
  arenaName: { fontSize: 16, fontWeight: '700', color: '#111827' },
  arenaCity: { fontSize: 13, color: '#6B7280' },
  classList: { marginTop: 12 },
  classCard: { padding: 12, borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, marginBottom: 12, backgroundColor: '#FFFFFF' },
  classRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  classText: { fontSize: 14, color: '#6B7280' },
  classTitle: { fontSize: 16, fontWeight: '700', color: '#111827', marginVertical: 8 },
  primaryButton: { marginTop: 12, backgroundColor: '#1E3A8A', borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  emptyText: { fontSize: 14, color: '#6B7280', textAlign: 'center', marginTop: 8 },
  dateRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10,
    backgroundColor: '#F9FAFB',
  },
  dateText: { fontSize: 16, color: '#111827', fontWeight: '600' },
  dateButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, backgroundColor: '#1E3A8A' },
  dateButtonText: { color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
  modalOverlay: {
    position: 'absolute', left: 0, right: 0, top: 0, bottom: 0,
    justifyContent: 'center', alignItems: 'center',
  },
  overlayBg: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.25)' },
  modalCard: { borderRadius: 16, padding: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E5E7EB' },
});
