import { useEffect } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { Capa } from './Capa';
import { totalDe, type GolesPartido } from '../lib/goleadoresInterGen';
import type { Inscrito } from '../lib/formacionInterGen';

/**
 * Goles de un partido nuestro del Inter Generaciones: quién hizo cada uno.
 * Los anotan capitán y subcapitanes; no se pueden anotar más que los del marcador.
 */

const VERDE = '#44f3a9';
const DORADO = '#ffd08b';

type Props = {
  titulo: string;
  cuando: string;
  plantel: Inscrito[];
  /** Los goles que hicimos según el marcador del partido. */
  golesNuestros: number;
  goles: GolesPartido;
  onCambiar: (participanteId: string, goles: number) => void;
  onCerrar: () => void;
};

export default function GolesInterGen({ titulo, cuando, plantel, golesNuestros, goles, onCambiar, onCerrar }: Props) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onCerrar]);

  const anotados = totalDe(goles);
  const faltan = golesNuestros - anotados;
  // Orden fijo por nombre: la lista no salta mientras se anota.
  const lista = [...plantel].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <Capa>
      <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4"
        style={{ background: 'rgba(0,0,0,0.75)' }} onClick={onCerrar}>
        <div role="dialog" aria-modal="true" aria-label={`Goles: ${titulo}`}
          className="w-full sm:max-w-md max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden"
          style={{ background: '#181c22' }} onClick={e => e.stopPropagation()}>
          <div className="px-5 pt-5 pb-4" style={{ background: '#0a0e14' }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: DORADO }}>Goles</p>
                <h2 className="font-headline font-bold text-lg text-white leading-tight">{titulo}</h2>
                <p className="text-xs text-white/60 mt-0.5">{cuando}</p>
              </div>
              <button onClick={onCerrar} aria-label="Cerrar" className="p-2 rounded-full text-white/70 hover:text-white shrink-0"
                style={{ background: 'rgba(255,255,255,0.08)' }}>
                <X size={18} />
              </button>
            </div>
            <p className="mt-4 rounded-xl px-3 py-2.5 text-sm font-semibold" aria-live="polite"
              style={faltan > 0 ? { background: 'rgba(255,208,139,0.12)', color: DORADO } : { background: 'rgba(68,243,169,0.12)', color: VERDE }}>
              {faltan > 0
                ? `${anotados} de ${golesNuestros} goles anotados · ${faltan === 1 ? 'falta 1' : `faltan ${faltan}`}`
                : faltan < 0
                  ? `Hay ${anotados} goles anotados y el marcador dice ${golesNuestros}: quita ${-faltan}`
                  : `Los ${golesNuestros} goles ya tienen dueño`}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-3">
            {lista.length === 0 ? (
              <p className="text-sm text-white/60 text-center py-8 px-4">Todavía no hay jugadores inscritos.</p>
            ) : (
              <div className="rounded-2xl overflow-hidden" style={{ background: '#1c2026' }}>
                {lista.map((j, i) => {
                  const n = goles.get(j.participanteId) ?? 0;
                  return (
                    <div key={j.participanteId} className="flex items-center gap-3 px-3 py-2" style={i % 2 ? { background: 'rgba(255,255,255,0.03)' } : undefined}>
                      <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center shrink-0 text-[10px] font-bold"
                        style={{ background: 'rgba(68,243,169,0.12)', color: VERDE }}>
                        {j.photo_url
                          ? <img src={j.photo_url} alt="" className="w-full h-full object-cover" />
                          : j.name.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('')}
                      </div>
                      <span className={`flex-1 min-w-0 truncate text-sm ${n ? 'font-bold text-white' : 'text-white/80'}`}>{j.name}</span>
                      <span className="flex items-center gap-1.5 shrink-0">
                        <button onClick={() => onCambiar(j.participanteId, n - 1)} disabled={n === 0}
                          aria-label={`Quitar un gol a ${j.name}`}
                          className="w-9 h-9 rounded-lg flex items-center justify-center text-white/70 disabled:opacity-30" style={{ background: '#262a31' }}>
                          <Minus size={15} />
                        </button>
                        <span className="w-7 text-center font-headline font-black text-lg tabular-nums" style={{ color: n ? DORADO : 'rgba(255,255,255,0.35)' }}>{n}</span>
                        <button onClick={() => onCambiar(j.participanteId, n + 1)} disabled={faltan <= 0}
                          aria-label={`Sumar un gol a ${j.name}`}
                          className="w-9 h-9 rounded-lg flex items-center justify-center disabled:opacity-30"
                          style={{ background: 'rgba(68,243,169,0.15)', color: VERDE }}>
                          <Plus size={15} />
                        </button>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
            <p className="text-[11px] text-white/50 px-1 pt-3">
              Se guarda al tocar. Un autogol del rival no se le anota a nadie.
            </p>
          </div>

          <div className="p-3" style={{ background: '#0a0e14' }}>
            <button onClick={onCerrar} className="btn-primary w-full py-3 rounded-xl text-sm font-bold">Listo</button>
          </div>
        </div>
      </div>
    </Capa>
  );
}
