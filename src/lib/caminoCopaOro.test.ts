import { describe, expect, it } from 'vitest';
import { caminoACopaOro, comoSumar } from './caminoCopaOro';
import { PROGRAMAS, partidosDe, type Resultado } from './programaInterGen';

const programa = PROGRAMAS[2026];
const r = (match_code: string, home_goals: number, away_goals: number): Resultado =>
  ({ match_code, home_goals, away_goals, home_yellows: 0, away_yellows: 0, penalty_winner: null });
const con = (...rs: Resultado[]) => caminoACopaOro(programa, new Map(rs.map(x => [x.match_code, x])))!;

// Grupo A: P2 Croto–Centenario · P4 G16–Ebolo · P9 Croto–Ebolo · P10 Centenario–G16 · P15 Croto–G16 · P16 Ebolo–Centenario

describe('caminoACopaOro', () => {
  it('antes de empezar: todo abierto y con 7 puntos no dependemos de nadie', () => {
    const c = con();
    expect(c).toMatchObject({
      grupo: 'Grupo A', empezado: false, porJugar: 3, maximo: 9,
      top2: 'posible', cuarto: 'posible', puntosParaAsegurar: 7, terceros: [], definido: null,
    });
  });

  it('con dos victorias y los rivales repartiéndose puntos ya está asegurado', () => {
    const c = con(r('P4', 1, 3), r('P9', 0, 2), r('P2', 1, 0), r('P10', 0, 0));
    expect(c).toMatchObject({ pts: 6, porJugar: 1, top2: 'asegurado', cuarto: 'imposible', puntosParaAsegurar: 0 });
    // Solo el Grupo A tiene a todos sus equipos con partido jugado.
    expect(c.terceros.map(f => f.grupo)).toEqual(['A']);
  });

  it('con dos derrotas y dos rivales en 6 ya no se alcanzan los dos primeros', () => {
    const c = con(r('P4', 3, 0), r('P9', 2, 0), r('P2', 1, 0), r('P10', 0, 1));
    expect(c).toMatchObject({ pts: 0, maximo: 3, top2: 'imposible', cuarto: 'posible', puntosParaAsegurar: null });
  });

  it('si ni ganando todo alcanza para asegurar, lo dice', () => {
    // Perdimos con G16; Croto y G16 ganaron sus otros partidos: podemos llegar a 6 igual que ellos.
    const c = con(r('P4', 2, 0), r('P2', 1, 0), r('P10', 0, 1));
    expect(c).toMatchObject({ top2: 'posible', puntosParaAsegurar: null, maximo: 6 });
  });

  it('con el grupo cerrado usa el puesto real, con sus desempates', () => {
    const c = con(r('P2', 1, 0), r('P4', 0, 1), r('P9', 1, 0), r('P10', 0, 0), r('P15', 2, 0), r('P16', 3, 0));
    // Croto 9 · Ebolo 6 · G16 1 · Centenario 1
    expect(c).toMatchObject({ puesto: 2, pts: 6, porJugar: 0, top2: 'asegurado', cuarto: 'imposible', puntosParaAsegurar: 0, definido: null });
  });

  it('con todos los grupos cerrados dice a qué copa vamos', () => {
    const todos = partidosDe(programa).filter(p => p.local).map(p => r(p.codigo, p.visita === 'Real Ebolo' ? 0 : 1, p.visita === 'Real Ebolo' ? 1 : 0));
    expect(con(...todos).definido?.copa).toBe('oro');
    const perdiendo = partidosDe(programa).filter(p => p.local).map(p => r(p.codigo, p.local === 'Real Ebolo' ? 0 : 1, p.local === 'Real Ebolo' ? 3 : 0));
    expect(con(...perdiendo)).toMatchObject({ puesto: 4, cuarto: 'asegurado', definido: { copa: 'plata' } });
  });
});

describe('comoSumar', () => {
  it('traduce puntos a resultados', () => {
    expect(comoSumar(7, 3)).toBe('dos victorias y un empate');
    expect(comoSumar(3, 1)).toBe('una victoria');
    expect(comoSumar(1, 2)).toBe('un empate');
    expect(comoSumar(9, 3)).toBe('tres victorias');
    expect(comoSumar(4, 1)).toBe('');
  });
});
