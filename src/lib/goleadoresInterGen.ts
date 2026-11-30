/** Goleadores del equipo en el Inter Generaciones: quién hizo los goles de cada partido nuestro. */

import type { Inscrito } from './formacionInterGen';

/** Goles de un partido: inscripción (intergen_participants.id) → cuántos hizo. */
export type GolesPartido = Map<string, number>;
export type Goleador = { jugador: Inscrito; goles: number; partidos: number };

export const totalDe = (goles: GolesPartido | undefined) => [...(goles?.values() ?? [])].reduce((s, n) => s + n, 0);

/** Tabla de goleadores: más goles primero; con los mismos, el que los hizo en menos partidos. */
export function tablaGoleadores(plantel: Inscrito[], porPartido: Map<string, GolesPartido>): Goleador[] {
  const suma = new Map<string, { goles: number; partidos: number }>();
  for (const goles of porPartido.values()) {
    for (const [id, n] of goles) {
      if (n <= 0) continue;
      const s = suma.get(id) ?? { goles: 0, partidos: 0 };
      suma.set(id, { goles: s.goles + n, partidos: s.partidos + 1 });
    }
  }
  return plantel
    .filter(j => suma.has(j.participanteId))
    .map(j => ({ jugador: j, ...suma.get(j.participanteId)! }))
    .sort((a, b) => b.goles - a.goles || a.partidos - b.partidos || a.jugador.name.localeCompare(b.jugador.name));
}

/** Los que anotaron en un partido, en una línea: "Pedro ×2 · Juan". */
export function resumenGoles(plantel: Inscrito[], goles: GolesPartido | undefined): string {
  if (!goles) return '';
  return plantel
    .filter(j => (goles.get(j.participanteId) ?? 0) > 0)
    .sort((a, b) => goles.get(b.participanteId)! - goles.get(a.participanteId)! || a.name.localeCompare(b.name))
    .map(j => { const n = goles.get(j.participanteId)!; return n > 1 ? `${j.name} ×${n}` : j.name; })
    .join(' · ');
}
