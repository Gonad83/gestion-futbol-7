/** Formación de un partido del Inter Generaciones: solo entran los que tienen la cuota pagada. */

import type { EstadoConvocatoria, JugadorPlantel } from './convocatoria';
import { isDef, isFwd, isGK, isMid } from '../pages/arena/alineacion';

/** Un inscrito en la edición: de la plantilla o invitado de fuera. */
export type Inscrito = JugadorPlantel & {
  /** Id de la inscripción (intergen_participants.id): es lo que se guarda en la formación. */
  participanteId: string;
  pagado: boolean;
  position: string | null;
  rating: number | null;
  invitado: boolean;
};

/** Los invitados no tienen ficha en la plantilla: su id es este prefijo más el de la inscripción. */
export const PREFIJO_INVITADO = 'inv:';

/** El torneo es 7 contra 7: arquero y seis de campo. */
export const FORMACIONES = ['3-2-1', '2-3-1', '3-1-2', '2-2-2'];
export const FORMACION_INICIAL = FORMACIONES[0];

/** Titulares en orden de cancha (arquero, defensas, medios, delanteros); null = puesto vacío. */
export type Titulares = (string | null)[];
export type FormacionGuardada = { formation: string; starters: Titulares };

/** Jugadores por línea, con el arquero primero: '3-2-1' → [1, 3, 2, 1]. */
export const lineasDe = (formacion: string) => [1, ...formacion.split('-').map(Number)];
export const cuposDe = (formacion: string) => lineasDe(formacion).reduce((s, n) => s + n, 0);

/**
 * Quiénes pueden entrar a la formación de un partido: los que pagaron la cuota,
 * menos los que avisaron que no pueden o no llegaron. El resto se cuenta aparte
 * para explicar por qué no aparece.
 */
export function separarPlantel(plantel: Inscrito[], respuestas: Map<string, EstadoConvocatoria>) {
  const disponibles: Inscrito[] = [];
  const sinPagar: Inscrito[] = [];
  const noPueden: Inscrito[] = [];
  for (const j of plantel) {
    const r = respuestas.get(j.id);
    if (!j.pagado) sinPagar.push(j);
    else if (r === 'no_va' || r === 'no_llego') noPueden.push(j);
    else disponibles.push(j);
  }
  return { disponibles, sinPagar, noPueden };
}

/**
 * Arma la formación sola: primero los confirmados, después por estrellas, cada
 * uno en su puesto. Los puestos que quedan sin especialista se llenan con los
 * que sobran.
 */
export function armarFormacion(disponibles: Inscrito[], formacion: string, respuestas: Map<string, EstadoConvocatoria> = new Map()): Titulares {
  const va = (j: Inscrito) => (respuestas.get(j.id) === 'va' ? 1 : 0);
  const orden = [...disponibles].sort((a, b) => va(b) - va(a) || (b.rating ?? 0) - (a.rating ?? 0) || a.name.localeCompare(b.name));
  const usados = new Set<string>();
  const pruebas = [isGK, isDef, isMid, isFwd];

  const titulares: Titulares = lineasDe(formacion).flatMap((cupos, linea) => {
    const delPuesto = orden.filter(j => !usados.has(j.participanteId) && pruebas[linea]?.(j)).slice(0, cupos);
    delPuesto.forEach(j => usados.add(j.participanteId));
    return Array.from({ length: cupos }, (_, i) => delPuesto[i]?.participanteId ?? null);
  });

  // Arquero al final: nadie de campo va al arco si queda otro puesto por llenar.
  const libres = orden.filter(j => !usados.has(j.participanteId));
  const huecos = titulares.map((t, i) => (t === null ? i : -1)).filter(i => i >= 0).sort((a, b) => (a === 0 ? 1 : b === 0 ? -1 : a - b));
  for (const i of huecos) {
    const j = libres.shift();
    if (!j) break;
    titulares[i] = j.participanteId;
  }
  return titulares;
}

/** Ajusta lo guardado a la formación y a quienes siguen disponibles (alguien pudo bajarse o quedar sin pagar). */
export function limpiarTitulares(titulares: Titulares, formacion: string, disponibles: Inscrito[]): Titulares {
  const validos = new Set(disponibles.map(j => j.participanteId));
  const vistos = new Set<string>();
  return Array.from({ length: cuposDe(formacion) }, (_, i) => {
    const id = titulares[i] ?? null;
    if (!id || !validos.has(id) || vistos.has(id)) return null;
    vistos.add(id);
    return id;
  });
}

/** Texto de la formación para pegar en WhatsApp. */
export function textoFormacion(titulo: string, cuando: string, formacion: string, titulares: Titulares, disponibles: Inscrito[]) {
  const porId = new Map(disponibles.map(j => [j.participanteId, j]));
  const nombre = (id: string | null) => (id && porId.get(id)?.name) || '—';
  const rotulos = ['🧤 *Arco*', '🛡️ *Defensa*', '⚙️ *Medio*', '🎯 *Ataque*'];
  const lineas = [`⚽ *${titulo}*`, `🗓️ ${cuando}`, `📋 *Formación ${formacion}*`];
  let desde = 0;
  lineasDe(formacion).forEach((cupos, i) => {
    lineas.push('', rotulos[i] ?? '*Línea*', ...titulares.slice(desde, desde + cupos).map(id => `• ${nombre(id)}`));
    desde += cupos;
  });
  const enCancha = new Set(titulares.filter(Boolean));
  const banca = disponibles.filter(j => !enCancha.has(j.participanteId));
  if (banca.length) lineas.push('', `🔄 *Banca (${banca.length})*`, ...banca.map(j => `- ${j.name}`));
  return lineas.join('\n');
}
