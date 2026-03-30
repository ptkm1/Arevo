import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/services/supabase/client';
import { Json } from '@/services/supabase/types';
import { ArenaCard } from '../components/ArenaCard';
import { useTheme } from '@/ui/ThemeProvider';
import { ScreenTitle } from '@/components/ScreenTitle';
import { computeArenaAvailability } from '@/lib/aulasSchedule';

interface ArenaListItem {
  id: string;
  nome: string;
  endereco_bairro: string | null;
  endereco_cidade: string | null;
  descricao: string | null;
  fotos: Json | null;
}

export default function ArenasScreen() {
  const router = useRouter();
  const { tokens } = useTheme();
  const [arenas, setArenas] = useState<ArenaListItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [availableByArena, setAvailableByArena] = useState<Set<string>>(new Set());
  const [countsByArena, setCountsByArena] = useState<Record<string, number>>({});

  const loadArenas = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('arenas')
      .select('id, nome, endereco_bairro, endereco_cidade, descricao, fotos')
      .eq('ativo', true)
      .order('nome', { ascending: true });
    if (!error && data) {
      setArenas(data);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadArenas();
  }, [loadArenas]);

  useEffect(() => {
    const loadAvailability = async () => {
      const { data } = await supabase
        .from('aulas')
        .select('arena_id, data, is_recorrente, dias_semana, horario')
        .eq('ativo', true);
      const { availableByArena: availableSet, countsByArena: counts } = computeArenaAvailability(
        (data || []) as {
          arena_id: string;
          data: string;
          horario: string;
          is_recorrente: boolean | null;
          dias_semana: string[] | null;
        }[],
        14,
      );
      setAvailableByArena(availableSet);
      setCountsByArena(counts);
    };
    loadAvailability();
  }, []);

  const filtered = useMemo(() => {
    const normalized = search.toLowerCase();
    if (!normalized) return arenas;
    return arenas.filter((arena) =>
      [arena.nome, arena.endereco_bairro, arena.endereco_cidade]
        .filter(Boolean)
        .some((value) => value?.toLowerCase().includes(normalized)),
    );
  }, [arenas, search]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tokens.colors.bg }}>
      <ScreenTitle title="Buscar Arenas" subtitle="Descubra quadras em todo o Brasil" />

      <View style={[styles.container]}>
      <View style={[styles.searchInputWrapper, { borderColor: tokens.colors.stroke, backgroundColor: tokens.colors.bgSoft }]}>
        <Search color={tokens.colors.textMuted} size={16} />
        <TextInput
          style={[styles.searchInput, { color: tokens.colors.textStrong }]}
          placeholder="Buscar por nome, bairro ou cidade"
          placeholderTextColor={tokens.colors.textMuted}
          value={search}
          onChangeText={setSearch}
        />
      </View>

      {loading ? (
        <ActivityIndicator size="large" color={tokens.colors.accent} style={{ marginTop: 40 }} />
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <ArenaCard
              {...item}
              hasAvailability={availableByArena.has(item.id)}
              availabilityCount={countsByArena[item.id] || 0}
              onPress={(id) => router.push({ pathname: '/(protected)/arena/[id]', params: { id } })}
            />
          )}
          contentContainerStyle={styles.listContent}
          ItemSeparatorComponent={() => <View style={{ height: 16 }} />}
        />
      )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 24,
  },
  searchInputWrapper: {
    marginTop: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 16,
    height: 50,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
  },
  listContent: {
    marginTop: 24,
    paddingBottom: 24,
  },
});


