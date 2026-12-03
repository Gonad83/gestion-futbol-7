/**
 * Pregunta de repaso al final de cada lección: se congela la jugada justo
 * antes del movimiento más importante de un compañero y se pregunta a dónde
 * tiene que ir, con tres lugares para elegir en la cancha. Si en la lección
 * nadie se mueve, se esconde una ficha y se pregunta dónde se para.
 */
import { esRival, estadosDe, type Leccion, type Pos } from './tactica';

export interface Pregunta {
  /** 'mueve': a dónde va la ficha en este paso. 'ubica': dónde se para (la ficha no se ve hasta responder). */
  tipo: 'mueve' | 'ubica';
  /** Paso cuyo movimiento se pregunta: la cancha se muestra como estaba antes. */
  paso: number;
  ficha: string;
  opciones: Pos[];
  correcta: number;
}

/** En pantalla la cancha es más alta que ancha: x pesa 0,74 de y. */
const distancia = (a: Pos, b: Pos) => Math.hypot((a[0] - b[0]) * 0.74, a[1] - b[1]);
const dentro = ([x, y]: Pos) => x >= 8 && x <= 92 && y >= 8 && y <= 92;
/** Separación mínima entre las tres opciones, para que se toquen sin dudas. */
export const SEPARACION = 13;

/** Número estable a partir del id, para que la pregunta sea siempre la misma. */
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

/** Dos lugares que podrían parecer correctos y no lo son, lejos de las fichas y entre sí. */
function engaños(origen: Pos, destino: Pos, ocupados: Pos[]): Pos[] | null {
  const [dx, dy] = [destino[0] - origen[0], destino[1] - origen[1]];
  const alrededor = [16, 22, 28, 34].flatMap((radio) => Array.from({ length: 16 }, (_, k): Pos => {
    const angulo = (k / 8) * Math.PI;
    return [destino[0] + (Math.cos(angulo) * radio) / 0.74, destino[1] + Math.sin(angulo) * radio];
  }));
  const candidatos: Pos[] = [
    // El lado contrario, ir al revés y salir en otra dirección.
    [100 - destino[0], destino[1]],
    [origen[0] - dx, origen[1] - dy],
    [origen[0] + dy * 0.8, origen[1] - dx * 0.8],
    [origen[0] - dy * 0.8, origen[1] + dx * 0.8],
    [destino[0], origen[1]],
    [origen[0], destino[1]],
    ...alrededor,
  ].map(([x, y]): Pos => [Math.round(x), Math.round(y)]);

  const elegidos: Pos[] = [];
  for (const c of candidatos) {
    if (!dentro(c)) continue;
    if ([destino, ...elegidos].some((p) => distancia(p, c) < SEPARACION)) continue;
    if (ocupados.some((p) => distancia(p, c) < 6)) continue;
    elegidos.push(c);
    if (elegidos.length === 2) return elegidos;
  }
  return null;
}

function armar(leccion: Leccion, tipo: Pregunta['tipo'], paso: number, ficha: string, destino: Pos, opciones: Pos[]): Pregunta {
  const correcta = semilla(leccion.id) % 3;
  const todas = [...opciones];
  todas.splice(correcta, 0, destino);
  return { tipo, paso, ficha, opciones: todas, correcta };
}

export function preguntaDe(leccion: Leccion): Pregunta | null {
  const estados = estadosDe(leccion);

  // Los movimientos de compañeros, del más importante al menos: los que la
  // lección resalta valen el doble (son los que explica).
  const movimientos = leccion.pasos.flatMap((paso, i) => Object.entries(paso.mueve ?? {})
    .filter(([ficha]) => !esRival(ficha) && NOMBRE_FICHA[ficha])
    .map(([ficha, destino]) => {
      const largo = distancia(estados[i].pos[ficha], destino);
      return { paso: i, ficha, destino, largo, valor: largo * (paso.resalta?.includes(ficha) ? 2 : 1) };
    }))
    .filter(({ largo }) => largo >= 6)
    .sort((a, b) => b.valor - a.valor);

  for (const { paso, ficha, destino } of movimientos) {
    const ocupados = [...Object.values(estados[paso].pos), ...Object.values(estados[paso + 1].pos)];
    const otros = engaños(estados[paso].pos[ficha], destino, ocupados);
    if (otros) return armar(leccion, 'mueve', paso, ficha, destino, otros);
  }

  // Nadie se mueve lo suficiente: se pregunta dónde se para una ficha, la
  // primera que la lección resalta o, si no, el medio y el central.
  const resaltadas = leccion.pasos.flatMap((p) => p.resalta ?? []);
  const fichas = [...resaltadas, 'MC', 'CT', 'MI', 'DC'].filter((f, i, l) => !esRival(f) && NOMBRE_FICHA[f] && f !== 'AR' && leccion.inicio[f] && l.indexOf(f) === i);
  for (const ficha of fichas) {
    const lugar = leccion.inicio[ficha];
    const ocupados = Object.entries(leccion.inicio).filter(([f]) => f !== ficha).map(([, p]) => p);
    const otros = engaños(lugar, lugar, ocupados);
    if (otros) return armar(leccion, 'ubica', 0, ficha, lugar, otros);
  }
  return null;
}
