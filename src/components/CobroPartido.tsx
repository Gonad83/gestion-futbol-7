import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Banknote, Pencil } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { aviso } from '../lib/avisos';
import { clp } from '../lib/formato';
import { modoCobroDe, resumenCobro, saldoDe, textoWhatsAppCobro, type CobroPartido as Cobro, type ModoCobro } from '../lib/cobro';
import {
  anularPagoCancha, cargarCobro, exentoCancha, guardarPrecioPartido, miCobro, registrarPagoCancha, sincronizarCobro,
  type FilaCobroPartido,
} from '../lib/api/cobroPartido';
import { ListaCobro } from './ListaCobro';

interface Props {
  match: { id: string; date: string; location?: string | null; event_type?: string | null; precio_jugador?: number | null; costo_cancha?: number | null };
  teamId: number;
  isAdmin: boolean;
  myPlayerId: string | null;
  /** Cambia cuando cambia la asistencia, para volver a armar la lista. */
  version: number;
}

interface Equipo { modo: ModoCobro; precio: number | null; link: string }

const mensaje = (e: unknown) => (e instanceof Error ? e.message : String(e));

/**
 * Cobro de cancha del partido. Para el capitán: valor por jugador, lo que cuesta
 * la cancha y la lista pagado / no pagado. Para el jugador: lo que le toca pagar
 * y cómo pagarlo. No aparece si el equipo cobra solo cuota mensual.
 */
export function CobroPartido({ match, teamId, isAdmin, myPlayerId, version }: Props) {
  const [equipo, setEquipo] = useState<Equipo | null>(null);
  const [filas, setFilas] = useState<FilaCobroPartido[]>([]);
  const [mio, setMio] = useState<Cobro | null>(null);
  const [precioPartido, setPrecioPartido] = useState<number | null>(match.precio_jugador ?? null);
  const [costo, setCosto] = useState<number | null>(match.costo_cancha ?? null);
  const [editando, setEditando] = useState(false);
  const [precioTexto, setPrecioTexto] = useState('');
  const [costoTexto, setCostoTexto] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vivo = true;
    supabase.from('team_settings').select('modo_cobro, precio_partido, payment_link, payment_button_enabled').eq('id', teamId).maybeSingle()
      .then(({ data }) => {
        if (!vivo || !data) return;
        setEquipo({
          modo: modoCobroDe(data.modo_cobro),
          precio: data.precio_partido != null ? Number(data.precio_partido) : null,
          link: data.payment_button_enabled ? data.payment_link || '' : '',
        });
      });
    return () => { vivo = false; };
  }, [teamId]);

  const cobrable = !!equipo && equipo.modo !== 'mensual' && match.event_type !== 'Recreacional';
  const precio = precioPartido ?? equipo?.precio ?? null;

  const cargar = useCallback(async () => {
    if (!cobrable) return;
    try {
      if (isAdmin) {
        await sincronizarCobro(match.id);
        setFilas(await cargarCobro(match.id));
      } else if (myPlayerId) {
        setMio(await miCobro(match.id, myPlayerId));
      }
    } catch (e) {
      console.error('Error cargando el cobro del partido:', e);
    }
  }, [cobrable, isAdmin, match.id, myPlayerId]);

  useEffect(() => { cargar(); }, [cargar, version, precioPartido]);

  if (!cobrable) return null;

  const guardarPrecio = async () => {
    const p = precioTexto.trim() === '' ? null : Number(precioTexto);
    const c = costoTexto.trim() === '' ? null : Number(costoTexto);
    if ((p !== null && !(p >= 0 && p <= 1000000)) || (c !== null && !(c >= 0 && c <= 10000000))) {
      aviso.info('Revisa los montos.');
      return;
    }
    setGuardando(true);
    try {
      await guardarPrecioPartido(match.id, p, c);
      setPrecioPartido(p);
      setCosto(c);
      setEditando(false);
      aviso.ok('Valor del partido guardado.');
    } catch (e) {
      aviso.error('No se pudo guardar: ' + mensaje(e));
    } finally {
      setGuardando(false);
    }
  };

  const accion = (fn: () => Promise<void>) => async () => {
    try { await fn(); setFilas(await cargarCobro(match.id)); }
    catch (e) { aviso.error('No se pudo guardar: ' + mensaje(e)); }
  };

  const titulo = `Cancha ${new Date(match.date).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' })}${match.location ? ` · ${match.location}` : ''}`;
  const copiar = async () => {
    try { await navigator.clipboard.writeText(textoWhatsAppCobro(titulo, filas.map(aFila))); aviso.ok('Lista copiada para WhatsApp.'); }
    catch { aviso.info('No se pudo copiar.'); }
  };

  // ── Vista del jugador ──────────────────────────────────────────────────────
  if (!isAdmin) {
    if (!precio) return null;
    const saldo = mio ? saldoDe(mio) : 0;
    return (
      <div className="mt-6 rounded-2xl p-4" style={{ background: '#181c22', border: '1px solid rgba(255,208,139,0.18)' }}>
        <p className="text-[11px] font-black uppercase tracking-widest flex items-center gap-1.5" style={{ color: '#ffd08b' }}>
          <Banknote size={14} /> Cancha
        </p>
        {!mio ? (
          <p className="text-sm text-white/70 mt-1.5">Este partido se paga: <strong className="text-white">{clp(precio)}</strong> por jugador. Si confirmas, te llega el cobro.</p>
        ) : mio.estado === 'Exento' ? (
          <p className="text-sm text-white/70 mt-1.5">No pagas este partido. 🙌</p>
        ) : saldo === 0 ? (
          <p className="text-sm mt-1.5 font-bold text-soccer-green">✅ Pagaste la cancha ({clp(mio.monto)}).</p>
        ) : (
          <>
            <p className="text-sm text-white/70 mt-1.5">
              Te toca pagar <strong className="text-white">{clp(saldo)}</strong>
              {mio.pagado > 0 && <> (ya abonaste {clp(mio.pagado)})</>}.
            </p>
            <div className="grid grid-cols-2 gap-2 mt-3">
              {equipo.link ? (
                <a href={equipo.link} target="_blank" rel="noopener noreferrer"
                  className="h-11 rounded-xl flex items-center justify-center text-sm font-black" style={{ background: '#44f3a9', color: '#003822' }}>
                  Pagar {clp(saldo)}
                </a>
              ) : null}
              <Link to={`/profile?partido=${match.id}#comprobante`}
                className={`h-11 rounded-xl flex items-center justify-center text-sm font-bold ${equipo.link ? '' : 'col-span-2'}`}
                style={{ background: '#262a31', color: '#9acbff' }}>
                Subir comprobante
              </Link>
            </div>
          </>
        )}
      </div>
    );
  }

  // ── Vista del capitán ──────────────────────────────────────────────────────
  const r = resumenCobro(filas, costo);
  const avance = r.meta > 0 ? Math.min(100, Math.round((r.recaudado / r.meta) * 100)) : 0;
  return (
    <div className="mt-6 rounded-2xl p-4 space-y-3" style={{ background: '#181c22', border: '1px solid rgba(255,208,139,0.18)' }}>
      <div className="flex items-center justify-between gap-3">
        <p className="text-[11px] font-black uppercase tracking-widest flex items-center gap-1.5" style={{ color: '#ffd08b' }}>
          <Banknote size={14} /> Cobro de cancha
        </p>
        {!editando && (
          <button type="button" onClick={() => { setPrecioTexto(precioPartido != null ? String(precioPartido) : ''); setCostoTexto(costo != null ? String(costo) : ''); setEditando(true); }}
            className="text-xs font-bold text-soccer-green flex items-center gap-1 cursor-pointer hover:underline">
            <Pencil size={12} /> Valor
          </button>
        )}
      </div>

      {editando ? (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-white/60">
              Por jugador
              <input type="number" inputMode="numeric" min={0} step={100} value={precioTexto} onChange={(e) => setPrecioTexto(e.target.value)}
                placeholder={equipo.precio != null ? `${equipo.precio} (el de siempre)` : 'Ej: 3000'} className="input-field mt-1 normal-case" />
            </label>
            <label className="text-[11px] font-bold uppercase tracking-wider text-white/60">
              Costo cancha
              <input type="number" inputMode="numeric" min={0} step={1000} value={costoTexto} onChange={(e) => setCostoTexto(e.target.value)}
                placeholder="Ej: 42000" className="input-field mt-1 normal-case" />
            </label>
          </div>
          <p className="text-xs text-white/45">Deja "por jugador" vacío para usar el valor de Ajustes. 0 = partido gratis.</p>
          <div className="flex gap-2">
            <button type="button" onClick={guardarPrecio} disabled={guardando}
              className="flex-1 h-10 rounded-xl text-sm font-black cursor-pointer disabled:opacity-50" style={{ background: '#44f3a9', color: '#003822' }}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </button>
            <button type="button" onClick={() => setEditando(false)} className="h-10 px-4 rounded-xl text-sm font-bold text-white/70 cursor-pointer" style={{ background: '#262a31' }}>
              Cancelar
            </button>
          </div>
        </div>
      ) : !precio ? (
        <p className="text-sm text-white/60">Este partido no se cobra. Toca <strong className="text-white/80">Valor</strong> para ponerle precio.</p>
      ) : (
        <>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-2xl font-black text-white">{clp(r.recaudado)}<span className="text-white/40 text-base font-bold"> / {clp(r.meta)}</span></p>
              <p className="text-xs text-white/50 mt-0.5">{clp(precio)} por jugador{costo ? ` · cancha ${clp(costo)}` : ''}</p>
            </div>
            <p className="text-xs font-bold text-right" style={{ color: r.deben > 0 ? '#f87171' : '#44f3a9' }}>
              {r.deben > 0 ? `Faltan ${r.deben}` : filas.length ? 'Todos pagaron' : ''}
            </p>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden" style={{ background: '#31353c' }}>
            <div className="h-full rounded-full" style={{ width: `${avance}%`, background: 'linear-gradient(90deg,#44f3a9,#00d68f)' }} />
          </div>
          {!!costo && r.recaudado + r.porCobrar < costo && (
            <p className="text-xs" style={{ color: '#ffd08b' }}>Aunque todos paguen, faltan {clp(costo - r.recaudado - r.porCobrar)} para la cancha.</p>
          )}
          <ListaCobro
            filas={filas.map(aFila)}
            isAdmin
            pagar={(f, monto, medio) => accion(() => registrarPagoCancha(f, monto, medio))()}
            anular={(f) => accion(() => anularPagoCancha(f.id))()}
            exentar={(f, exento) => accion(() => exentoCancha(f.id, exento))()}
          />
          {filas.length > 0 && (
            <button type="button" onClick={copiar}
              className="w-full h-10 rounded-xl text-sm font-bold cursor-pointer"
              style={{ background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.7)', border: '1px solid rgba(255,255,255,0.1)' }}>
              📋 Copiar lista para WhatsApp
            </button>
          )}
        </>
      )}
    </div>
  );
}

const aFila = (f: FilaCobroPartido) => ({
  id: f.id, name: f.players?.name ?? 'Jugador', nickname: f.players?.nickname ?? null, monto: f.monto, pagado: f.pagado, estado: f.estado,
});
