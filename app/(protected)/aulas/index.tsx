import { ScreenTitle } from "@/components/ScreenTitle";
import { useSubScreenBack } from "@/hooks/useSubScreenBack";
import { useAuth } from "@/hooks/useAuth";
import { classDateTimeSaoPaulo, getTodaySaoPaulo, normalizeYmd } from "@/lib/aulasSchedule";
import { cancelClassReminderForEnrollment } from "@/services/notifications/classReminderLocal";
import { supabase } from "@/services/supabase/client";
import { useTheme } from "@/ui/ThemeProvider";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "@react-navigation/native";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale/pt-BR";
import { useRouter } from "expo-router";
import { Calendar, CheckCircle2, Clock, MapPin, Users, XCircle } from "lucide-react-native";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
  SectionList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

interface InscricaoAulaItem {
  id: string;
  data_aula: string;
  aulas: {
    id: string;
    titulo: string;
    horario: string;
    duracao: number;
    nivel: string | null;
    max_alunos: number | null;
    arena_id?: string;
    arenas: {
      nome: string;
      endereco_cidade: string | null;
    } | null;
  } | null;
}

type Section = { title: string; data: InscricaoAulaItem[] };

export default function MyClassesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const { tokens } = useTheme();
  const { onBackPress } = useSubScreenBack();
  const [inscricoes, setInscricoes] = useState<InscricaoAulaItem[]>([]);
  const [faltasKeys, setFaltasKeys] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedArenaId, setSelectedArenaId] = useState<string | null>(null);
  const [busyCancelId, setBusyCancelId] = useState<string | null>(null);

  const loadInscricoes = useCallback(async () => {
    if (!userId) {
      setInscricoes([]);
      setFaltasKeys(new Set());
      setLoading(false);
      setRefreshing(false);
      return;
    }

    try {
      const { data: authUserRes } = await supabase.auth.getUser();
      const authUid = authUserRes?.user?.id || userId;

      const { data: baseRows, error: baseErr } = await supabase
        .from("inscricoes_aulas")
        .select("id, data_aula, aula_id")
        .eq("user_id", authUid)
        .order("data_aula", { ascending: false })
        .limit(200);
      if (baseErr) throw baseErr;

      let effectiveRows = baseRows || [];
      const classIds = effectiveRows.map((r: { aula_id: string }) => r.aula_id);
      let aulasMap: Record<string, unknown> = {};
      if (classIds.length > 0) {
        const { data: aulasRows, error: aulasErr } = await supabase
          .from("aulas")
          .select(
            "id, titulo, horario, duracao, nivel, max_alunos, arena_id, arenas (nome, endereco_cidade)",
          )
          .in("id", classIds)
          .eq("ativo", true);
        if (!aulasErr && aulasRows) {
          aulasMap = Object.fromEntries(
            (aulasRows as unknown[]).map((a) => [(a as { id: string }).id, a]),
          );
        }
      }

      let merged: InscricaoAulaItem[] = effectiveRows.map((row: { id: string; data_aula: string; aula_id: string }) => ({
        id: row.id,
        data_aula: row.data_aula,
        aulas: (aulasMap[row.aula_id] as InscricaoAulaItem["aulas"]) || null,
      }));

      if (selectedArenaId) {
        merged = merged.filter((m) => (m.aulas as { arena_id?: string } | null)?.arena_id === selectedArenaId);
      }

      if (merged.length > 0) {
        const ids = merged.map((m) => m.id);
        const { data: validateRows, error: validateErr } = await supabase
          .from("inscricoes_aulas")
          .select("id")
          .in("id", ids)
          .eq("user_id", authUid);
        if (!validateErr) {
          const validSet = new Set((validateRows || []).map((r: { id: string }) => r.id));
          merged = merged.filter((m) => validSet.has(m.id));
        }
      }

      const { data: faltasRows } = await supabase
        .from("faltas_aulas")
        .select("aula_id, data_aula")
        .eq("user_id", authUid);

      const fk = new Set<string>();
      (faltasRows || []).forEach((r: { aula_id: string; data_aula: string }) => {
        fk.add(`${r.aula_id}|${normalizeYmd(r.data_aula)}`);
      });
      setFaltasKeys(fk);

      setInscricoes(merged);
    } catch (error) {
      console.error("Erro ao carregar aulas:", error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [userId, selectedArenaId]);

  useEffect(() => {
    loadInscricoes();
  }, [loadInscricoes]);

  useFocusEffect(
    useCallback(() => {
      loadInscricoes();
    }, [loadInscricoes]),
  );

  useEffect(() => {
    (async () => {
      const stored = await AsyncStorage.getItem("selected_arena_id");
      setSelectedArenaId(stored);
    })();
  }, []);

  useEffect(() => {
    let active = true;
    const setupRealtime = async () => {
      if (!userId) return;
      const { data: authUserRes } = await supabase.auth.getUser();
      const authUid = authUserRes?.user?.id || userId;
      const channel = supabase
        .channel(`my-classes-${authUid}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "inscricoes_aulas",
            filter: `user_id=eq.${authUid}`,
          },
          () => {
            if (!active) return;
            setRefreshing(true);
            loadInscricoes();
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "inscricoes_aulas",
            filter: `user_id=eq.${authUid}`,
          },
          () => {
            if (!active) return;
            setRefreshing(true);
            loadInscricoes();
          },
        )
        .on(
          "postgres_changes",
          {
            event: "DELETE",
            schema: "public",
            table: "inscricoes_aulas",
            filter: `user_id=eq.${authUid}`,
          },
          () => {
            if (!active) return;
            setRefreshing(true);
            loadInscricoes();
          },
        )
        .subscribe();

      return channel;
    };

    let channelRef: ReturnType<typeof supabase.channel> | null = null;
    setupRealtime().then((ch) => {
      channelRef = ch as ReturnType<typeof supabase.channel>;
    });

    return () => {
      active = false;
      if (channelRef) {
        supabase.removeChannel(channelRef as never);
      }
    };
  }, [userId, loadInscricoes]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadInscricoes();
  };

  const isPastEnrollment = useCallback((item: InscricaoAulaItem): boolean => {
    if (!item.aulas?.horario) {
      return normalizeYmd(item.data_aula) < getTodaySaoPaulo();
    }
    const t = classDateTimeSaoPaulo(item.data_aula, item.aulas.horario);
    return t.getTime() < Date.now();
  }, []);

  const attendanceLabel = useCallback(
    (item: InscricaoAulaItem): { kind: "absent" | "present" } | null => {
      if (!item.aulas?.id) return null;
      const k = `${item.aulas.id}|${normalizeYmd(item.data_aula)}`;
      if (faltasKeys.has(k)) return { kind: "absent" };
      return { kind: "present" };
    },
    [faltasKeys],
  );

  const sections = useMemo((): Section[] => {
    const upcoming: InscricaoAulaItem[] = [];
    const past: InscricaoAulaItem[] = [];
    for (const row of inscricoes) {
      if (isPastEnrollment(row)) past.push(row);
      else upcoming.push(row);
    }
    upcoming.sort((a, b) => {
      const ta = classDateTimeSaoPaulo(a.data_aula, a.aulas?.horario || "00:00");
      const tb = classDateTimeSaoPaulo(b.data_aula, b.aulas?.horario || "00:00");
      return ta.getTime() - tb.getTime();
    });
    past.sort((a, b) => {
      const ta = classDateTimeSaoPaulo(a.data_aula, a.aulas?.horario || "00:00");
      const tb = classDateTimeSaoPaulo(b.data_aula, b.aulas?.horario || "00:00");
      return tb.getTime() - ta.getTime();
    });
    const out: Section[] = [];
    if (upcoming.length) out.push({ title: "Próximas aulas", data: upcoming });
    if (past.length) out.push({ title: "Histórico", data: past });
    return out;
  }, [inscricoes, isPastEnrollment]);

  const formatDate = (dateString: string) => {
    try {
      const [year, month, day] = dateString.split("-").map(Number);
      const date = new Date(year, month - 1, day);
      return format(date, "dd 'de' MMMM", { locale: ptBR });
    } catch {
      return dateString;
    }
  };

  const renderInscricao = ({ item }: { item: InscricaoAulaItem }) => {
    const past = isPastEnrollment(item);
    const att = past ? attendanceLabel(item) : null;

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() =>
          item.aulas?.id && router.push(`/(protected)/aulas/${item.aulas.id}`)
        }
      >
        <Text style={styles.cardTitle}>{item.aulas?.titulo}</Text>
        <View style={styles.cardInfo}>
          <View style={styles.infoRow}>
            <Calendar color="#6B7280" size={16} />
            <Text style={styles.infoText}>{formatDate(normalizeYmd(item.data_aula))}</Text>
          </View>
          <View style={styles.infoRow}>
            <Clock color="#6B7280" size={16} />
            <Text style={styles.infoText}>{item.aulas?.horario}</Text>
          </View>
          {item.aulas?.arenas && (
            <View style={styles.infoRow}>
              <MapPin color="#6B7280" size={16} />
              <Text style={styles.infoText}>
                {item.aulas.arenas.nome}
                {item.aulas.arenas.endereco_cidade &&
                  ` - ${item.aulas.arenas.endereco_cidade}`}
              </Text>
            </View>
          )}
          {item.aulas?.max_alunos ? (
            <View style={styles.infoRow}>
              <Users color="#6B7280" size={16} />
              <Text style={styles.infoText}>
                Máx. {item.aulas.max_alunos} alunos
              </Text>
            </View>
          ) : null}
          {past && att && (
            <View style={styles.infoRow}>
              {att.kind === "absent" ? (
                <XCircle color={tokens.colors.danger} size={16} />
              ) : (
                <CheckCircle2 color="#16A34A" size={16} />
              )}
              <Text style={styles.infoText}>
                {att.kind === "absent" ? "Falta registrada" : "Presença confirmada"}
              </Text>
            </View>
          )}
          {!past && (
            <View style={styles.actionsRow}>
              <TouchableOpacity
                style={[
                  styles.cancelButton,
                  { borderColor: tokens.colors.danger },
                  busyCancelId === item.id && { opacity: 0.6 },
                ]}
                onPress={() => handleCancel(item)}
                disabled={busyCancelId === item.id}
              >
                <Text
                  style={[styles.cancelButtonText, { color: tokens.colors.danger }]}
                >
                  Cancelar Aula
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const handleCancel = async (inscricao: InscricaoAulaItem) => {
    if (!user) return;
    if (isPastEnrollment(inscricao)) return;
    const clearClassReminder = () => {
      const aid = inscricao.aulas?.id;
      if (aid) {
        void cancelClassReminderForEnrollment(user.id, aid, normalizeYmd(inscricao.data_aula));
      }
    };
    try {
      setBusyCancelId(inscricao.id);
      const dateStr = inscricao.data_aula.includes("T")
        ? inscricao.data_aula.split("T")[0]
        : inscricao.data_aula;
      const timeStr = inscricao.aulas?.horario || "00:00";
      const classTime = classDateTimeSaoPaulo(dateStr, timeStr);
      const now = new Date();
      const diffMs = classTime.getTime() - now.getTime();
      const diffMin = Math.floor(diffMs / 60000);
      if (diffMin >= 0 && diffMin < 15) {
        Alert.alert(
          "Cancelamento indisponível",
          "Você só pode cancelar até 15 minutos antes do início da aula.",
        );
        setBusyCancelId(null);
        return;
      }

      const confirmed = await new Promise<boolean>((resolve) => {
        Alert.alert(
          "Cancelar Aula",
          "Tem certeza que deseja cancelar esta aula?",
          [
            { text: "Não", style: "cancel", onPress: () => resolve(false) },
            { text: "Sim", style: "destructive", onPress: () => resolve(true) },
          ],
        );
      });
      if (!confirmed) {
        setBusyCancelId(null);
        return;
      }

      const {
        data: existing,
      } = await supabase
        .from("inscricoes_aulas")
        .select("id")
        .eq("id", inscricao.id)
        .eq("user_id", user.id)
        .limit(1);

      const prev = inscricoes;
      setInscricoes((list) => list.filter((i) => i.id !== inscricao.id));

      if (!existing || existing.length === 0) {
        clearClassReminder();
        Alert.alert("Cancelado", "Sua inscrição foi cancelada.");
        setRefreshing(true);
        await loadInscricoes();
        setBusyCancelId(null);
        return;
      }

      try {
        const { error: rpcErr } = await (
          supabase as unknown as {
            rpc: (
              n: string,
              p: { inscricao_id: string },
            ) => Promise<{ error: { message: string } | null }>;
          }
        ).rpc("cancel_inscricao", { inscricao_id: inscricao.id });
        if (!rpcErr) {
          clearClassReminder();
          Alert.alert("Cancelado", "Sua inscrição foi cancelada.");
          setRefreshing(true);
          await loadInscricoes();
          setBusyCancelId(null);
          return;
        }
      } catch {
        /* fallback delete */
      }

      const {
        data: deletedRows,
        error,
        status,
        statusText,
      } = await supabase
        .from("inscricoes_aulas")
        .delete()
        .eq("id", inscricao.id)
        .eq("user_id", user.id)
        .select("id, aula_id, user_id, data_aula");
      if (error) {
        setInscricoes(prev);
        console.error("cancel:delete:error", {
          status,
          statusText,
          message: error?.message,
        });
        throw error;
      }

      void deletedRows;
      clearClassReminder();
      Alert.alert("Cancelado", "Sua inscrição foi cancelada.");
      setRefreshing(true);
      await loadInscricoes();
      setBusyCancelId(null);
    } catch (e: unknown) {
      const msg = e && typeof e === "object" && "message" in e ? String((e as { message: string }).message) : "Não foi possível cancelar a aula";
      Alert.alert("Erro", msg);
      setBusyCancelId(null);
    }
  };

  if (loading) {
    return (
      <SafeAreaView
        style={[styles.loadingContainer, { backgroundColor: tokens.colors.bg }]}
      >
        <Image
          source={require("../../../assets/splash-icon.png")}
          style={{ width: 100, height: 100, marginBottom: 16 }}
        />
        <ActivityIndicator size="large" color={tokens.colors.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: tokens.colors.bg }]}
    >
      <ScreenTitle title="Minhas Aulas" onBackPress={onBackPress} align="left" />

      {sections.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={[styles.emptyText, { color: tokens.colors.textMuted }]}>
            Você ainda não tem aulas agendadas
          </Text>
          <TouchableOpacity
            style={[
              styles.emptyButton,
              { backgroundColor: tokens.colors.primary },
            ]}
            onPress={() => router.push("/(tabs)/arenas")}
          >
            <Text style={[styles.emptyButtonText, { color: tokens.colors.bg }]}>
              Agendar Aula
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <SectionList
          sections={sections}
          renderItem={renderInscricao}
          keyExtractor={(item) => item.id}
          renderSectionHeader={({ section: { title } }) => (
            <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>
              {title}
            </Text>
          )}
          contentContainerStyle={styles.list}
          stickySectionHeadersEnabled={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
          }
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#FFFFFF",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
  },

  list: {
    padding: 20,
    paddingBottom: 40,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "700",
    marginBottom: 12,
    marginTop: 8,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 12,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "#E5E7EB",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
    marginBottom: 12,
  },
  cardInfo: {
    gap: 8,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  infoText: {
    fontSize: 14,
    color: "#6B7280",
    flex: 1,
  },
  actionsRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 12,
  },
  cancelButton: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  cancelButtonText: {
    fontSize: 13,
    fontWeight: "600",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 40,
  },
  emptyText: {
    fontSize: 16,
    color: "#6B7280",
    marginBottom: 24,
    textAlign: "center",
  },
  emptyButton: {
    backgroundColor: "#1E3A8A",
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 12,
  },
  emptyButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
});
