/**
 * Lógica alinhada à tela de agendamento (aulas recorrentes + data em America/Sao_Paulo).
 */
import { addDays, format, parse } from 'date-fns';
import type { SupabaseClient } from '@supabase/supabase-js';

const DAY_MAPPING: Record<string, number> = {
  domingo: 0,
  segunda: 1,
  terca: 2,
  quarta: 3,
  quinta: 4,
  sexta: 5,
  sabado: 6,
};

export function getTodaySaoPaulo(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

export function normalizeYmd(value: string): string {
  if (!value) return '';
  return value.includes('T') ? value.split('T')[0] : value;
}

/** Horário da aula interpretado em America/Sao_Paulo (mesmo critério de cancelamento). */
export function classDateTimeSaoPaulo(dataAula: string, horario: string): Date {
  const dateStr = normalizeYmd(dataAula);
  const parts = (horario || '').split(':');
  const hh = (parts[0] || '00').padStart(2, '0');
  const mm = (parts[1] || '00').padStart(2, '0');
  return new Date(`${dateStr}T${hh}:${mm}:00-03:00`);
}

export type UpcomingArenaClass = {
  id: string;
  titulo: string;
  horario: string;
  data: string;
  nivel: string | null;
  max_alunos: number | null;
  aulaOriginalId: string;
};

export async function fetchUpcomingClassesForArena(
  supabase: SupabaseClient,
  arenaId: string,
  options: { horizonDays?: number; limit?: number } = {},
): Promise<UpcomingArenaClass[]> {
  const horizonDays = options.horizonDays ?? 21;
  const limit = options.limit ?? 8;
  const todayStr = getTodaySaoPaulo();
  const endStr = format(
    addDays(parse(todayStr, 'yyyy-MM-dd', new Date()), horizonDays),
    'yyyy-MM-dd',
  );

  const { data: nonRec } = await supabase
    .from('aulas')
    .select('id, titulo, horario, data, nivel, max_alunos, is_recorrente')
    .eq('arena_id', arenaId)
    .eq('ativo', true)
    .eq('is_recorrente', false)
    .gte('data', todayStr)
    .lte('data', endStr)
    .order('data', { ascending: true });

  const { data: recurring } = await supabase
    .from('aulas')
    .select('id, titulo, horario, data, nivel, max_alunos, is_recorrente, dias_semana')
    .eq('arena_id', arenaId)
    .eq('ativo', true)
    .eq('is_recorrente', true);

  const results: UpcomingArenaClass[] = [];

  for (const row of nonRec || []) {
    results.push({
      id: row.id,
      titulo: row.titulo,
      horario: row.horario,
      data: normalizeYmd(row.data),
      nivel: row.nivel,
      max_alunos: row.max_alunos,
      aulaOriginalId: row.id,
    });
  }

  const start = parse(todayStr, 'yyyy-MM-dd', new Date());
  const now = new Date();
  const fifteenMinutesFromNow = new Date(now.getTime() + 15 * 60 * 1000);

  for (let i = 0; i < horizonDays; i++) {
    const d = addDays(start, i);
    const dateStr = format(d, 'yyyy-MM-dd');
    const dayOfWeek = d.getDay();
    const dayName = Object.keys(DAY_MAPPING).find((k) => DAY_MAPPING[k] === dayOfWeek);

    for (const a of recurring || []) {
      if (!Array.isArray(a.dias_semana) || !dayName || !a.dias_semana.includes(dayName)) {
        continue;
      }
      const [hh, mm] = String(a.horario || '').split(':');
      const classDateTime = new Date(d);
      classDateTime.setHours(parseInt(hh || '0', 10), parseInt(mm || '0', 10), 0, 0);
      const isToday = d.toDateString() === now.toDateString();
      if (isToday && classDateTime <= fifteenMinutesFromNow) {
        continue;
      }

      results.push({
        id: `${a.id}-${dateStr}`,
        titulo: a.titulo,
        horario: a.horario,
        data: dateStr,
        nivel: a.nivel,
        max_alunos: a.max_alunos,
        aulaOriginalId: a.id,
      });
    }
  }

  results.sort(
    (a, b) => a.data.localeCompare(b.data) || String(a.horario).localeCompare(String(b.horario)),
  );
  return results.slice(0, limit);
}

type AulaRow = {
  arena_id: string;
  data: string;
  horario: string;
  is_recorrente: boolean | null;
  dias_semana: string[] | null;
};

/** Próximos `horizonDays` dias: arenas com pelo menos uma ocorrência (não recorrente ou recorrente). */
export function computeArenaAvailability(
  rows: AulaRow[],
  horizonDays: number,
): { availableByArena: Set<string>; countsByArena: Record<string, number> } {
  const todayStr = getTodaySaoPaulo();
  const start = parse(todayStr, 'yyyy-MM-dd', new Date());
  const endStr = format(addDays(start, horizonDays - 1), 'yyyy-MM-dd');
  const set = new Set<string>();
  const counts: Record<string, number> = {};

  for (const row of rows) {
    if (!row.is_recorrente) {
      const d = normalizeYmd(row.data);
      if (d >= todayStr && d <= endStr) {
        set.add(row.arena_id);
        counts[row.arena_id] = (counts[row.arena_id] || 0) + 1;
      }
    }
  }

  const now = new Date();
  const fifteenMinutesFromNow = new Date(now.getTime() + 15 * 60 * 1000);

  for (const row of rows) {
    if (!row.is_recorrente || !Array.isArray(row.dias_semana)) continue;

    for (let i = 0; i < horizonDays; i++) {
      const d = addDays(start, i);
      const dayOfWeek = d.getDay();
      const dayName = Object.keys(DAY_MAPPING).find((k) => DAY_MAPPING[k] === dayOfWeek);
      if (!dayName || !row.dias_semana.includes(dayName)) continue;

      const [hh, mm] = String(row.horario || '').split(':');
      const classDateTime = new Date(d);
      classDateTime.setHours(parseInt(hh || '0', 10), parseInt(mm || '0', 10), 0, 0);
      const isToday = d.toDateString() === now.toDateString();
      if (isToday && classDateTime <= fifteenMinutesFromNow) {
        continue;
      }

      set.add(row.arena_id);
      counts[row.arena_id] = (counts[row.arena_id] || 0) + 1;
    }
  }

  return { availableByArena: set, countsByArena: counts };
}
