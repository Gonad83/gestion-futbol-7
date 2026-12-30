import { describe, expect, it } from 'vitest';
import { armarWrappedEquipo } from '../../lib/wrappedEquipo';
import { escenasEquipo } from './escenasEquipo';
import { DURACION } from './escenasVideo';

const escenas = (gente: number, cuantos: number) => {
  const jugadores = Array.from({ length: gente }, (_, i) => ({ id: `j${i}`, name: `Jugador${i}` }));
  const partidos = Array.from({ length: cuantos }, (_, i) => ({ id: `m${i}`, date: `2026-0${1 + i}-10T15:00:00Z`, goles_a: null, goles_b: null }));
  const w = armarWrappedEquipo({
    partidos, jugadores, stats: [],
    asistencia: partidos.flatMap((p, k) => jugadores.filter((_, i) => i <= k || i > 2).map((j) => ({ match_id: p.id, player_id: j.id, status: 'Voy', updated_at: null }))),
    armados: partidos.map((p) => ({ match_id: p.id, a: ['j0', 'j1'], b: [] })),
    mvps: [{ match_id: 'm0', player_id: 'j0' }],
  }, 2026)!;
  return escenasEquipo(w, 'FC');
};

describe('escenas del video del equipo', () => {
  it.each([[1, 1], [3, 5], [30, 8]])('con %i personas y %i partidos dura lo mismo que el audio', (g, p) => {
    const e = escenas(g, p);
    expect(e.reduce((s, x) => s + x.segundos, 0)).toBeCloseTo(DURACION);
    expect([e[0].id, e.at(-2)!.id, e.at(-1)!.id]).toEqual(['portada', 'plantel', 'cierre']);
    expect(e[0].caras!.lista.length).toBeLessThanOrEqual(24);
    for (const x of e) {
      expect(x.titulo).toBeTruthy();
      expect(x.numero).not.toBe(0);
      expect(x.fotos?.length ?? 0).toBeLessThanOrEqual(3);
    }
  });
});
