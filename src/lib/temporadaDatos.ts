/**
 * Trae de una vez todo lo que necesitan los cálculos de temporada.ts y wrapped.ts.
 * Recibe el cliente de la base: lo usan la app (con la sesión del usuario) y la
 * función wrapped-anual (en el servidor), por eso los imports llevan extensión.
 */
import type { AsistenciaT, DatosTemporada, StatT } from './temporada.ts';
import type { ExtrasT } from './extras.ts';
import type { VotoT } from './wrapped.ts';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Base = { from: (tabla: string) => any };

// Partidos por consulta. La base entrega como máximo 1.000 filas por vez: con 25
// partidos caben hasta 40 respuestas en cada uno sin que se corte ninguna.
const LOTE = 25;

async function porLotes<T>(ids: string[], consulta: (lote: string[]) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>) {
  const lotes: string[][] = [];
  for (let i = 0; i < ids.length; i += LOTE) lotes.push(ids.slice(i, i + LOTE));
  const respuestas = await Promise.all(lotes.map((l) => consulta(l)));
  return respuestas.flatMap(({ data, error }) => {
    if (error) throw new Error(error.message);
    return data ?? [];
  });
}

/** Partidos deportivos ya jugados desde `desde` (ISO), con todo lo asociado. */
export async function cargarTemporada(supabase: Base, teamId: number, desde: string): Promise<DatosTemporada> {
  const [partidosRes, jugadoresRes] = await Promise.all([
    supabase.from('matches').select('id, date, goles_a, goles_b, match_type')
      .eq('team_id', teamId).eq('event_type', 'Deportivo').neq('status', 'Cancelado')
      .gte('date', desde).lt('date', new Date().toISOString()).order('date'),
    supabase.from('players').select('id, name, nickname, rating, created_at, status, position, photo_url, secondary_position, match_role, birth_date, forma, tecnica, vision, defensa, ataque').eq('team_id', teamId),
  ]);
  if (partidosRes.error) throw new Error(partidosRes.error.message);
  if (jugadoresRes.error) throw new Error(jugadoresRes.error.message);
  const partidos: DatosTemporada['partidos'] = partidosRes.data ?? [];
  const ids = partidos.map((p) => p.id);

  const [asistencia, equipos, stats, mvps] = await Promise.all([
    porLotes<AsistenciaT>(ids, (l) => supabase.from('attendance').select('match_id, player_id, status, updated_at').in('match_id', l)),
    porLotes<{ match_id: string; team_a: unknown; team_b: unknown }>(ids, (l) => supabase.from('generated_teams').select('match_id, team_a, team_b').in('match_id', l)),
    porLotes<StatT>(ids, (l) => supabase.from('match_player_stats').select('match_id, player_id, equipo, goles, asistencias').in('match_id', l)),
    porLotes<{ match_id: string; player_id: string | null; vote_count: number | null; week_date: string | null }>(ids, (l) => supabase.from('mvp_winners').select('match_id, player_id, vote_count, week_date').in('match_id', l)),
  ]);

  type Ficha = { id?: string; isGuest?: boolean };
  const soloIds = (lista: unknown) => (Array.isArray(lista) ? (lista as Ficha[]) : []).filter((j) => j?.id && !j.isGuest).map((j) => j.id!);

  return {
    partidos,
    jugadores: jugadoresRes.data ?? [],
    asistencia,
    armados: equipos.map((e) => ({ match_id: e.match_id, a: soloIds(e.team_a), b: soloIds(e.team_b) })),
    stats,
    mvps: mvps.filter((m) => m.player_id) as DatosTemporada['mvps'],
  };
}

/** Votos MVP de esos partidos: solo a quién fueron, nunca de quién. */
export function cargarVotos(supabase: Base, partidos: string[]): Promise<VotoT[]> {
  return porLotes<VotoT>(partidos, (l) => supabase.from('match_mvp_votes').select('match_id, voted_player_id').in('match_id', l));
}

/**
 * Lo demás que cuenta el Wrapped (ver extras.ts). Con la sesión de un jugador, las
 * lesiones que llegan son solo las suyas: así lo limita la base.
 */
export async function cargarExtras(supabase: Base, teamId: number, anio: number, d: DatosTemporada): Promise<ExtrasT> {
  const jugadores = d.jugadores.map((j) => j.id);
  const lista = async <T>(consulta: PromiseLike<{ data: T[] | null; error: { message: string } | null }>) => {
    const { data, error } = await consulta;
    if (error) throw new Error(error.message);
    return data ?? [];
  };
  const [lesiones, eventos, pagos, emitidos, ediciones, resultados] = await Promise.all([
    porLotes<ExtrasT['lesiones'][number]>(jugadores, (l) => supabase.from('lesiones').select('player_id, desde, hasta').in('player_id', l)),
    lista<ExtrasT['eventos'][number]>(supabase.from('matches').select('id, date, event_type, description').eq('team_id', teamId).neq('event_type', 'Deportivo').neq('status', 'Cancelado')
      .gte('date', new Date(anio, 0, 1).toISOString()).lt('date', new Date(Math.min(Date.now(), new Date(anio + 1, 0, 1).getTime())).toISOString())),
    porLotes<ExtrasT['pagos'][number]>(jugadores, (l) => supabase.from('payments').select('player_id, status').eq('year', anio).in('player_id', l)),
    porLotes<ExtrasT['emitidos'][number]>(d.partidos.map((p) => p.id), (l) => supabase.from('match_mvp_votes').select('voter_player_id').in('match_id', l)),
    lista<{ id: string }>(supabase.from('intergen_editions').select('id').eq('team_id', teamId).eq('year', anio)),
    lista<NonNullable<ExtrasT['torneo']>['resultados'][number]>(supabase.from('intergen_results').select('match_code, home_goals, away_goals, home_yellows, away_yellows, penalty_winner').eq('team_id', teamId).eq('year', anio)),
  ]);
  const ida = await porLotes<ExtrasT['ida'][number]>(eventos.map((e) => e.id), (l) => supabase.from('attendance').select('match_id, player_id').eq('status', 'Voy').in('match_id', l));

  const edicion = ediciones[0]?.id;
  if (!edicion) return { lesiones, eventos, ida, pagos, emitidos, torneo: null };
  const [convocados, goles, inscritos] = await Promise.all([
    lista<{ player_id: string | null; match_code: string; status: string }>(supabase.from('intergen_callups').select('player_id, match_code, status').eq('edition_id', edicion)),
    lista<{ participant_id: string; match_code: string; goals: number }>(supabase.from('intergen_goals').select('participant_id, match_code, goals').eq('edition_id', edicion)),
    lista<{ id: string; player_id: string | null }>(supabase.from('intergen_participants').select('id, player_id').eq('edition_id', edicion)),
  ]);
  const fichaDe = new Map(inscritos.map((i) => [i.id, i.player_id]));
  return {
    lesiones, eventos, ida, pagos, emitidos,
    torneo: {
      resultados,
      convocados: convocados.flatMap((c) => (c.player_id ? [{ ...c, player_id: c.player_id }] : [])),
      goles: goles.flatMap((g) => { const id = fichaDe.get(g.participant_id); return id ? [{ player_id: id, match_code: g.match_code, goals: g.goals }] : []; }),
    },
  };
}
