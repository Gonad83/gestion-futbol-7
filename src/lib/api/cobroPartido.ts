// Cobro de cancha de un partido: quién confirmó, cuánto debe y cuánto pagó.
// Las filas viven en pagos_partido; la base las mantiene al día con quienes
// confirmaron (función sincronizar_cobro_partido).

import { supabase } from '../supabase';
import type { CobroPartido } from '../cobro';

export interface FilaCobroPartido extends CobroPartido {
  players: { name: string; nickname: string | null; photo_url: string | null } | null;
}

/** Suma a quienes confirmaron y quita a quienes se bajaron sin pagar (solo capitán). */
export async function sincronizarCobro(matchId: string) {
  const { error } = await supabase.rpc('sincronizar_cobro_partido', { p_match: matchId });
  if (error) throw new Error(error.message);
}

export async function cargarCobro(matchId: string): Promise<FilaCobroPartido[]> {
  const { data, error } = await supabase.from('pagos_partido')
    .select('id, match_id, player_id, monto, pagado, estado, medio, pagado_at, players(name, nickname, photo_url)')
    .eq('match_id', matchId);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as FilaCobroPartido[])
    .map((f) => ({ ...f, monto: Number(f.monto), pagado: Number(f.pagado) }))
    .sort((a, b) => (a.players?.name ?? '').localeCompare(b.players?.name ?? '', 'es'));
}

/** Mi cobro en un partido (para el jugador), o null si no tengo. */
export async function miCobro(matchId: string, playerId: string): Promise<CobroPartido | null> {
  const { data } = await supabase.from('pagos_partido')
    .select('id, match_id, player_id, monto, pagado, estado, medio, pagado_at')
    .eq('match_id', matchId).eq('player_id', playerId).maybeSingle();
  return data ? { ...(data as CobroPartido), monto: Number(data.monto), pagado: Number(data.pagado) } : null;
}

/** Registra un pago o abono: nunca deja pagado más que el monto. */
export async function registrarPagoCancha(fila: Pick<CobroPartido, 'id' | 'monto' | 'pagado'>, monto: number, medio: string) {
  const pagado = Math.min(Number(fila.monto), Number(fila.pagado) + Math.max(0, monto));
  const { error } = await supabase.from('pagos_partido').update({ pagado, medio }).eq('id', fila.id);
  if (error) throw new Error(error.message);
}

export async function anularPagoCancha(id: string) {
  const { error } = await supabase.from('pagos_partido').update({ pagado: 0, medio: null, estado: 'Pendiente' }).eq('id', id);
  if (error) throw new Error(error.message);
}

export async function exentoCancha(id: string, exento: boolean) {
  const { error } = await supabase.from('pagos_partido').update({ estado: exento ? 'Exento' : 'Pendiente' }).eq('id', id);
  if (error) throw new Error(error.message);
}

/** Cambia el valor que paga cada uno en un partido y lo que cuesta la cancha. */
export async function guardarPrecioPartido(matchId: string, precioJugador: number | null, costoCancha: number | null) {
  const { error } = await supabase.from('matches').update({ precio_jugador: precioJugador, costo_cancha: costoCancha }).eq('id', matchId);
  if (error) throw new Error(error.message);
}

/** Cambia lo que debe un jugador en un partido ya jugado (el precio queda congelado tras jugarse). */
export async function cambiarMontoCancha(id: string, monto: number) {
  const { error } = await supabase.from('pagos_partido').update({ monto }).eq('id', id);
  if (error) throw new Error(error.message);
}
