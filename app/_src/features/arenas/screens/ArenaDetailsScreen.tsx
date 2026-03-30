import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft, Globe, Instagram, MapPin, Phone } from 'lucide-react-native';
import { supabase } from '@/services/supabase/client';
import { Json } from '@/services/supabase/types';
import { fetchUpcomingClassesForArena, type UpcomingArenaClass } from '@/lib/aulasSchedule';
import { ArenaGallery } from '../components/ArenaGallery';
import { useTheme } from '@/ui/ThemeProvider';
import { ScreenTitle } from '@/components/ScreenTitle';

interface ArenaDetail {
  id: string;
  nome: string;
  descricao: string | null;
  endereco_rua: string | null;
  endereco_numero: string | null;
  endereco_bairro: string | null;
  endereco_cidade: string | null;
  endereco_cep: string | null;
  telefone: string | null;
  instagram: string | null;
  website: string | null;
  fotos: Json | null;
  horario_funcionamento: Json | null;
}

export default function ArenaDetailsScreen() {
  const router = useRouter();
  const { arenaId } = useLocalSearchParams<{ arenaId: string }>();
  const { tokens } = useTheme();

  const [arena, setArena] = useState<ArenaDetail | null>(null);
  const [classes, setClasses] = useState<UpcomingArenaClass[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (arenaId) {
      loadArena(arenaId as string);
      loadClasses(arenaId as string);
    }
  }, [arenaId]);

  const loadArena = async (id: string) => {
    setLoading(true);
    const { data, error } = await supabase
      .from('arenas')
      .select(
        'id, nome, descricao, endereco_rua, endereco_numero, endereco_bairro, endereco_cidade, endereco_cep, telefone, instagram, website, fotos, horario_funcionamento',
      )
      .eq('id', id)
      .single();
    if (!error && data) {
      setArena(data);
    }
    setLoading(false);
  };

  const loadClasses = async (id: string) => {
    const rows = await fetchUpcomingClassesForArena(supabase, id, { horizonDays: 21, limit: 6 });
    setClasses(rows);
  };

  const formattedAddress = useMemo(() => {
    if (!arena) return '';
    return [
      arena.endereco_rua && `${arena.endereco_rua} ${arena.endereco_numero ?? ''}`.trim(),
      arena.endereco_bairro,
      arena.endereco_cidade,
      arena.endereco_cep ? `CEP ${arena.endereco_cep}` : null,
    ]
      .filter(Boolean)
      .join(', ');
  }, [arena]);

  if (loading) {
    return (
      <SafeAreaView style={[styles.loadingContainer, { backgroundColor: tokens.colors.bg }] }>
        <Image source={require('../../../../../assets/splash-icon.png')} style={{ width: 100, height: 100, marginBottom: 16 }} />
        <ActivityIndicator size="large" color={tokens.colors.accent} />
      </SafeAreaView>
    );
  }

  if (!arena) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Text style={styles.errorText}>Arena não encontrada.</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <ScrollView style={[styles.container, { backgroundColor: tokens.colors.bg }]}>
      <Pressable style={styles.backButton} onPress={() => router.back()}>
        <ArrowLeft color={tokens.colors.textStrong} size={20} />
        <Text style={[styles.backButtonText, { color: tokens.colors.textStrong }]}>Voltar</Text>
      </Pressable>

      <ScreenTitle title={arena.nome} />
      <View style={styles.addressRow}>
        <MapPin size={16} color={tokens.colors.textMuted} />
        <Text style={[styles.address, { color: tokens.colors.textMuted }]}>{formattedAddress}</Text>
      </View>

      <ArenaGallery fotos={arena.fotos} />

      {arena.descricao && (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>Sobre a arena</Text>
          <Text style={[styles.sectionText, { color: tokens.colors.text }]}>{arena.descricao}</Text>
        </View>
      )}

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>Contato</Text>
        {arena.telefone && (
          <Pressable onPress={() => Linking.openURL(`tel:${arena.telefone}`)}>
            <View style={styles.contactRowWrap}>
              <Phone size={16} color={tokens.colors.textMuted} />
              <Text style={[styles.contactRow, { color: tokens.colors.text }]}>{arena.telefone}</Text>
            </View>
          </Pressable>
        )}
        {arena.instagram && (
          <Pressable onPress={() => Linking.openURL(`https://instagram.com/${(arena.instagram as string).replace('@', '')}`)}>
            <View style={styles.contactRowWrap}>
              <Instagram size={16} color={tokens.colors.textMuted} />
              <Text style={[styles.contactRow, { color: tokens.colors.text }]}>@{(arena.instagram as string).replace('@', '')}</Text>
            </View>
          </Pressable>
        )}
        {arena.website && (
          <Pressable onPress={() => Linking.openURL(arena.website as string)}>
            <View style={styles.contactRowWrap}>
              <Globe size={16} color={tokens.colors.textMuted} />
              <Text style={[styles.contactRow, { color: tokens.colors.text }]}>{arena.website as string}</Text>
            </View>
          </Pressable>
        )}
      </View>

      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: tokens.colors.textStrong }]}>Próximas aulas</Text>
        {classes.length === 0 ? (
          <Text style={[styles.emptyText, { color: tokens.colors.textMuted }]}>Nenhuma aula publicada para os próximos dias.</Text>
        ) : (
          classes.map((aula) => (
            <View key={aula.id} style={[styles.classCard, { borderColor: tokens.colors.stroke }]}>
              <Text style={[styles.classTitle, { color: tokens.colors.textStrong }]}>{aula.titulo}</Text>
              <Text style={[styles.classMeta, { color: tokens.colors.textMuted }]}>
                {formatDate(aula.data)} • {aula.horario}
              </Text>
              <Text style={[styles.classMeta, { color: tokens.colors.textMuted }]}>
                {aula.nivel ?? 'Nível livre'} • Máx. {aula.max_alunos ?? '—'} alunos
              </Text>
              <TouchableOpacity style={[styles.primaryButton, { backgroundColor: tokens.colors.primary }]} onPress={() => router.push(`/(protected)/aulas/agendar?arenaId=${arena.id}`)}>
                <Text style={[styles.primaryButtonText, { color: tokens.colors.bg }]}>Agendar aula</Text>
              </TouchableOpacity>
            </View>
          ))
        )}
      </View>

      <View style={{ height: 16 }} />
      <TouchableOpacity
        style={[styles.primaryButton, { backgroundColor: tokens.colors.primary, marginHorizontal: 4 }]}
        onPress={() => router.push({ pathname: '/(protected)/aulas/agendar', params: { arenaId: arena.id } })}
      >
        <Text style={[styles.primaryButtonText, { color: tokens.colors.bg }]}>Agendar Aula</Text>
      </TouchableOpacity>
      <View style={{ height: 24 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const formatDate = (date: string): string => {
  try {
    return new Date(`${date}T00:00:00`).toLocaleDateString('pt-BR', {
      day: '2-digit',
      month: 'short',
    });
  } catch {
    return date;
  }
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 16,
    backgroundColor: '#FFFFFF',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  errorText: {
    fontSize: 16,
    color: '#6B7280',
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  backButtonText: {
    color: '#111827',
    fontSize: 15,
  },
  address: {
    marginTop: 8,
    fontSize: 14,
    color: '#6B7280',
  },
  addressRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  section: {
    marginTop: 24,
    gap: 8,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
  },
  sectionText: {
    fontSize: 15,
    color: '#4B5563',
    lineHeight: 22,
  },
  contactRow: {
    fontSize: 15,
    color: '#4B5563',
    marginTop: 4,
  },
  contactRowWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  emptyText: {
    fontSize: 14,
    color: '#9CA3AF',
    marginTop: 8,
  },
  classCard: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 16,
    padding: 16,
    gap: 4,
  },
  primaryButton: {
    marginTop: 12,
    backgroundColor: '#1E3A8A',
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  classTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#111827',
  },
  classMeta: {
    fontSize: 13,
    color: '#6B7280',
  },
});


