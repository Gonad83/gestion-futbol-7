import { useEffect } from 'react';
import { X } from 'lucide-react';
import { Capa } from './Capa';
import Escudo from './EscudoInterGen';
import { NOSOTROS } from '../lib/programaInterGen';
import type { FichaEquipo, PartidoDeEquipo } from '../lib/fichaEquipoInterGen';

/**
 * Ficha de un equipo del Inter Generaciones: de qué generación es, cómo viene
 * en su grupo, cuándo juega con nosotros y el resto de sus partidos.
 */

const VERDE = '#44f3a9';
const ORO = '#ffd08b';
const PLATA = '#9acbff';
const ROJO = '#f87171';

const decimal = (n: number) => n.toFixed(1).replace('.0', '').replace('.', ',');
const cuando = (p: PartidoDeEquipo) => `${p.dia.split(' ')[0]} · ${p.hora} · Cancha ${p.cancha}`;

export default function FichaEquipoInterGen({ ficha, onCerrar }: { ficha: FichaEquipo; onCerrar: () => void }) {
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onCerrar]);

  const { equipo, fila, partidos, aniosDespues } = ficha;
  const nosotros = equipo === NOSOTROS;
  const conNosotros = partidos.filter(p => p.conNosotros);
  const jugo = fila.pj > 0;

  return (
    <Capa>
      <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4"
        style={{ background: 'rgba(0,0,0,0.75)' }} onClick={onCerrar}>
        <div role="dialog" aria-modal="true" aria-label={`Ficha de ${equipo}`}
          className="w-full sm:max-w-md max-h-[90vh] flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden"
          style={{ background: '#181c22' }} onClick={e => e.stopPropagation()}>
          <div className="px-5 pt-5 pb-4" style={{ background: '#0a0e14' }}>
            <div className="flex items-start gap-3">
              <Escudo equipo={equipo} size={52} />
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em]" style={{ color: nosotros ? VERDE : ORO }}>
                  {nosotros ? 'Nosotros' : conNosotros.length ? 'Rival' : 'Equipo'}
                </p>
                <h2 className={`font-headline font-bold text-xl leading-tight ${nosotros ? 'text-soccer-green' : 'text-white'}`}>{equipo}</h2>
                <p className="text-xs text-white/60 mt-0.5">Generación {fila.generacion} · {ficha.grupo}</p>
              </div>
              <button onClick={onCerrar} aria-label="Cerrar" className="p-2 rounded-full text-white/70 hover:text-white shrink-0"
                style={{ background: 'rgba(255,255,255,0.08)' }}>
                <X size={18} />
              </button>
            </div>
            {!!aniosDespues && (
              <p className="mt-3 text-sm text-white/80">
                Egresaron {Math.abs(aniosDespues) === 1 ? '1 año' : `${Math.abs(aniosDespues)} años`} {aniosDespues > 0 ? 'después' : 'antes'} que nosotros.
              </p>
            )}
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-3">
            {/* Cómo viene */}
            <div>
              <div className="grid grid-cols-4 gap-2">
                <Dato valor={jugo ? `${fila.puesto}.º` : '–'} etiqueta="del grupo" />
                <Dato valor={String(fila.pts)} etiqueta="puntos" />
                <Dato valor={`${fila.g}-${fila.e}-${fila.p}`} etiqueta="G-E-P" />
                <Dato valor={`${fila.gf}:${fila.gc}`} etiqueta="goles" />
              </div>
              <p className="text-xs text-white/60 px-1 pt-2">
                {jugo
                  ? `En ${fila.pj === 1 ? '1 partido' : `${fila.pj} partidos`} de grupo: ${decimal(fila.gf / fila.pj)} ${fila.gf === fila.pj ? 'gol' : 'goles'} a favor y ${decimal(fila.gc / fila.pj)} en contra por partido.`
                  : 'Todavía no juega: los números aparecen con su primer resultado.'}
              </p>
            </div>

            {/* Con nosotros */}
            {!nosotros && (
              <div className="rounded-2xl p-4" style={{ background: 'rgba(68,243,169,0.10)' }}>
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-soccer-green mb-1.5">Con nosotros</p>
                {conNosotros.length === 0 ? (
                  <p className="text-sm text-white/80">
                    No nos toca en el grupo: solo podríamos cruzarnos en las copas.
                  </p>
                ) : conNosotros.map(p => (
                  <div key={p.codigo} className="flex items-center justify-between gap-3 py-0.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white">
                        {/* El marcador viene desde su lado: si ellos perdieron, ganamos nosotros. */}
                        {p.estado === 'P' ? 'Les ganamos' : p.estado === 'G' ? 'Nos ganaron' : p.estado === 'E' ? 'Empatamos' : p.noJugado ? 'No se jugó' : cuando(p)}
                        {p.penales ? ' por penales' : ''}
                      </p>
                      <p className="text-[11px] text-white/60">
                        {p.estado ? cuando(p) : p.llave ? `Copa ${p.copa === 'oro' ? 'Oro' : 'Plata'} · ${p.llave}` : `${ficha.grupo} · ${p.codigo}`}
                      </p>
                    </div>
                    {p.estado && (
                      <span className="font-headline font-black text-2xl text-white tabular-nums whitespace-nowrap">
                        {p.contra}<span className="text-white/35 mx-1">–</span>{p.favor}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Sus partidos */}
            <div>
              <p className="px-1 pb-1.5 text-xs font-bold text-white/70">{nosotros ? 'Nuestros partidos' : 'Sus partidos'}</p>
              <ul className="rounded-2xl overflow-hidden" style={{ background: '#1c2026' }}>
                {partidos.map((p, i) => (
                  <li key={p.codigo} className="flex items-center gap-2.5 px-3 py-2.5"
                    style={p.conNosotros ? { background: 'rgba(68,243,169,0.10)' } : i % 2 ? { background: 'rgba(255,255,255,0.03)' } : undefined}>
                    <span className="w-[52px] shrink-0 leading-tight">
                      <span className="block text-[10px] font-bold uppercase tracking-wider text-white/50">{p.dia.slice(0, 3)}</span>
                      <span className="block text-xs font-bold text-white/80 tabular-nums">{p.hora}</span>
                    </span>
                    <Escudo equipo={p.rival} size={26} />
                    <span className="flex-1 min-w-0">
                      <span className={`block truncate text-sm ${p.rival === NOSOTROS ? 'font-bold text-soccer-green' : p.rival ? 'text-white' : 'text-white/60'}`}>
                        {p.rival ?? p.rivalPendiente ?? 'Por definir'}
                      </span>
                      <span className="block text-[10px] text-white/50">
                        Cancha {p.cancha}
                        {p.copa && <span className="font-bold" style={{ color: p.copa === 'oro' ? ORO : PLATA }}> · {p.llave?.startsWith('Final') ? p.llave : `Copa ${p.copa === 'oro' ? 'Oro' : 'Plata'} · ${p.llave}`}</span>}
                      </span>
                    </span>
                    {p.estado ? (
                      <span className="shrink-0 text-right leading-tight">
                        <span className="block font-headline font-black text-white tabular-nums">{p.favor}–{p.contra}</span>
                        <span className="block text-[10px] font-bold uppercase tracking-wider"
                          style={{ color: p.estado === 'G' ? VERDE : p.estado === 'P' ? ROJO : 'rgba(255,255,255,0.6)' }}>
                          {p.estado === 'G' ? 'Ganó' : p.estado === 'P' ? 'Perdió' : 'Empató'}{p.penales ? ' (pen.)' : ''}
                        </span>
                      </span>
                    ) : (
                      <span className="shrink-0 text-[10px] font-bold uppercase tracking-wider text-white/40">{p.noJugado ? 'No se jugó' : 'Por jugar'}</span>
                    )}
                  </li>
                ))}
              </ul>
              <p className="text-[11px] text-white/50 px-1 pt-2">
                Los partidos de copa aparecen cuando se conoce el cruce.
              </p>
            </div>
          </div>

          <div className="p-3" style={{ background: '#0a0e14' }}>
            <button onClick={onCerrar} className="btn-primary w-full py-3 rounded-xl text-sm font-bold">Listo</button>
          </div>
        </div>
      </div>
    </Capa>
  );
}

function Dato({ valor, etiqueta }: { valor: string; etiqueta: string }) {
  return (
    <div className="rounded-2xl px-1 py-3 text-center" style={{ background: '#1c2026' }}>
      <p className="font-headline font-black text-lg text-white tabular-nums leading-none">{valor}</p>
      <p className="text-[10px] text-white/50 mt-1.5">{etiqueta}</p>
    </div>
  );
}
