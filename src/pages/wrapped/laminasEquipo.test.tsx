import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { armarWrappedEquipo } from '../../lib/wrappedEquipo';
import { armarLaminasEquipo } from './laminasEquipo';

vi.stubGlobal('matchMedia', () => ({ matches: true }));

describe('láminas del equipo', () => {
  it.each([1, 5, 18, 40])('con %i personas salen todas, y nada en cero', (gente) => {
    const jugadores = Array.from({ length: gente }, (_, i) => ({ id: `j${i}`, name: `Jugador${i}` }));
    const partidos = Array.from({ length: 6 }, (_, i) => ({ id: `m${i}`, date: `2026-0${1 + i}-10T15:00:00Z`, goles_a: null, goles_b: null }));
    const w = armarWrappedEquipo({
      partidos, jugadores, stats: [], mvps: [{ match_id: 'm0', player_id: 'j0' }],
      asistencia: partidos.flatMap((p, k) => jugadores.filter((_, i) => i <= k || i > 2).map((j) => ({ match_id: p.id, player_id: j.id, status: 'Voy', updated_at: null }))),
      armados: partidos.map((p) => ({ match_id: p.id, a: jugadores.slice(0, 4).map((j) => j.id), b: [] })),
    }, 2026)!;
    const l = armarLaminasEquipo(w, 'FC');
    const plantel = l.filter((x) => x.id.startsWith('plantel')).map((x) => renderToStaticMarkup(x.contenido)).join('');
    jugadores.forEach((j) => expect(plantel).toContain(`>${j.name}<`));
    expect(plantel).not.toMatch(/>0 | · 0 /);
    expect(l.filter((x) => x.id.startsWith('plantel')).length).toBeLessThanOrEqual(7);
    l.forEach((x) => expect(renderToStaticMarkup(x.contenido)).not.toMatch(/undefined|NaN/));
  });
});
