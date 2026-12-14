import { useState } from 'react';
import { ChevronDown, MapPin } from 'lucide-react';
import type { CanchasCaja, PartidoCobro } from '../../lib/api/finanzas';
import { ListaCobro } from '../../components/ListaCobro';
import { clp } from '../../lib/formato';
import { aviso } from '../../lib/avisos';
import { textoWhatsAppCobro, type ModoCobro } from '../../lib/cobro';

interface Props {
  isAdmin: boolean;
  modoCobro: ModoCobro;
  canchas: CanchasCaja;
  pagar: (fila: { id: string; monto: number; pagado: number }, monto: number, medio: string) => Promise<void>;
  anular: (id: string) => Promise<void>;
  exentar: (id: string, exento: boolean) => Promise<void>;
}

const fechaCorta = (fecha: string) =>
  fecha ? new Date(fecha).toLocaleDateString('es-CL', { weekday: 'short', day: 'numeric', month: 'short' }) : '';

/** Caja → Canchas: lo cobrado por partido, con la lista pagado / no pagado de cada uno. */
export function PestanaCanchas({ isAdmin, modoCobro, canchas, pagar, anular, exentar }: Props) {
  const [abierto, setAbierto] = useState<string | null>(canchas.partidos.find((p) => p.porCobrar > 0)?.match_id ?? null);
  const porCobrar = canchas.partidos.reduce((s, p) => s + p.porCobrar, 0);

  const copiar = async (p: PartidoCobro) => {
    const texto = textoWhatsAppCobro(`Cancha ${fechaCorta(p.fecha)}${p.lugar ? ` · ${p.lugar}` : ''}`, p.filas);
    try { await navigator.clipboard.writeText(texto); aviso.ok('Lista copiada para WhatsApp.'); }
    catch { aviso.info('No se pudo copiar.'); }
  };

  return (
    <div className="fade-in space-y-5">
      <div className="grid grid-cols-2 gap-3">
        <div className="rounded-2xl p-4" style={{ background: 'rgba(68,243,169,0.06)', border: '1px solid rgba(68,243,169,0.15)' }}>
          <p className="text-[11px] font-black uppercase tracking-widest mb-1 text-soccer-green">Recaudado</p>
          <p className="text-2xl font-black text-white">{clp(canchas.recaudado)}</p>
          <p className="text-xs text-slate-400 mt-1">en canchas</p>
        </div>
        <div className="rounded-2xl p-4" style={{ background: 'rgba(248,113,113,0.06)', border: '1px solid rgba(248,113,113,0.15)' }}>
          <p className="text-[11px] font-black uppercase tracking-widest mb-1" style={{ color: '#f87171' }}>Por cobrar</p>
          <p className="text-2xl font-black text-white">{clp(porCobrar)}</p>
          <p className="text-xs text-slate-400 mt-1">{canchas.deudores.length} jugador{canchas.deudores.length === 1 ? '' : 'es'} deben</p>
        </div>
      </div>

      {canchas.partidos.length === 0 ? (
        <div className="text-center py-12 px-4 rounded-2xl" style={{ background: 'rgba(255,255,255,0.02)', border: '1px dashed rgba(255,255,255,0.12)' }}>
          <p className="text-white font-bold mb-1">Aún no hay partidos cobrados</p>
          <p className="text-slate-400 text-sm">
            {modoCobro === 'mensual'
              ? 'Tu equipo cobra cuota mensual. Si prefieres cobrar la cancha por partido, cámbialo en Ajustes → Cómo cobra el equipo.'
              : 'Cuando los jugadores confirmen un partido, aquí verás quién pagó y quién no.'}
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {canchas.partidos.map((p) => {
            const meta = p.costoCancha && p.costoCancha > 0 ? p.costoCancha : p.recaudado + p.porCobrar;
            const avance = meta > 0 ? Math.min(100, Math.round((p.recaudado / meta) * 100)) : 100;
            const abiertoAhora = abierto === p.match_id;
            return (
              <li key={p.match_id} className="rounded-2xl overflow-hidden" style={{ background: '#1c2026', border: '1px solid rgba(255,255,255,0.05)' }}>
                <button type="button" onClick={() => setAbierto(abiertoAhora ? null : p.match_id)} aria-expanded={abiertoAhora}
                  className="w-full text-left p-4 cursor-pointer">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-white capitalize">{fechaCorta(p.fecha)}</p>
                      {p.lugar && <p className="text-xs text-white/50 flex items-center gap-1 mt-0.5 truncate"><MapPin size={11} /> {p.lugar}</p>}
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-black text-white text-sm">{clp(p.recaudado)}<span className="text-white/40 font-bold"> / {clp(meta)}</span></p>
                      <p className="text-[11px] font-bold mt-0.5" style={{ color: p.deben > 0 ? '#f87171' : '#44f3a9' }}>
                        {p.deben > 0 ? `${p.deben} sin pagar` : 'Todos pagaron'}
                      </p>
                    </div>
                    <ChevronDown size={18} className={`text-white/40 shrink-0 mt-0.5 transition-transform ${abiertoAhora ? 'rotate-180' : ''}`} />
                  </div>
                  <div className="mt-3 h-1.5 rounded-full overflow-hidden" style={{ background: '#31353c' }}>
                    <div className="h-full rounded-full" style={{ width: `${avance}%`, background: 'linear-gradient(90deg,#44f3a9,#00d68f)' }} />
                  </div>
                  <p className="text-[11px] text-white/45 mt-1.5">{p.pagados} de {p.total} pagaron{p.costoCancha ? ` · cancha ${clp(p.costoCancha)}` : ''}</p>
                </button>
                {abiertoAhora && (
                  <div className="px-4 pb-4 space-y-3">
                    <ListaCobro
                      filas={p.filas}
                      isAdmin={isAdmin}
                      pagar={(f, monto, medio) => pagar(f, monto, medio)}
                      anular={(f) => anular(f.id)}
                      exentar={(f, exento) => exentar(f.id, exento)}
                    />
                    <button type="button" onClick={() => copiar(p)}
                      className="w-full h-10 rounded-xl text-sm font-bold cursor-pointer"
                      style={{ background: 'rgba(255,255,255,0.05)', color: 'rgba(255,255,255,0.7)', border: '1px solid rgba(255,255,255,0.1)' }}>
                      📋 Copiar lista para WhatsApp
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
