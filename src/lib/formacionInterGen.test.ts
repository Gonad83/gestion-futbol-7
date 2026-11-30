import { describe, expect, it } from 'vitest';

import type { EstadoConvocatoria } from './convocatoria';
import { armarFormacion, cuposDe, limpiarTitulares, separarPlantel, textoFormacion, type Inscrito } from './formacionInterGen';

const j = (n: number, name: string, position: string | null, extra: Partial<Inscrito> = {}): Inscrito => ({
  id: `p${n}`, participanteId: `i${n}`, name, photo_url: null, pagado: true, position, rating: 4, invitado: false, ...extra,
});

const plantel: Inscrito[] = [
  j(1, 'Ana Arco', 'Arquero'),
  j(2, 'Beto Def', 'Defensa Central'),
  j(3, 'Caco Def', 'Lateral Derecho', { rating: 5 }),
  j(4, 'Dani Def', 'Defensa'),
  j(5, 'Edu Medio', 'Mediocampista'),
  j(6, 'Fito Medio', 'Volante'),
  j(7, 'Gabo Nueve', 'Delantero Centro (9)'),
  j(8, 'Hugo Nueve', 'Delantero', { rating: 6 }),
  j(9, 'Iván Moroso', 'Delantero', { pagado: false, rating: 7 }),
  j(10, 'Juan Fuera', 'Defensa', { rating: 7 }),
  j(11, 'Kike Invitado', 'Mediocampista', { id: 'inv:i11', invitado: true, rating: null }),
];
const respuestas = new Map<string, EstadoConvocatoria>([['p10', 'no_va'], ['p7', 'va']]);

describe('formación del Inter Generaciones', () => {
  it('solo deja entrar a los que pagaron y no avisaron que faltan', () => {
    const { disponibles, sinPagar, noPueden } = separarPlantel(plantel, respuestas);
    expect(sinPagar.map(x => x.name)).toEqual(['Iván Moroso']);
    expect(noPueden.map(x => x.name)).toEqual(['Juan Fuera']);
    expect(disponibles).toHaveLength(9);
    expect(disponibles.some(x => x.invitado)).toBe(true);
  });

  it('arma sola con cada uno en su puesto y prefiere a los confirmados', () => {
    const { disponibles } = separarPlantel(plantel, respuestas);
    const titulares = armarFormacion(disponibles, '3-2-1', respuestas);
    expect(titulares).toHaveLength(cuposDe('3-2-1'));
    expect(titulares[0]).toBe('i1');
    expect(new Set(titulares.slice(1, 4))).toEqual(new Set(['i2', 'i3', 'i4']));
    expect(new Set(titulares.slice(4, 6))).toEqual(new Set(['i5', 'i6']));
    // Gabo confirmó: va de titular aunque Hugo tenga más estrellas.
    expect(titulares[6]).toBe('i7');
    expect(titulares).not.toContain('i9');
    expect(titulares).not.toContain('i10');
  });

  it('llena los puestos sin especialista con los que sobran y deja vacío lo que falta', () => {
    const pocos = plantel.filter(x => ['i2', 'i5', 'i7', 'i8'].includes(x.participanteId));
    const titulares = armarFormacion(pocos, '2-3-1');
    expect(titulares.filter(Boolean)).toHaveLength(4);
    // Sin arquero inscrito, el arco es el último puesto que se llena.
    expect(titulares[0]).toBeNull();
  });

  it('saca de lo guardado a quien ya no puede estar', () => {
    const { disponibles } = separarPlantel(plantel, respuestas);
    expect(limpiarTitulares(['i1', 'i9', 'i2', 'i2', 'i10'], '3-2-1', disponibles)).toEqual(['i1', null, 'i2', null, null, null, null]);
  });

  it('arma el texto para WhatsApp con la cancha y la banca', () => {
    const { disponibles } = separarPlantel(plantel, respuestas);
    const texto = textoFormacion('G16 vs Real Ebolo', 'Viernes · 19:45', '3-2-1', armarFormacion(disponibles, '3-2-1', respuestas), disponibles);
    expect(texto).toContain('*Formación 3-2-1*');
    expect(texto).toContain('*Arco*\n• Ana Arco');
    expect(texto).toContain('*Ataque*\n• Gabo Nueve');
    expect(texto).toContain('*Banca (2)*\n- Hugo Nueve\n- Kike Invitado');
    expect(texto).not.toContain('Iván Moroso');
  });
});
