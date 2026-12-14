// Cómo cobra un equipo y a quién le toca cada cobro.
//
//   'mensual' → cuota mensual para todos (como siempre).
//   'partido' → sin cuota: cada uno paga la cancha de los partidos que confirma.
//   'mixto'   → los socios pagan cuota; quien tiene paga_cuota = false paga por partido.
//
// La misma regla está en la base (sincronizar_cobro_partido) y en las funciones
// cuota-reminder y cobro-partido.

export type ModoCobro = 'mensual' | 'partido' | 'mixto';

export const modoCobroDe = (valor: unknown): ModoCobro =>
  valor === 'partido' || valor === 'mixto' ? valor : 'mensual';

/** ¿Se le cobra cuota mensual a este jugador? */
export const pagaCuota = (modo: ModoCobro, pagaCuotaJugador: boolean | null | undefined) =>
  modo === 'mensual' || (modo === 'mixto' && pagaCuotaJugador !== false);

/** ¿Paga la cancha de los partidos que confirma? */
export const pagaPorPartido = (modo: ModoCobro, pagaCuotaJugador: boolean | null | undefined) =>
  modo === 'partido' || (modo === 'mixto' && pagaCuotaJugador === false);

export interface CobroPartido {
  id: string;
  match_id: string;
  player_id: string;
  monto: number;
  pagado: number;
  estado: 'Pendiente' | 'Pagado' | 'Exento';
  medio: string | null;
  pagado_at: string | null;
}

/** Lo que falta pagar de un cobro (0 si está pagado o exento). */
export const saldoDe = (c: Pick<CobroPartido, 'monto' | 'pagado' | 'estado'>) =>
  c.estado === 'Exento' ? 0 : Math.max(0, Number(c.monto) - Number(c.pagado));

/** Totales de la lista de cobro de un partido. */
export function resumenCobro(cobros: Pick<CobroPartido, 'monto' | 'pagado' | 'estado'>[], costoCancha?: number | null) {
  const recaudado = cobros.reduce((s, c) => s + Number(c.pagado || 0), 0);
  const porCobrar = cobros.reduce((s, c) => s + saldoDe(c), 0);
  const pagados = cobros.filter((c) => c.estado === 'Pagado').length;
  const exentos = cobros.filter((c) => c.estado === 'Exento').length;
  const deben = cobros.filter((c) => saldoDe(c) > 0).length;
  const meta = costoCancha && costoCancha > 0 ? Number(costoCancha) : recaudado + porCobrar;
  return { recaudado, porCobrar, pagados, exentos, deben, meta, faltaCancha: Math.max(0, meta - recaudado) };
}

const clp = (n: number) => `$${Math.round(n).toLocaleString('es-CL')}`;

interface FilaCobroSimple { name: string; monto: number; pagado: number; estado: 'Pendiente' | 'Pagado' | 'Exento' }

/** Texto para WhatsApp con quién pagó y quién no. */
export function textoWhatsAppCobro(titulo: string, filas: FilaCobroSimple[]) {
  const deben = filas.filter((f) => f.estado !== 'Exento' && f.monto - f.pagado > 0);
  const pagaron = filas.filter((f) => f.estado === 'Pagado');
  const linea = (f: FilaCobroSimple) => `• ${f.name} — ${clp(f.monto - f.pagado)}${f.pagado > 0 ? ` (abonó ${clp(f.pagado)})` : ''}`;
  return [
    `🏟️ *${titulo}*`,
    '',
    pagaron.length ? `✅ Pagaron (${pagaron.length}): ${pagaron.map((f) => f.name.split(' ')[0]).join(', ')}` : '',
    deben.length ? `⏳ Falta pagar:\n${deben.map(linea).join('\n')}` : '🙌 ¡Todos pagaron!',
  ].filter(Boolean).join('\n');
}
