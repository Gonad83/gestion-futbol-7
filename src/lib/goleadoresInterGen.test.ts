import { describe, expect, it } from 'vitest';
import { resumenGoles, tablaGoleadores, totalDe, type GolesPartido } from './goleadoresInterGen';
import type { Inscrito } from './formacionInterGen';

const j = (id: string, name: string): Inscrito => ({
  id, name, photo_url: null, participanteId: `p-${id}`, pagado: true, position: null, rating: null, invitado: false,
});
const plantel = [j('1', 'Ana'), j('2', 'Beto'), j('3', 'Caco'), j('4', 'Dani')];
const goles = (...pares: [string, number][]): GolesPartido => new Map(pares);

describe('tablaGoleadores', () => {
  it('suma los goles de todos los partidos y deja fuera a quien no anotó', () => {
    const tabla = tablaGoleadores(plantel, new Map([
      ['P4', goles(['p-1', 2], ['p-2', 1])],
      ['P9', goles(['p-2', 2])],
    ]));
    expect(tabla.map(g => [g.jugador.name, g.goles, g.partidos])).toEqual([['Beto', 3, 2], ['Ana', 2, 1]]);
  });

  it('con los mismos goles va primero quien los hizo en menos partidos', () => {
    const tabla = tablaGoleadores(plantel, new Map([
      ['P4', goles(['p-3', 1], ['p-4', 2])],
      ['P9', goles(['p-3', 1])],
    ]));
    expect(tabla.map(g => g.jugador.name)).toEqual(['Dani', 'Caco']);
  });

  it('ignora goles de inscripciones que ya no están en el plantel', () => {
    expect(tablaGoleadores(plantel, new Map([['P4', goles(['p-99', 3])]]))).toEqual([]);
  });
});

describe('resumenGoles y totalDe', () => {
  it('lista a los que anotaron, con el doblete marcado', () => {
    const g = goles(['p-2', 1], ['p-1', 2]);
    expect(resumenGoles(plantel, g)).toBe('Ana ×2 · Beto');
    expect(totalDe(g)).toBe(3);
  });

  it('sin goles anotados no dice nada', () => {
    expect(resumenGoles(plantel, undefined)).toBe('');
    expect(totalDe(undefined)).toBe(0);
  });
});
