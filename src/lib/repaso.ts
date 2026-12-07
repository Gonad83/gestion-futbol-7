/**
 * Pregunta de repaso al final de cada lección: se congela la jugada y se
 * pregunta a dónde va (o dónde se para) un compañero, con tres lugares para
 * elegir en la cancha. Los textos están en repasoPreguntas.ts.
 */
import { PREGUNTAS } from './repasoPreguntas';
import { estadosDe, type Leccion, type Pos } from './tactica';

export interface Opcion {
  pos: Pos;
  /** Por qué es correcta o qué error hay en ella. */
  porque: string;
}

export interface Pregunta {
  /** 'mueve': a dónde va la ficha en este paso. 'ubica': dónde se para (la ficha no se ve hasta responder). */
  tipo: 'mueve' | 'ubica';
  /** La cancha se muestra como estaba antes de este paso. */
  paso: number;
  ficha: string;
  situacion: string;
  opciones: Opcion[];
  correcta: number;
}

/** Número estable a partir del id, para que la correcta no caiga siempre en la misma letra. */
function semilla(texto: string) {
  let h = 0;
  for (const c of texto) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h;
}

export const NOMBRE_FICHA: Record<string, string> = {
  AR: 'el arquero',
  LI: 'el lateral izquierdo', CT: 'el central', LD: 'el lateral derecho',
  MI: 'el medio izquierdo', MD: 'el medio derecho',
  DI: 'el defensa izquierdo', DD: 'el defensa derecho',
  VI: 'el volante izquierdo', MC: 'el medio centro', VD: 'el volante derecho',
  DC: 'el delantero',
};

export function preguntaDe(leccion: Leccion): Pregunta | null {
  const escrita = PREGUNTAS[leccion.id];
  if (!escrita) return null;
  const { tipo = 'mueve', paso, ficha, situacion, bien, mal } = escrita;
  const lugar = estadosDe(leccion)[tipo === 'mueve' ? paso + 1 : paso].pos[ficha];
  const correcta = semilla(leccion.id) % 3;
  const opciones: Opcion[] = mal.map(([x, y, porque]) => ({ pos: [x, y], porque }));
  opciones.splice(correcta, 0, { pos: lugar, porque: bien });
  return { tipo, paso, ficha, situacion, opciones, correcta };
}
