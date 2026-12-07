import { describe, expect, it } from 'vitest';
import { MAX_CHARLA, alternarLeccion, leccionesDeCharla, textoCharla } from './charla';
import { LECCIONES } from './tactica';

const [a, b, c, d] = LECCIONES.map((l) => l.id);

describe('charla previa', () => {
  it('lee las lecciones guardadas en su orden y se salta las que no existen', () => {
    expect(leccionesDeCharla([b, 'ya-no-existe', a, b]).map((l) => l.id)).toEqual([b, a]);
    expect(leccionesDeCharla([a, b, c, d])).toHaveLength(MAX_CHARLA);
  });

  it('sin charla (o sin la columna) no hay lecciones', () => {
    for (const vacio of [undefined, null, [], 'texto']) expect(leccionesDeCharla(vacio)).toEqual([]);
  });

  it('agrega, quita y no pasa del máximo', () => {
    expect(alternarLeccion([a], b)).toEqual([a, b]);
    expect(alternarLeccion([a, b], a)).toEqual([b]);
    expect(alternarLeccion([a, b, c], d)).toEqual([a, b, c]);
    expect(alternarLeccion([a, b, c], c)).toEqual([a, b]);
  });

  it('el mensaje lleva cuándo, dónde y el enlace de cada lección', () => {
    const texto = textoCharla({ date: '2026-12-20T20:00:00', location: 'Cancha 3' }, leccionesDeCharla([a, b]), 'https://miclubpro.cl');
    expect(texto).toContain('domingo 20 de diciembre, 20:00 · Cancha 3');
    expect(texto).toContain('estas 2 jugadas');
    expect(texto).toContain(`https://miclubpro.cl/tactica?l=${a}`);
    expect(texto).toContain(`https://miclubpro.cl/tactica?l=${b}`);
    expect(textoCharla({ date: '2026-12-20T20:00:00' }, leccionesDeCharla([a]), '')).toContain('Vean esta jugada');
  });
});
