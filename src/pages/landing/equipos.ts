// Jugadores de ejemplo y reparto de la demo de la portada.
export type Posicion = 'ARQ' | 'DEF' | 'MED' | 'DEL';
export type Jugador = { n: string; p: Posicion; r: number };

export const JUGADORES: Jugador[] = [
  { n: 'Carlos Rojas', p: 'ARQ', r: 4 },
  { n: 'Gabriel Herrera', p: 'ARQ', r: 4 },
  { n: 'Diego García', p: 'DEF', r: 5 },
  { n: 'Andrés Bravo', p: 'DEF', r: 3 },
  { n: 'Nicolás Kramm', p: 'DEF', r: 4 },
  { n: 'Tomás Pizarro', p: 'DEF', r: 2 },
  { n: 'Marco Fuentes', p: 'MED', r: 5 },
  { n: 'Pablo Lagos', p: 'MED', r: 3 },
  { n: 'Walter Ríos', p: 'MED', r: 4 },
  { n: 'Sergio Muñoz', p: 'MED', r: 2 },
  { n: 'Rodrigo Vera', p: 'DEL', r: 5 },
  { n: 'Luis Barra', p: 'DEL', r: 3 },
  { n: 'Felipe Orellana', p: 'DEL', r: 4 },
  { n: 'Ignacio Soto', p: 'DEL', r: 2 },
];
export const POSICIONES: Posicion[] = ['ARQ', 'DEF', 'MED', 'DEL'];

export const iniciales = (n: string) => n.split(' ').map(p => p[0]).join('').slice(0, 2);
export const apellido = (n: string) => n.split(' ').slice(1).join(' ');
export const suma = (eq: Jugador[]) => eq.reduce((t, j) => t + j.r, 0);

// Reparte por posición (cada equipo con su arquero, defensas, etc.) y, dentro de
// cada posición, del mejor al más bajo hacia el equipo que va perdiendo en nivel.
export function armarEquipos(): [Jugador[], Jugador[]] {
  const a: Jugador[] = [];
  const b: Jugador[] = [];
  const tope = Math.ceil(JUGADORES.length / 2);
  const mezclados = JUGADORES.map(j => ({ j, azar: Math.random() })).sort((x, y) => x.azar - y.azar).map(x => x.j);
  const ordenados = mezclados.sort((x, y) => POSICIONES.indexOf(x.p) - POSICIONES.indexOf(y.p) || y.r - x.r);
  for (const j of ordenados) {
    const enPos = (eq: Jugador[]) => eq.filter(k => k.p === j.p).length;
    let destino: Jugador[];
    if (a.length >= tope) destino = b;
    else if (b.length >= tope) destino = a;
    else if (enPos(a) !== enPos(b)) destino = enPos(a) < enPos(b) ? a : b;
    else if (suma(a) !== suma(b)) destino = suma(a) < suma(b) ? a : b;
    else destino = Math.random() < 0.5 ? a : b;
    destino.push(j);
  }
  return [a, b];
}
