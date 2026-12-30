import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { DatosTemporada } from '../../lib/temporada';
import { armarWrapped } from '../../lib/wrapped';
import { laminasVideo } from './laminas';
import { segundosDe } from './mezcla';

vi.stubGlobal('matchMedia', () => ({ matches: true }));

const partidos = Array.from({ length: 10 }, (_, i) => ({ id: `m${i}`, date: `2026-0${1 + (i % 9)}-1${i}T15:00:00Z`, goles_a: null, goles_b: null }));
const laminas = (jugados: number, votos: number) => {
  const d: DatosTemporada = {
    partidos, armados: [], stats: [], jugadores: [{ id: 'a', name: 'Ana' }],
    mvps: jugados ? [{ match_id: 'm0', player_id: 'a', vote_count: 3, week_date: '2026-01-15' }] : [],
    asistencia: partidos.slice(0, jugados).map((p) => ({ match_id: p.id, player_id: 'a', status: 'Voy', updated_at: null })),
  };
  return laminasVideo(armarWrapped(d, d.jugadores[0], 2026, Array.from({ length: votos }, () => ({ match_id: 'm0', voted_player_id: 'a' }))), 'Ana', 'Ana', 'FC');
};

describe('láminas del video', () => {
  it.each([[0, 0], [1, 0], [10, 3]])('con %i partidos cuenta la historia completa, con tiempo para leer', (j, v) => {
    const l = laminas(j, v);
    expect([l[0].id, l[l.length - 1].id]).toEqual(['portada', 'final']);
    expect(l.some((x) => x.id === 'proximo')).toBe(true);
    for (const x of l) {
      expect(segundosDe(x)).toBeGreaterThanOrEqual(7);
      expect(renderToStaticMarkup(x.contenido)).not.toMatch(/undefined|NaN/);
    }
  });
});
