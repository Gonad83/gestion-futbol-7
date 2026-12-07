/**
 * Charla previa: las lecciones de Táctica que el capitán deja para el próximo
 * partido. Se guardan por id en matches.charla.
 */
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { LECCIONES, type Leccion } from './tactica';

export const MAX_CHARLA = 3;

/** Las lecciones guardadas, en su orden; se salta las que ya no existen. */
export function leccionesDeCharla(ids: unknown): Leccion[] {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids)]
    .map((id) => LECCIONES.find((l) => l.id === id))
    .filter((l): l is Leccion => Boolean(l))
    .slice(0, MAX_CHARLA);
}

/** Agrega o quita una lección; con la charla llena no agrega más. */
export function alternarLeccion(ids: string[], id: string): string[] {
  if (ids.includes(id)) return ids.filter((x) => x !== id);
  return ids.length >= MAX_CHARLA ? ids : [...ids, id];
}

/** Mensaje para el grupo de WhatsApp: cuándo se juega y un enlace por lección. */
export function textoCharla(partido: { date: string; location?: string | null }, lecciones: Leccion[], origen: string): string {
  const cuando = format(new Date(partido.date), "EEEE d 'de' MMMM, HH:mm", { locale: es });
  return [
    '⚽ *Charla para el próximo partido*',
    `📅 ${cuando}${partido.location ? ` · ${partido.location}` : ''}`,
    '',
    lecciones.length === 1 ? 'Vean esta jugada antes de jugar:' : `Vean estas ${lecciones.length} jugadas antes de jugar:`,
    ...lecciones.flatMap((l, i) => ['', `${i + 1}. *${l.titulo}*`, `${origen}/tactica?l=${l.id}`]),
  ].join('\n');
}
