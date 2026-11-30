import { describe, expect, it } from 'vitest';
import { fichaDeEquipo } from './fichaEquipoInterGen';
import { PROGRAMAS, calcularTorneo, partidosDe, type Resultado } from './programaInterGen';

const programa = PROGRAMAS[2026];
const r = (match_code: string, home_goals: number, away_goals: number, penalty_winner: Resultado['penalty_winner'] = null): Resultado =>
  ({ match_code, home_goals, away_goals, home_yellows: 0, away_yellows: 0, penalty_winner });
const ficha = (resultados: Map<string, Resultado>, equipo: string) =>
  fichaDeEquipo(programa, calcularTorneo(programa, resultados), resultados, equipo);

describe('fichaDeEquipo', () => {
  it('antes de jugarse lista sus tres partidos de grupo y marca el nuestro', () => {
    const f = ficha(new Map(), 'G16')!;
    expect(f.grupo).toBe('Grupo A');
    expect(f.aniosDespues).toBe(14);
    expect(f.partidos.map(p => [p.codigo, p.rival, p.hora, p.cancha, p.conNosotros])).toEqual([
      ['P4', 'Real Ebolo', '19:45', 2, true],
      ['P10', 'Centenario FC', '22:00', 2, false],
      ['P15', 'Deportes Croto', '10:30', 1, false],
    ]);
    expect(f.partidos.every(p => p.estado === undefined)).toBe(true);
  });

  it('muestra el marcador desde el lado del equipo de la ficha', () => {
    const resultados = new Map([['P4', r('P4', 1, 3)]]);
    const rival = ficha(resultados, 'G16')!;
    expect(rival.partidos[0]).toMatchObject({ favor: 1, contra: 3, estado: 'P' });
    expect(rival.fila).toMatchObject({ pj: 1, gf: 1, gc: 3, pts: 0 });
    const nosotros = ficha(resultados, 'Real Ebolo')!;
    expect(nosotros.partidos[0]).toMatchObject({ rival: 'G16', favor: 3, contra: 1, estado: 'G', conNosotros: false });
    expect(nosotros.aniosDespues).toBeNull();
  });

  it('suma los partidos de copa cuando se conoce el cruce, con penales incluidos', () => {
    const resultados = new Map(partidosDe(programa).filter(p => p.local).map(p => [p.codigo, r(p.codigo, 1, 0)]));
    const torneo = calcularTorneo(programa, resultados);
    const { local, visita } = torneo.cruces.Q1;
    expect(ficha(resultados, local!)!.partidos.at(-1)).toMatchObject({ codigo: 'Q1', copa: 'oro', llave: 'Q1', rival: visita });

    resultados.set('Q1', r('Q1', 1, 1, 'visita'));
    expect(ficha(resultados, local!)!.partidos.at(-1)).toMatchObject({ estado: 'P', penales: true });
    // El que pasa suma la semifinal, todavía sin rival.
    expect(ficha(resultados, visita!)!.partidos.at(-1)).toMatchObject({ codigo: 'S1', rival: undefined, rivalPendiente: 'Ganador Q2' });
  });

  it('no inventa ficha para un equipo que no está en el torneo', () => {
    expect(ficha(new Map(), 'Nadie FC')).toBeNull();
  });
});
