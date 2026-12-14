import { useState } from 'react';
import { CheckCircle2, MinusCircle, RotateCcw } from 'lucide-react';
import { clp } from '../lib/formato';
import { confirmar } from '../lib/avisos';

/** Una persona en la lista de cobro de un partido. */
export interface FilaListaCobro {
  id: string;
  name: string;
  nickname?: string | null;
  monto: number;
  pagado: number;
  estado: 'Pendiente' | 'Pagado' | 'Exento';
}

interface Props {
  filas: FilaListaCobro[];
  isAdmin: boolean;
  pagar: (fila: FilaListaCobro, monto: number, medio: string) => Promise<void>;
  anular: (fila: FilaListaCobro) => Promise<void>;
  exentar: (fila: FilaListaCobro, exento: boolean) => Promise<void>;
}

const MEDIOS = ['Efectivo', 'Transferencia', 'Link de pago'];

const ESTILO_ESTADO = {
  Pagado: { texto: 'Pagado', color: '#44f3a9', fondo: 'rgba(68,243,169,0.12)' },
  Abono: { texto: 'Abonó', color: '#ffd08b', fondo: 'rgba(255,208,139,0.12)' },
  Pendiente: { texto: 'No pagado', color: '#f87171', fondo: 'rgba(248,113,113,0.12)' },
  Exento: { texto: 'Exento', color: 'rgba(255,255,255,0.6)', fondo: 'rgba(255,255,255,0.06)' },
} as const;

const estadoVisible = (f: FilaListaCobro) =>
  f.estado === 'Exento' ? 'Exento' : f.estado === 'Pagado' ? 'Pagado' : f.pagado > 0 ? 'Abono' : 'Pendiente';

/**
 * Lista "pagado / no pagado" de un partido. El capitán registra el pago o un
 * abono (con el medio), lo anula o deja exento a alguien (arquero, quien puso
 * la cancha). Se usa en el detalle del partido y en Caja → Canchas.
 */
export function ListaCobro({ filas, isAdmin, pagar, anular, exentar }: Props) {
  const [montos, setMontos] = useState<Record<string, string>>({});
  const [medios, setMedios] = useState<Record<string, string>>({});
  const [ocupado, setOcupado] = useState<string | null>(null);

  const correr = async (id: string, accion: () => Promise<void>) => {
    setOcupado(id);
    try { await accion(); } finally { setOcupado(null); }
  };

  if (filas.length === 0) {
    return <p className="text-sm text-white/50 text-center py-4">Todavía nadie confirmó este partido.</p>;
  }

  return (
    <ul className="space-y-2">
      {filas.map((f) => {
        const visible = estadoVisible(f);
        const e = ESTILO_ESTADO[visible];
        const saldo = f.estado === 'Exento' ? 0 : Math.max(0, f.monto - f.pagado);
        const montoTexto = montos[f.id] ?? String(saldo);
        const monto = Number(montoTexto);
        const medio = medios[f.id] ?? 'Efectivo';
        const trabajando = ocupado === f.id;
        return (
          <li key={f.id} className="rounded-xl p-3" style={{ background: '#10141a', border: '1px solid rgba(255,255,255,0.05)' }}>
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-sm font-bold text-white truncate">
                  {f.name}{f.nickname && <span className="text-white/45 font-normal ml-1 text-xs">"{f.nickname}"</span>}
                </p>
                <p className="text-xs text-white/50 mt-0.5">
                  {f.estado === 'Exento' ? 'No paga este partido' : visible === 'Abono' ? `Abonó ${clp(f.pagado)} · le falta ${clp(saldo)}` : clp(f.monto)}
                </p>
              </div>
              <span className="shrink-0 text-[11px] font-black px-2 py-1 rounded-full" style={{ color: e.color, background: e.fondo }}>{e.texto}</span>
            </div>

            {isAdmin && (
              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                {saldo > 0 && (
                  <>
                    <label className="sr-only" htmlFor={`monto-${f.id}`}>Monto que pagó {f.name}</label>
                    <input id={`monto-${f.id}`} type="number" inputMode="numeric" min={0} step={100} value={montoTexto}
                      onChange={(ev) => setMontos((m) => ({ ...m, [f.id]: ev.target.value }))}
                      className="w-24 h-9 px-2 rounded-lg text-sm text-white bg-[#1c2026] border border-white/10" />
                    <label className="sr-only" htmlFor={`medio-${f.id}`}>Medio de pago</label>
                    <select id={`medio-${f.id}`} value={medio} onChange={(ev) => setMedios((m) => ({ ...m, [f.id]: ev.target.value }))}
                      className="h-9 px-2 rounded-lg text-xs text-white bg-[#1c2026] border border-white/10">
                      {MEDIOS.map((m) => <option key={m} value={m}>{m}</option>)}
                    </select>
                    <button type="button" disabled={trabajando || !(monto > 0)}
                      onClick={() => correr(f.id, async () => {
                        await pagar(f, Math.min(monto, saldo), medio);
                        setMontos((m) => { const n = { ...m }; delete n[f.id]; return n; });
                      })}
                      className="h-9 px-3 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                      style={{ background: '#44f3a9', color: '#003822' }}>
                      <CheckCircle2 size={14} /> {monto >= saldo ? 'Pagó' : 'Abonar'}
                    </button>
                  </>
                )}
                {f.pagado > 0 && (
                  <button type="button" disabled={trabajando}
                    onClick={async () => { if (await confirmar(`¿Anular lo pagado por ${f.name} (${clp(f.pagado)})?`)) await correr(f.id, () => anular(f)); }}
                    className="h-9 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    style={{ background: '#262a31', color: 'rgba(255,255,255,0.7)' }}>
                    <RotateCcw size={13} /> Anular
                  </button>
                )}
                {f.pagado === 0 && (
                  <button type="button" disabled={trabajando}
                    onClick={() => correr(f.id, () => exentar(f, f.estado !== 'Exento'))}
                    className="h-9 px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40"
                    style={{ background: '#262a31', color: 'rgba(255,255,255,0.7)' }}>
                    <MinusCircle size={13} /> {f.estado === 'Exento' ? 'Cobrarle' : 'Exento'}
                  </button>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
