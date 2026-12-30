import { describe, expect, it } from 'vitest';
import type { ExtrasT } from './extras';
import type { DatosTemporada } from './temporada';
import { armarWrappedEquipo, filasEquipo } from './wrappedEquipo';

const voy = (m: string, ...js: string[]) => js.map((j) => ({ match_id: m, player_id: j, status: 'Voy', updated_at: null }));
const datos = (extra: Partial<DatosTemporada> = {}): DatosTemporada => ({
  partidos: [1, 2, 3, 4, 5].map((n) => ({ id: `m${n}`, date: `2026-0${n}-10T15:00:00Z`, goles_a: null, goles_b: null })),
  asistencia: [...voy('m1', 'j1', 'j2'), ...voy('m2', 'j1', 'j2'), ...voy('m3', 'j1', 'j2', 'j3', 'fantasma'), ...voy('m4', 'j1')],
  armados: [], stats: [], mvps: [],
  jugadores: [{ id: 'j1', name: 'Ana' }, { id: 'j2', name: 'beto' }, { id: 'j3', name: 'Cata' }, { id: 'j4', name: 'Dino' }],
  ...extra,
});
const extras = (x: Partial<ExtrasT> = {}): ExtrasT => ({ lesiones: [], eventos: [], ida: [], pagos: [], emitidos: [], torneo: null, ...x });

describe('armarWrappedEquipo', () => {
  it('cuenta solo los partidos en que hubo alguien, y solo a quien tiene ficha', () => {
    const w = armarWrappedEquipo(datos(), 2026)!;
    expect(w).toMatchObject({ partidos: 4, camisetas: 8, promedio: 2, mesTop: null, lleno: { cuantos: 3 }, racha: { largo: 4, personas: [{ nombre: 'Ana' }] } });
    expect(w.presentes.map((p) => [p.nombre, p.valor])).toEqual([['Ana', 4], ['Beto', 3], ['Cata', 1]]);
    expect(w.plantel.map((p) => p.nombre)).toEqual(['Ana', 'Beto', 'Cata']);
    expect(w.metas).toHaveLength(3);
  });

  it('un año sin partidos no tiene Wrapped', () => {
    expect(armarWrappedEquipo(datos(), 2025)).toBeNull();
    expect(armarWrappedEquipo(datos({ asistencia: [] }), 2026)).toBeNull();
  });

  it('la dupla sale del último armado de cada partido y exige haber jugado', () => {
    const lado = (m: string, a: string[]) => ({ match_id: m, a, b: [] });
    const armados = [lado('m1', ['j1', 'j3']), lado('m1', ['j1', 'j2']), lado('m2', ['j2', 'j1']), lado('m3', ['j1', 'j2']), lado('m4', ['j1', 'j2'])];
    expect(armarWrappedEquipo(datos({ armados }), 2026)!.dupla).toMatchObject({ a: { id: 'j1' }, b: { id: 'j2' }, veces: 3 });
    expect(armarWrappedEquipo(datos({ armados: armados.slice(0, 3) }), 2026)!.dupla).toBeNull();
  });

  it('quienes empatan comparten el primer lugar', () => {
    const mvp = (m: string, j: string) => ({ match_id: m, player_id: j });
    const voto = (m: string, j: string) => ({ match_id: m, voted_player_id: j });
    const w = armarWrappedEquipo(datos({ mvps: [mvp('m1', 'j1'), mvp('m2', 'j2'), mvp('m2', 'j2'), mvp('otro', 'j3')] }), 2026, [voto('m1', 'j1'), voto('otro', 'j1')])!;
    expect(w.figuras).toMatchObject({ veces: 1, personas: [{ id: 'j1' }, { id: 'j2' }] });
    expect(w.votos).toBe(1);
    expect(filasEquipo(w)).toContainEqual({ etiqueta: 'Más veces MVP', valor: 'Ana · Beto' });
  });

  it('lo que está en cero no aparece, y las lesiones no se cuentan', () => {
    const w = armarWrappedEquipo(datos(), 2026, [], extras({ lesiones: [{ player_id: 'j2', desde: '2026-02-01', hasta: null }] }))!;
    expect(w).toMatchObject({ goles: 0, goleadores: [], figuras: null, votados: [], juntas: null, torneo: null });
    expect(JSON.stringify(w)).not.toMatch(/lesi/i);
    expect(filasEquipo(w).map((f) => f.etiqueta)).not.toContain('Goles');
  });

  it('cada persona lleva sus números y las juntas a las que fue', () => {
    const w = armarWrappedEquipo(datos(), 2026, [{ match_id: 'm1', voted_player_id: 'j2' }], extras({
      eventos: [{ id: 'e1', date: '2026-05-30T15:00:00Z', event_type: 'Recreacional', description: 'Asado  final' }],
      ida: [{ match_id: 'e1', player_id: 'j1' }, { match_id: 'e1', player_id: 'j1' }],
    }))!;
    expect(w.plantel[0]).toMatchObject({ nombre: 'Ana', jugados: 4, racha: 4, juntas: 1, votos: 0, socio: null });
    expect(w.plantel[1]).toMatchObject({ nombre: 'Beto', jugados: 3, votos: 1, juntas: 0 });
    expect(w.juntas).toMatchObject({ cuantas: 1, personas: 1, lista: [{ nombre: 'Asado final' }] });
  });

  it('el torneo suma a quien solo jugó ahí', () => {
    const w = armarWrappedEquipo(datos(), 2026, [], extras({ torneo: {
      convocados: [{ player_id: 'j4', match_code: 'P4', status: 'va' }], goles: [],
      resultados: [{ match_code: 'P4', home_goals: 1, away_goals: 2, home_yellows: 0, away_yellows: 0, penalty_winner: null }],
    } }))!;
    expect(w.torneo).toMatchObject({ ganados: 1, favor: 2, convocados: 1, partidos: [{ rival: 'G16', estado: 'G' }] });
    expect(w.plantel.at(-1)).toMatchObject({ nombre: 'Dino', sello: 'Carta de torneo' });
  });
});
