/**
 * Datos de Caja.
 *
 * Lo que la pantalla de Caja le pide o le guarda a Supabase, separado de cómo
 * se dibuja. Las cuentas (cuotas del mes, morosidad, resumen) son funciones
 * puras para poder probarlas sin base de datos.
 */
import { supabase, withTimeout } from '../supabase';
import { modoCobroDe, pagaCuota, type ModoCobro } from '../cobro';
import { applyRebalancePlan, planHasChanges, planRebalance, type PaymentRow } from '../paymentLedger';
import { esAbono, recibido as recibidoDe, totalRecibido, type FilaDinero } from '../cuotas';

// ── Tipos ────────────────────────────────────────────────────────────────────

export interface JugadorCaja {
  id: string;
  name: string;
  nickname: string | null;
  status: string;
  created_at: string | null;
  paga_cuota?: boolean | null;
}

/** Una fila de la tabla de cuotas: un jugador en el mes elegido. */
export interface FilaCuota {
  player_id: string;
  joined_at: string | null;
  name: string;
  nickname: string | null;
  payment_id: string | null;
  /** Dinero realmente recibido ese mes (no la deuda). */
  amount: number;
  status: string;
  isExempt: boolean;
  /** Exento porque el mes es anterior a su ingreso. */
  isAutoExempt: boolean;
  /** Exento porque el capitán lo marcó así. */
  isManualExempt: boolean;
  notified_at: string | null;
  payment_method: string | null;
}

export interface MesPendiente {
  year: number;
  month: number;
}

export interface MorosoCaja {
  id: string;
  name: string;
  nickname: string | null;
  pendingMonths: MesPendiente[];
  /** Lo ya pagado a cuenta de los meses pendientes (abonos). */
  abonado: number;
  /** Saldo que queda: meses pendientes por la cuota, menos lo abonado. */
  totalDebt: number;
}

/** Un ingreso o un gasto de la caja. */
export interface Movimiento {
  id: string;
  concept: string;
  amount: number;
  date: string;
  team_id?: number;
  created_at?: string;
}

/** Un partido con cobro de cancha, para la pestaña Canchas de Caja. */
export interface PartidoCobro {
  match_id: string;
  fecha: string;
  lugar: string | null;
  costoCancha: number | null;
  recaudado: number;
  porCobrar: number;
  pagados: number;
  deben: number;
  total: number;
  /** Cada jugador del partido, para marcar pagos desde Caja. */
  filas: FilaCanchaJugador[];
}

export interface FilaCanchaJugador {
  id: string;
  player_id: string;
  name: string;
  nickname: string | null;
  monto: number;
  pagado: number;
  estado: 'Pendiente' | 'Pagado' | 'Exento';
}

/** Un jugador que debe canchas de uno o más partidos. */
export interface DeudorCancha {
  id: string;
  name: string;
  nickname: string | null;
  partidos: { id: string; match_id: string; fecha: string; lugar: string | null; monto: number; saldo: number; pagado: number }[];
  total: number;
}

export interface CanchasCaja {
  partidos: PartidoCobro[];
  deudores: DeudorCancha[];
  /** Todo lo recibido por canchas (con abonos). */
  recaudado: number;
  /** Lo recibido por canchas de partidos del mes elegido. */
  recaudadoMes: number;
}

export interface DatosCaja {
  modoCobro: ModoCobro;
  canchas: CanchasCaja;
  quota: number;
  settingsId: number | null;
  payments: FilaCuota[];
  morosos: MorosoCaja[];
  allPaidAmount: number;
  expenses: Movimiento[];
  cashIncomes: Movimiento[];
}

export interface ResumenCaja {
  totalCashIncomes: number;
  totalExpenses: number;
  balance: number;
  avgMonthlyExp: number;
  mesesRespaldo: number;
  morososThisMonth: number;
  totalActivePlayers: number;
  tasaMora: number;
  monthlyIncome: number;
}

export type FiltroEstado = 'todos' | 'pagado' | 'pendiente';

/** Cuota que se asume si el equipo aún no configuró la suya. */
export const CUOTA_POR_DEFECTO = 8000;

// ── Cuentas (sin base de datos) ──────────────────────────────────────────────

/** Arma la tabla de cuotas del mes: una fila por jugador con su estado y lo que pagó. */
export function cuotasDelMes(
  jugadores: JugadorCaja[],
  historial: PaymentRow[],
  month: number,
  year: number,
): FilaCuota[] {
  const delMes = historial.filter((h) => h.month === month && h.year === year);

  return jugadores.map((p) => {
    // Si hubiera más de una fila en el mes, manda la pagada y luego la de mayor monto.
    const suyos = delMes
      .filter((py) => py.player_id === p.id)
      .sort((a, b) => {
        if (a.status === 'Pagado' && b.status !== 'Pagado') return -1;
        if (b.status === 'Pagado' && a.status !== 'Pagado') return 1;
        return Number(b.amount) - Number(a.amount);
      });
    const payment = suyos[0];

    // Un mes anterior al ingreso del jugador no se cobra.
    const joinDate = p.created_at ? new Date(p.created_at) : null;
    const joinYear = joinDate?.getFullYear() ?? year;
    const joinMonth = joinDate ? joinDate.getMonth() + 1 : month;
    const isAutoExempt = year < joinYear || (year === joinYear && month < joinMonth);
    const isManualExempt = !isAutoExempt && payment?.status === 'Exento';
    const isExempt = isAutoExempt || isManualExempt;

    // `amount` es siempre lo recibido: un mes pagado o un abono. La deuda que
    // anotaba n8n (es_deuda) cuenta como 0.
    const recibido = payment ? recibidoDe(payment) : 0;

    return {
      player_id: p.id,
      joined_at: p.created_at ?? null,
      name: p.name,
      nickname: p.nickname,
      payment_id: payment?.id ?? null,
      amount: recibido,
      status: isExempt ? 'Exento' : (payment?.status ?? 'Pendiente'),
      isExempt,
      isAutoExempt,
      isManualExempt,
      notified_at: payment?.notified_at ?? null,
      payment_method: payment?.payment_method ?? null,
    };
  });
}

/** Meses cobrables sin pagar de cada jugador desde su ingreso hasta `hoy`, del que más debe al que menos. */
export function morososDeCaja(jugadores: JugadorCaja[], historial: PaymentRow[], quota: number, hoy: Date = new Date()): MorosoCaja[] {
  const curMonth = hoy.getMonth() + 1;
  const curYear = hoy.getFullYear();

  return jugadores
    .map((p) => {
      const joinDate = p.created_at ? new Date(p.created_at) : null;
      const cubiertos = new Set(
        historial
          .filter((h) => h.player_id === p.id && (h.status === 'Pagado' || h.status === 'Exento'))
          .map((h) => `${h.year}-${h.month}`),
      );
      const pendingMonths: MesPendiente[] = [];
      let y = joinDate?.getFullYear() ?? curYear;
      let m = joinDate ? joinDate.getMonth() + 1 : curMonth;
      while (y < curYear || (y === curYear && m <= curMonth)) {
        if (m > 2 && !cubiertos.has(`${y}-${m}`)) pendingMonths.push({ year: y, month: m });
        m++;
        if (m > 12) { m = 1; y++; }
      }
      // Abonos: dinero recibido a cuenta de meses que aún debe (la deuda anotada no cuenta).
      const debe = new Set(pendingMonths.map((mes) => `${mes.year}-${mes.month}`));
      const abonado = historial.reduce((suma, h) =>
        h.player_id === p.id && esAbono(h) && debe.has(`${h.year}-${h.month}`) ? suma + Number(h.amount) : suma, 0);
      const totalDebt = Math.max(0, pendingMonths.length * quota - abonado);
      return { id: p.id, name: p.name, nickname: p.nickname, pendingMonths, abonado, totalDebt };
    })
    .filter((p) => p.pendingMonths.length > 0)
    .sort((a, b) => b.pendingMonths.length - a.pendingMonths.length);
}

const suma = (filas: { amount: number | string | null }[]) => filas.reduce((acc, f) => acc + Number(f.amount), 0);

/** Totales e indicadores que se muestran arriba de Caja. */
export function resumenDeCaja(
  datos: Pick<DatosCaja, 'payments' | 'morosos' | 'allPaidAmount' | 'expenses' | 'cashIncomes'> & { canchas?: CanchasCaja },
  hoy: Date = new Date(),
): ResumenCaja {
  const totalCashIncomes = suma(datos.cashIncomes);
  const totalExpenses = suma(datos.expenses);
  const balance = datos.allPaidAmount + (datos.canchas?.recaudado ?? 0) + totalCashIncomes - totalExpenses;

  // Gasto promedio de los meses que tuvieron gastos.
  const porMes: Record<string, number> = {};
  datos.expenses.forEach((e) => {
    if (!e.date) return;
    const mes = String(e.date).slice(0, 7);
    porMes[mes] = (porMes[mes] || 0) + Number(e.amount);
  });
  const montos = Object.values(porMes);
  const avgMonthlyExp = montos.length > 0 ? montos.reduce((a, b) => a + b, 0) / montos.length : 0;

  const curMonth = hoy.getMonth() + 1;
  const curYear = hoy.getFullYear();
  const morososThisMonth = datos.morosos.filter((p) => p.pendingMonths.some((m) => m.month === curMonth && m.year === curYear)).length;
  const totalActivePlayers = datos.payments.filter((p) => !p.isAutoExempt).length;

  return {
    totalCashIncomes,
    totalExpenses,
    balance,
    avgMonthlyExp,
    mesesRespaldo: avgMonthlyExp > 0 ? Math.round((balance / avgMonthlyExp) * 10) / 10 : 0,
    morososThisMonth,
    totalActivePlayers,
    tasaMora: totalActivePlayers > 0 ? Math.round((morososThisMonth / totalActivePlayers) * 100) : 0,
    // Lo recibido en el mes: meses pagados y abonos (amount ya es solo lo recibido).
    // Más lo cobrado por canchas de los partidos del mes.
    monthlyIncome: suma(datos.payments) + (datos.canchas?.recaudadoMes ?? 0),
  };
}

/** Filtra la tabla de cuotas por nombre o apodo y por estado. */
export function filtrarCuotas(filas: FilaCuota[], busqueda: string, estado: FiltroEstado): FilaCuota[] {
  return filas.filter((p) => {
    const coincideTexto = !busqueda.trim() || `${p.name} ${p.nickname ?? ''}`.toLowerCase().includes(busqueda.toLowerCase());
    const coincideEstado =
      estado === 'todos' ||
      (estado === 'pagado' && p.status === 'Pagado') ||
      (estado === 'pendiente' && p.status !== 'Pagado' && p.status !== 'Exento');
    return coincideTexto && coincideEstado;
  });
}

// ── Lecturas ─────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function filas<T = any>(consulta: PromiseLike<{ data: any; error?: { message: string } | null }>, ms = 10000): Promise<T[]> {
  // Si la consulta falla se avisa: antes se devolvía una lista vacía y la
  // pantalla mostraba ceros como si fueran datos reales.
  const { data, error } = await withTimeout(Promise.resolve(consulta), ms);
  if (error) throw new Error(error.message);
  return (data as T[] | null) || [];
}

/** Evita que dos cargas seguidas reacomoden pagos al mismo tiempo. */
let reacomodando = false;

/**
 * Carga todo lo que muestra Caja para un mes.
 * Si quien mira es capitán y hay pagos fuera de orden, los reacomoda y guarda;
 * a los demás solo se les muestra ya reacomodado.
 */
export async function cargarCaja(teamId: number, month: number, year: number, isAdmin: boolean): Promise<DatosCaja> {
  // 1. Jugadores: los vigentes para la tabla y todos para el saldo.
  const [jugadoresTodos, todos, equipoRes] = await Promise.all([
    filas<JugadorCaja>(
      supabase.from('players').select('id, name, nickname, status, created_at, paga_cuota').in('status', ['Activo', 'Lesionado']).eq('team_id', teamId),
    ),
    filas<{ id: string }>(supabase.from('players').select('id').eq('team_id', teamId)),
    withTimeout(Promise.resolve(supabase.from('team_settings').select('modo_cobro').eq('id', teamId).single()), 10000),
  ]);
  // Solo a quien le toca cuota se le arma la tabla de cuotas y la morosidad mensual.
  const modoCobro = modoCobroDe(equipoRes.data?.modo_cobro);
  const jugadores = jugadoresTodos.filter((p) => pagaCuota(modoCobro, p.paga_cuota));
  const playerIds = jugadores.map((p) => p.id);
  const allPlayerIds = todos.map((p) => p.id);

  // 2. El resto, siempre filtrado por el equipo.
  const [pagadosIniciales, expenses, cashIncomes, settingsRes, historialInicial] = await Promise.all([
    allPlayerIds.length === 0 ? [] : filas<FilaDinero>(supabase.from('payments').select('amount, status, es_deuda').in('status', ['Pagado', 'Pendiente', 'Atrasado']).in('player_id', allPlayerIds)),
    filas<Movimiento>(supabase.from('expenses').select('*').eq('team_id', teamId).order('date', { ascending: false })),
    filas<Movimiento>(supabase.from('cash_incomes').select('*').eq('team_id', teamId).order('date', { ascending: false })),
    withTimeout(Promise.resolve(supabase.from('team_settings').select('id, quota_amount').eq('id', teamId).single()), 10000),
    playerIds.length === 0 ? [] : filas<PaymentRow>(supabase.from('payments').select('*').in('player_id', playerIds)),
  ]);
  let pagados = pagadosIniciales;
  let historial = historialInicial;
  const quota = Number(settingsRes.data?.quota_amount ?? CUOTA_POR_DEFECTO);

  // 3. Reacomodo: los pagos cubren siempre el mes pendiente más antiguo.
  const planes = jugadores.map((p) => planRebalance(historial.filter((h) => h.player_id === p.id), p.id, p.created_at, quota));
  const conCambios = planes.filter(planHasChanges);
  if (isAdmin && conCambios.length > 0 && !reacomodando) {
    reacomodando = true;
    try {
      for (const plan of conCambios) await applyRebalancePlan(supabase, plan);
      const [histRes, paidRes] = await Promise.all([
        supabase.from('payments').select('*').in('player_id', playerIds),
        supabase.from('payments').select('amount, status, es_deuda').in('status', ['Pagado', 'Pendiente', 'Atrasado']).in('player_id', allPlayerIds),
      ]);
      if (!histRes.error) historial = histRes.data || [];
      if (!paidRes.error) pagados = paidRes.data || [];
    } catch (err) {
      console.error('Error reacomodando pagos:', err);
      historial = planes.flatMap((p) => p.rows);
    } finally {
      reacomodando = false;
    }
  } else if (conCambios.length > 0) {
    historial = planes.flatMap((p) => p.rows);
  }

  return {
    modoCobro,
    canchas: await cargarCanchas(teamId, month, year).catch((e) => {
      console.error('Error cargando cobros de cancha:', e);
      return CANCHAS_VACIAS;
    }),
    quota,
    settingsId: settingsRes.data?.id ?? null,
    payments: cuotasDelMes(jugadores, historial, month, year),
    morosos: morososDeCaja(jugadores, historial, quota),
    // Saldo: todo lo recibido en cuotas, incluidos los abonos.
    allPaidAmount: totalRecibido(pagados),
    expenses,
    cashIncomes,
  };
}

export const CANCHAS_VACIAS: CanchasCaja = { partidos: [], deudores: [], recaudado: 0, recaudadoMes: 0 };

interface FilaCancha {
  id: string;
  match_id: string;
  player_id: string;
  monto: number;
  pagado: number;
  estado: 'Pendiente' | 'Pagado' | 'Exento';
  matches: { date: string; location: string | null; costo_cancha: number | null } | null;
  players: { name: string; nickname: string | null } | null;
}

/** Arma partidos y deudores de cancha a partir de las filas de pagos_partido. */
export function canchasDeCaja(filasCancha: FilaCancha[], month: number, year: number): CanchasCaja {
  const porPartido = new Map<string, PartidoCobro>();
  const porJugador = new Map<string, DeudorCancha>();
  let recaudado = 0;
  let recaudadoMes = 0;
  for (const f of filasCancha) {
    const fecha = f.matches?.date ?? '';
    const pagado = Number(f.pagado || 0);
    const saldo = f.estado === 'Exento' ? 0 : Math.max(0, Number(f.monto) - pagado);
    recaudado += pagado;
    const d = fecha ? new Date(fecha) : null;
    if (d && d.getMonth() + 1 === month && d.getFullYear() === year) recaudadoMes += pagado;

    const p = porPartido.get(f.match_id) ?? {
      match_id: f.match_id, fecha, lugar: f.matches?.location ?? null, costoCancha: f.matches?.costo_cancha ?? null,
      recaudado: 0, porCobrar: 0, pagados: 0, deben: 0, total: 0, filas: [],
    };
    p.filas.push({
      id: f.id, player_id: f.player_id, name: f.players?.name ?? 'Jugador', nickname: f.players?.nickname ?? null,
      monto: Number(f.monto), pagado, estado: f.estado,
    });
    p.recaudado += pagado;
    p.porCobrar += saldo;
    p.total += 1;
    if (f.estado === 'Pagado') p.pagados += 1;
    if (saldo > 0) p.deben += 1;
    porPartido.set(f.match_id, p);

    if (saldo > 0 && f.players) {
      const j = porJugador.get(f.player_id) ?? { id: f.player_id, name: f.players.name, nickname: f.players.nickname, partidos: [], total: 0 };
      j.partidos.push({ id: f.id, match_id: f.match_id, fecha, lugar: f.matches?.location ?? null, monto: Number(f.monto), saldo, pagado });
      j.total += saldo;
      porJugador.set(f.player_id, j);
    }
  }
  const deudores = [...porJugador.values()]
    .map((j) => ({ ...j, partidos: j.partidos.sort((a, b) => a.fecha.localeCompare(b.fecha)) }))
    .sort((a, b) => b.total - a.total);
  const partidos = [...porPartido.values()]
    .map((p) => ({ ...p, filas: p.filas.sort((a, b) => a.name.localeCompare(b.name, 'es')) }))
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  return { partidos, deudores, recaudado, recaudadoMes };
}

async function cargarCanchas(teamId: number, month: number, year: number): Promise<CanchasCaja> {
  const datos = await filas<FilaCancha>(
    supabase.from('pagos_partido')
      .select('id, match_id, player_id, monto, pagado, estado, matches(date, location, costo_cancha), players(name, nickname)')
      .eq('team_id', teamId),
  );
  return canchasDeCaja(datos, month, year);
}

// ── Escrituras ───────────────────────────────────────────────────────────────

export function guardarCuota(settingsId: number | null, monto: number) {
  return settingsId
    ? supabase.from('team_settings').update({ quota_amount: monto, updated_at: new Date().toISOString() }).eq('id', settingsId)
    : supabase.from('team_settings').insert([{ quota_amount: monto }]);
}

/** Marca el mes de un jugador como exento (crea la fila si no existía). */
export function marcarExento(fila: FilaCuota, month: number, year: number) {
  return fila.payment_id
    ? supabase.from('payments').update({ status: 'Exento', amount: 0 }).eq('id', fila.payment_id)
    : supabase.from('payments').insert([{ player_id: fila.player_id, month, year, amount: 0, status: 'Exento' }]);
}

/** Deja una fila de pago como pendiente y sin monto (quitar exención o anular un pago). */
export function dejarPendiente(paymentId: string) {
  return supabase.from('payments').update({ status: 'Pendiente', amount: 0 }).eq('id', paymentId);
}

/** Registra un pago o abono: se aplica al mes pendiente más antiguo y el saldo pasa a los siguientes. */
export async function registrarPago(fila: FilaCuota, quota: number, monto: number, medio: string) {
  const { data: rows, error } = await supabase.from('payments').select('*').eq('player_id', fila.player_id);
  if (error) throw error;
  await applyRebalancePlan(supabase, planRebalance(rows || [], fila.player_id, fila.joined_at, quota, monto, medio));
}

type TablaMovimientos = 'expenses' | 'cash_incomes';

export function agregarMovimiento(tabla: TablaMovimientos, teamId: number | null, datos: { concept: string; amount: string; date: string }) {
  return supabase.from(tabla).insert([{ concept: datos.concept, amount: parseFloat(datos.amount), date: datos.date, team_id: teamId }]);
}

export function eliminarMovimiento(tabla: TablaMovimientos, teamId: number, id: string) {
  return supabase.from(tabla).delete().eq('id', id).eq('team_id', teamId);
}
