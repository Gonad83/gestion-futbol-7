import { describe, expect, it } from 'vitest';
import { SEPARACION, preguntaDe } from './repaso';
import { LECCIONES, estadosDe } from './tactica';

const distancia = (a: [number, number], b: [number, number]) => Math.hypot((a[0] - b[0]) * 0.74, a[1] - b[1]);

describe('pregunta de repaso', () => {
  it('cada lección tiene una, con tres lugares bien separados y uno correcto', () => {
    const sinPregunta: string[] = [];
    for (const leccion of LECCIONES) {
      const p = preguntaDe(leccion);
      if (!p) { sinPregunta.push(leccion.id); continue; }
      expect(p.opciones, leccion.id).toHaveLength(3);
      const estados = estadosDe(leccion);
      expect(p.opciones[p.correcta], leccion.id).toEqual(p.tipo === 'mueve' ? estados[p.paso + 1].pos[p.ficha] : leccion.inicio[p.ficha]);
      expect(p.ficha.startsWith('r'), leccion.id).toBe(false);
      for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) {
        expect(distancia(p.opciones[a], p.opciones[b]), `${leccion.id} ${a}-${b}`).toBeGreaterThanOrEqual(SEPARACION);
      }
    }
    expect(sinPregunta).toEqual([]);
    // Casi siempre se pregunta por un movimiento: esconder una ficha es el último recurso.
    expect(LECCIONES.filter((l) => preguntaDe(l)?.tipo === 'ubica').length).toBeLessThan(5);
  });

  it('siempre es la misma pregunta y la correcta no cae siempre en el mismo lugar', () => {
    const lugares = new Set(LECCIONES.map((l) => preguntaDe(l)?.correcta));
    expect(lugares.size).toBe(3);
    const pared = LECCIONES.find((l) => l.id === 'pared')!;
    expect(preguntaDe(pared)).toEqual(preguntaDe(pared));
  });
});
