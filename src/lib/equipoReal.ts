/**
 * Pone a los jugadores del equipo en las fichas de la pizarra táctica: cada
 * uno en el puesto que tiene en su ficha, para que se vean en la cancha.
 */
import type { Formacion } from './tactica';

export interface JugadorReal {
  id: string;
  name: string;
  nickname?: string | null;
  position?: string | null;
  secondary_position?: string | null;
  rating?: number | null;
}

export interface NombreFicha {
  jugadorId: string;
  nombre: string;
  /** La ficha es del jugador que está mirando. */
  yo: boolean;
}

type Prueba = (posicion: string) => boolean;

const arquero: Prueba = (p) => /arquer|porter|arco/.test(p);
const central: Prueba = (p) => /central/.test(p);
const lateral: Prueba = (p) => /lateral/.test(p);
const defensa: Prueba = (p) => /defens/.test(p) && !/medio/.test(p);
const medio: Prueba = (p) => /medio|enganche|interior/.test(p);
const banda: Prueba = (p) => /volante|extremo/.test(p);
const delantero: Prueba = (p) => /delanter|punta|ariete/.test(p);
const izquierda: Prueba = (p) => /izq/.test(p);
const derecha: Prueba = (p) => /der/.test(p);
const y = (...pruebas: Prueba[]): Prueba => (p) => pruebas.every((f) => f(p));

/** Para cada ficha, quién la juega mejor: el primero de la lista es el ideal. */
const PREFERENCIAS: Record<Formacion, Record<string, Prueba[]>> = {
  '1321': {
    AR: [arquero],
    CT: [central, defensa, lateral, y(medio, (p) => /defens|mcd/.test(p))],
    LI: [y(lateral, izquierda), lateral, defensa, y(banda, izquierda)],
    LD: [y(lateral, derecha), lateral, defensa, y(banda, derecha)],
    MI: [y(banda, izquierda), medio, banda],
    MD: [y(banda, derecha), medio, banda],
    DC: [delantero, banda, medio],
  },
  '1231': {
    AR: [arquero],
    DI: [central, y(lateral, izquierda), lateral, defensa],
    DD: [central, y(lateral, derecha), lateral, defensa],
    VI: [y(banda, izquierda), banda, y(lateral, izquierda), medio],
    MC: [medio, banda],
    VD: [y(banda, derecha), banda, y(lateral, derecha), medio],
    DC: [delantero, banda, medio],
  },
};

/** Qué tan bien le queda la ficha: 0 es ideal; el puesto secundario cuenta medio punto menos. */
function encaje(jugador: JugadorReal, pruebas: Prueba[]): number {
  const primero = (posicion?: string | null) => {
    const p = (posicion ?? '').toLowerCase();
    return p ? pruebas.findIndex((f) => f(p)) : -1;
  };
  const principal = primero(jugador.position);
  if (principal >= 0) return principal;
  const secundario = primero(jugador.secondary_position);
  return secundario >= 0 ? secundario + 0.5 : Infinity;
}

/** Nombre corto para que quepa bajo la ficha: el apodo o el primer nombre. */
export function nombreCorto(jugador: Pick<JugadorReal, 'name' | 'nickname'>): string {
  const nombre = jugador.nickname?.trim() || jugador.name.trim().split(/\s+/)[0] || '';
  return nombre.length > 9 ? `${nombre.slice(0, 8)}…` : nombre;
}

/**
 * Arma el equipo en la formación: primero quien mira (si su puesto existe en
 * ella), después los que mejor encajan en cada ficha y, a igual encaje, los de
 * más estrellas. Las fichas sin especialista se llenan con los que sobran; el
 * arco, al final. Si no alcanzan los jugadores, quedan fichas sin nombre.
 */
export function equipoEnFichas(jugadores: JugadorReal[], formacion: Formacion, yoId?: string | null): Record<string, NombreFicha> {
  const preferencias = PREFERENCIAS[formacion];
  const fichas = Object.keys(preferencias);
  const asignado = new Map<string, JugadorReal>();
  const usados = new Set<string>();
  const poner = (ficha: string, j: JugadorReal) => {
    asignado.set(ficha, j);
    usados.add(j.id);
  };

  const yo = jugadores.find((j) => j.id === yoId);
  if (yo) {
    const suya = fichas
      .map((f) => ({ f, e: encaje(yo, preferencias[f]) }))
      .filter(({ e }) => e < Infinity)
      .sort((a, b) => a.e - b.e)[0];
    if (suya) poner(suya.f, yo);
  }

  const opciones = fichas.flatMap((f, orden) => jugadores.map((j) => ({ f, j, e: encaje(j, preferencias[f]), orden })))
    .filter(({ e }) => e < Infinity)
    .sort((a, b) => a.e - b.e || (b.j.rating ?? 0) - (a.j.rating ?? 0) || a.orden - b.orden || a.j.name.localeCompare(b.j.name));
  for (const { f, j } of opciones) if (!asignado.has(f) && !usados.has(j.id)) poner(f, j);

  const libres = jugadores.filter((j) => !usados.has(j.id)).sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
  for (const f of [...fichas.filter((x) => x !== 'AR'), 'AR']) {
    if (asignado.has(f)) continue;
    const j = libres.shift();
    if (!j) break;
    poner(f, j);
  }

  return Object.fromEntries([...asignado].map(([f, j]) => [f, { jugadorId: j.id, nombre: nombreCorto(j), yo: j.id === yoId }]));
}
