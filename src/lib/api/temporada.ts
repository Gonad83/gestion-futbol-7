/** Los datos de temporada con la sesión del usuario. La consulta está en ../temporadaDatos. */
import { supabase } from '../supabase';
import * as datos from '../temporadaDatos';

/** Partidos deportivos ya jugados desde `desde` (ISO), con todo lo asociado. */
export const cargarTemporada = (teamId: number, desde: string) => datos.cargarTemporada(supabase, teamId, desde);

/** Votos MVP de esos partidos: solo a quién fueron, nunca de quién. */
export const cargarVotos = (partidos: string[]) => datos.cargarVotos(supabase, partidos);

/** Lo demás del Wrapped: lesiones, torneo, juntas, cuotas y votos emitidos. */
export const cargarExtras = (teamId: number, anio: number, d: Parameters<typeof datos.cargarExtras>[3]) => datos.cargarExtras(supabase, teamId, anio, d);
