import { describe, expect, it } from 'vitest';
import { anioWrapped, armarWrapped, enTemporadaDeWrapped } from './wrapped';
import type { DatosTemporada } from './temporada';

const voy = (m: string, j: string) => ({ match_id: m, player_id: j, status: 'Voy', updated_at: null });
const datos = (extra: Partial<DatosTemporada> = {}): DatosTemporada => ({
  partidos: [1, 2, 3, 4].map((n) => ({ id: `m${n}`, date: `2026-0${n}-10T15:00:00Z`, goles_a: 3, goles_b: 1 })),
  asistencia: [voy('m1', 'j1'), voy('m2', 'j1'), voy('m4', 'j1'), voy('m1', 'j2'), voy('m3', 'j2')],
  armados: [], stats: [], mvps: [],
  jugadores: [{ id: 'j1', name: 'Ana' }, { id: 'j2', name: 'Beto' }, { id: 'j3', name: 'Cata' }],
  ...extra,
});

describe('año del wrapped', () => {
  it('en diciembre es el año en curso y en enero el que terminó', () => {
    expect(anioWrapped(new Date(2026, 11, 1))).toBe(2026);
    expect(anioWrapped(new Date(2027, 0, 5))).toBe(2026);
    expect(enTemporadaDeWrapped(new Date(2027, 0, 31))).toBe(true);
    expect(enTemporadaDeWrapped(new Date(2027, 1, 1))).toBe(false);
  });
});

describe('armarWrapped', () => {
  it('cuenta partido a partido y por mes igual que el resumen', () => {
    const d = datos();
    const w = armarWrapped(d, d.jugadores[0], 2026);
    expect(w.partidos.map((p) => p.jugo)).toEqual([true, true, false, true]);
    expect(w.porMes.reduce((a, b) => a + b, 0)).toBe(w.resumen.jugados);
    expect(w.puestoJugados).toBe(1);
  });

  it('el goleador del equipo recibe su sello y una meta más alta', () => {
    const d = datos({ stats: [
      { match_id: 'm1', player_id: 'j1', equipo: 'A', goles: 4, asistencias: 0 },
      { match_id: 'm1', player_id: 'j2', equipo: 'B', goles: 1, asistencias: 0 },
    ] });
    const w = armarWrapped(d, d.jugadores[0], 2026);
    expect(w).toMatchObject({ puestoGoles: 1, puestoAsistencias: null, sello: { nombre: 'Olfato de gol' } });
    expect(w.metas).toContain('Llegar a los 5 goles');
  });

  it('sin goles anotados en el equipo no propone meta de gol, y al arquero tampoco', () => {
    const d = datos();
    expect(armarWrapped(d, d.jugadores[0], 2026).metas.join()).not.toMatch(/gol/);
    const conGoles = datos({ stats: [{ match_id: 'm1', player_id: 'j1', equipo: 'A', goles: 1, asistencias: 0 }] });
    expect(armarWrapped(conGoles, conGoles.jugadores[1], 2026).metas).toContain('Gritar tu primer gol del año');
    expect(armarWrapped(conGoles, { ...conGoles.jugadores[1], position: 'Portero' }, 2026).metas.join()).not.toMatch(/gol/);
  });

  it('quien no jugó igual recibe un mensaje y metas', () => {
    const d = datos();
    const w = armarWrapped(d, d.jugadores[2], 2026);
    expect(w).toMatchObject({ puestoJugados: null, sello: { nombre: 'Fichaje pendiente' } });
    expect(w.metas).toHaveLength(3);
  });
});
