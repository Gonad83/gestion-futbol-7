import { describe, expect, it } from 'vitest';
import type { DatosTemporada } from '../../lib/temporada';
import { armarWrapped } from '../../lib/wrapped';
import { DURACION, escenasDe } from './escenasVideo';

const partidos = Array.from({ length: 10 }, (_, i) => ({ id: `m${i}`, date: `2026-0${1 + (i % 9)}-1${i}T01:00:00Z`, goles_a: null, goles_b: null }));
const datos = (jugados: number): DatosTemporada => ({
  partidos, armados: [], stats: [], jugadores: [{ id: 'a', name: 'Ana' }],
  mvps: jugados ? [{ match_id: 'm0', player_id: 'a', vote_count: 3, week_date: '2026-01-15' }] : [],
  asistencia: partidos.slice(0, jugados).map((p) => ({ match_id: p.id, player_id: 'a', status: 'Voy', updated_at: null })),
});
const escenas = (jugados: number, votos = 0) => {
  const d = datos(jugados);
  return escenasDe(armarWrapped(d, d.jugadores[0], 2026, Array.from({ length: votos }, () => ({ match_id: 'm0', voted_player_id: 'a' }))), 'Ana', 'FC');
};

describe('escenas del video', () => {
  it.each([[0, 0], [1, 0], [10, 3]])('con %i partidos dura lo mismo que el audio y parte y termina igual', (j, v) => {
    const e = escenas(j, v);
    expect(e.reduce((s, x) => s + x.segundos, 0)).toBeCloseTo(DURACION);
    expect([e[0].id, e[e.length - 2].id, e[e.length - 1].id]).toEqual(['portada', 'sello', 'cierre']);
    expect(e.length).toBeLessThanOrEqual(7);
  });

  it('no muestra ceros ni escenas vacías', () => {
    expect(escenas(0).map((e) => e.id)).toEqual(['portada', 'sello', 'cierre']);
    for (const e of [...escenas(0), ...escenas(1), ...escenas(10, 3)]) {
      expect(e.numero).not.toBe(0);
      expect(e.titulo).toBeTruthy();
      e.cifras?.forEach((c) => expect(c.valor).not.toBe('0'));
    }
  });

  it('con mucho que contar, partidos y Jugador de la Semana no se pierden', () => {
    expect(escenas(10, 3).map((e) => e.id)).toEqual(expect.arrayContaining(['partidos', 'semana', 'votos']));
  });
});
