import { describe, expect, it } from 'vitest';
import type { ExtrasT } from './extras';
import { armarWrapped } from './wrapped';
import type { DatosTemporada } from './temporada';

const partidos = ['2026-05-06', '2026-06-10', '2026-07-15', '2026-07-22'].map((f, i) => ({ id: `m${i}`, date: `${f}T01:00:00Z`, goles_a: null, goles_b: null, match_type: i < 3 ? '5vs5' : '7vs7' }));
const d: DatosTemporada = {
  partidos, armados: [], stats: [],
  mvps: [{ match_id: 'm0', player_id: 'a', vote_count: 3, week_date: '2026-05-11' }, { match_id: 'm1', player_id: 'b', vote_count: 1, week_date: '2026-06-15' }, { match_id: 'm3', player_id: 'a', vote_count: 2, week_date: '2026-07-27' }],
  jugadores: [{ id: 'a', name: 'Ana', position: 'Portero', forma: 3, defensa: 7, birth_date: '1985-07-13', match_role: 'captain' }, { id: 'b', name: 'Beto', forma: 4 }, { id: 'c', name: 'Cata' }],
  asistencia: ['a', 'b'].flatMap((j) => partidos.map((p) => ({ match_id: p.id, player_id: j, status: 'Voy', updated_at: null }))),
};
const x = (extra: Partial<ExtrasT> = {}): ExtrasT => ({ lesiones: [], eventos: [], ida: [], pagos: [], emitidos: [], torneo: null, ...extra });
const ver = (i: number, e = x()) => armarWrapped(d, d.jugadores[i], 2026, [], e);

describe('extras del wrapped', () => {
  it('Jugador de la Semana con sus fechas, y líder solo quien más veces lo fue', () => {
    const a = ver(0).extras;
    expect(a.semanas.map((s) => [s.semana, s.votos])).toEqual([['2026-05-11', 3], ['2026-07-27', 2]]);
    expect(a.semanasLider).toBe(true);
    expect(ver(1).extras).toMatchObject({ semanasLider: false });
    expect(ver(2).extras.semanas).toEqual([]);
  });

  it('cuenta la lesión por mes, y calla los momentos que caen dentro de ella', () => {
    const l = ver(0, x({ lesiones: [{ player_id: 'a', desde: '2026-05-10', hasta: '2026-07-14' }] })).extras.lesion;
    expect(l).toMatchObject({ activa: false });
    expect(l?.texto).toMatch(/^En mayo una lesión.*En julio volviste a la cancha/);
    const momentos = ver(0, x({ lesiones: [{ player_id: 'a', desde: '2026-05-01', hasta: '2026-07-14' }] })).cronica.momentos;
    expect(momentos.length).toBeGreaterThan(0);
    expect(momentos.every((m) => m.iso >= '2026-07-14')).toBe(true);
    expect(ver(1, x({ lesiones: [{ player_id: 'a', desde: '2026-05-10', hasta: null }] })).extras.lesion).toBeNull();
    expect(ver(0, x({ lesiones: [{ player_id: 'a', desde: '2024-05-10', hasta: '2024-06-01' }] })).extras.lesion).toBeNull();
  });

  it('una lesión que venía de antes del año no nombra el 1 de enero, y volver es el titular', () => {
    const w = ver(0, x({ lesiones: [{ player_id: 'a', desde: '2026-01-01', hasta: '2026-07-22' }] }));
    expect(w.extras.lesion?.texto).toMatch(/^Partiste el año con una lesión/);
    expect(w.cronica.titular).toBe('Casi un año fuera, y Ana volvió');
    expect(ver(0, x({ lesiones: [{ player_id: 'a', desde: '2026-01-01', hasta: null }] })).extras.lesion?.texto).toMatch(/todo el año/);
  });

  it('con lesión abierta la primera meta es recuperarse', () => {
    const w = ver(0, x({ lesiones: [{ player_id: 'a', desde: '2026-12-10', hasta: null }] }));
    expect(w.extras.lesion?.activa).toBe(true);
    expect(w.metas[0]).toMatch(/Recuperarte/);
  });

  it('la ficha solo dice lo bueno: ni atributos bajos ni cuotas pendientes', () => {
    const texto = (i: number) => ver(i, x({ pagos: ['a', 'b'].flatMap((id) => ['Pagado', 'Pagado', id === 'a' ? 'Pagado' : 'Pendiente'].map((status) => ({ player_id: id, status }))) })).extras.ficha.map((f) => `${f.etiqueta}: ${f.valor}`).join('|');
    expect(texto(0)).toMatch(/Capitanía.*defensa: 7 de 7.*3 cuotas.*Cumpleaños/);
    expect(texto(1)).not.toMatch(/: \d de 7|cuota|endiente/);
  });

  it('el torneo cuenta como cancha para quien no jugó en la semana', () => {
    const w = ver(2, x({ torneo: { convocados: [{ player_id: 'c', match_code: 'P16', status: 'va' }, { player_id: 'c', match_code: 'P4', status: 'no_va' }], goles: [{ player_id: 'c', match_code: 'P16', goals: 1 }], resultados: [] } }));
    expect(w.extras.torneo).toMatchObject({ partidos: 1, goles: 1 });
    expect(w.sello.nombre).toBe('Carta de torneo');
    expect(w.extras.torneo?.texto).toContain('Centenario FC');
  });
});
