import { describe, expect, it } from 'vitest';
import { NOMBRE_FICHA, preguntaDe } from './repaso';
import { PREGUNTAS } from './repasoPreguntas';
import { LECCIONES, estadosDe, type Pos } from './tactica';

/** En pantalla la cancha es más alta que ancha: x pesa 0,74 de y. */
const distancia = (a: Pos, b: Pos) => Math.hypot((a[0] - b[0]) * 0.74, a[1] - b[1]);

describe('pregunta de repaso', () => {
  it('hay una escrita para cada lección, y ninguna de más', () => {
    expect(Object.keys(PREGUNTAS).sort()).toEqual(LECCIONES.map((l) => l.id).sort());
  });

  it('pregunta por un compañero que de verdad se mueve, y la correcta es a donde llega', () => {
    const problemas: string[] = [];
    for (const leccion of LECCIONES) {
      const p = preguntaDe(leccion)!;
      const estados = estadosDe(leccion);
      expect(NOMBRE_FICHA[p.ficha], leccion.id).toBeDefined();
      expect(p.opciones, leccion.id).toHaveLength(3);
      const lugar = estados[p.tipo === 'mueve' ? p.paso + 1 : p.paso].pos[p.ficha];
      expect(p.opciones[p.correcta].pos, leccion.id).toEqual(lugar);
      if (p.tipo === 'mueve' && distancia(estados[p.paso].pos[p.ficha], lugar) < 7) problemas.push(`${leccion.id}: casi no se mueve`);
    }
    expect(problemas).toEqual([]);
  });

  it('las opciones se distinguen: separadas entre sí y sin tapar fichas', () => {
    const problemas: string[] = [];
    for (const leccion of LECCIONES) {
      const p = preguntaDe(leccion)!;
      const visibles = Object.entries(estadosDe(leccion)[p.paso].pos).filter(([f]) => p.tipo === 'mueve' || f !== p.ficha);
      p.opciones.forEach(({ pos }, i) => {
        if (pos[0] < 4 || pos[0] > 96 || pos[1] < 4 || pos[1] > 96) problemas.push(`${leccion.id}: ${pos} fuera`);
        p.opciones.slice(i + 1).forEach((otra) => {
          if (distancia(pos, otra.pos) < 10) problemas.push(`${leccion.id}: ${pos} y ${otra.pos} muy juntas`);
        });
        for (const [f, donde] of visibles) {
          if (distancia(pos, donde) < (i === p.correcta ? 4 : 6)) problemas.push(`${leccion.id}: ${i === p.correcta ? 'correcta' : 'mala'} ${pos} tapa a ${f} ${donde}`);
        }
      });
    }
    expect(problemas).toEqual([]);
  });

  it('la correcta no cae siempre en la misma letra', () => {
    const veces = [0, 0, 0];
    for (const l of LECCIONES) veces[preguntaDe(l)!.correcta]++;
    expect(Math.min(...veces)).toBeGreaterThan(LECCIONES.length / 5);
  });
});
