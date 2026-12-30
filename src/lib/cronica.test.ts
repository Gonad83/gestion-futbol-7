import { describe, expect, it } from 'vitest';
import { lineaDe } from './cronica';
import { armarWrapped } from './wrapped';
import type { DatosTemporada } from './temporada';

// 12 martes a las 21:00 de Chile: en UTC ya es miércoles.
const partidos = Array.from({ length: 12 }, (_, i) => ({ id: `m${i}`, date: new Date(Date.UTC(2026, 3, 8 + 7 * i, 1)).toISOString(), goles_a: null, goles_b: null }));
const nombres = ['Ana', 'beto', 'Cata', 'Dani', 'Eli', 'Fran', 'Gabi', 'Hugo'];
const d: DatosTemporada = {
  partidos, armados: [], stats: [], mvps: [{ match_id: 'm3', player_id: 'j1' }],
  jugadores: nombres.map((name, i) => ({ id: `j${i}`, name, position: ['Portero', 'Delantero Centro (9)', 'Lateral Derecho'][i % 3] })),
  // j0 juega los 12, j1 once, y así bajando.
  asistencia: nombres.flatMap((_, i) => partidos.slice(0, 12 - i).map((p) => ({ match_id: p.id, player_id: `j${i}`, status: 'Voy', updated_at: null }))),
};
const votos = [1, 2, 3].map(() => ({ match_id: 'm3', voted_player_id: 'j1' }));
const todos = d.jugadores.map((j) => armarWrapped(d, j, 2026, votos));

describe('crónica', () => {
  it('no repite sello ni titular dentro del equipo', () => {
    expect(new Set(todos.map((w) => w.sello.nombre)).size).toBe(nombres.length);
    expect(new Set(todos.map((w) => w.cronica.titular)).size).toBe(nombres.length);
  });

  it('dice "nadie más que tú" solo a quien le corresponde', () => {
    expect(todos.filter((w) => /Nadie se puso/.test(w.sello.texto)).map((w) => w.resumen.jugados)).toEqual([12]);
  });

  it('cuenta el partido más votado con la fecha de Chile y el apodo con mayúscula', () => {
    const beto = todos[1].cronica;
    expect(beto.estelar).toMatchObject({ votos: 3, mvp: true });
    expect(beto.titular).toMatch(/Beto/);
    expect(beto.momentos.find((m) => m.titulo === 'MVP del partido')?.fecha).toBe('28 de abril');
  });

  it('reconoce el puesto', () => {
    expect(['Portero', 'Defensa Central', 'Lateral Izquierdo', 'Medio Mixto (MC)', 'Medio Defensivo (MCD)', 'Enganche / 10 (MCO)', 'Delantero Centro (9)', 'Extremo Derecho', null].map(lineaDe))
      .toEqual(['arco', 'defensa', 'banda', 'medio', 'medio', 'medio', 'ataque', 'ataque', 'medio']);
  });
});
