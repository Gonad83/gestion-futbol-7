import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Plus, Wand2, X } from 'lucide-react';
import { Capa } from './Capa';
import { aviso } from '../lib/avisos';
import { copiarTexto } from '../lib/copiarTexto';
import type { EstadoConvocatoria } from '../lib/convocatoria';
import {
  FORMACIONES, FORMACION_INICIAL, armarFormacion, limpiarTitulares, lineasDe, separarPlantel, textoFormacion,
  type FormacionGuardada, type Inscrito, type Titulares,
} from '../lib/formacionInterGen';

/**
 * Formación de un partido del Inter Generaciones. Solo entran los inscritos con
 * la cuota pagada que no avisaron que faltan. La arman el capitán y los
 * subcapitanes; el resto del equipo la ve.
 */

const VERDE = '#44f3a9';
const DORADO = '#ffd08b';

type Props = {
  titulo: string;
  cuando: string;
  plantel: Inscrito[];
  respuestas: Map<string, EstadoConvocatoria>;
  guardada?: FormacionGuardada;
  miJugadorId: string | null;
  puedeEditar: boolean;
  onGuardar: (f: FormacionGuardada) => Promise<boolean>;
  onCerrar: () => void;
};

type Seleccion = { tipo: 'cancha'; i: number } | { tipo: 'banca'; id: string } | null;

const iniciales = (name: string) => name.split(' ').filter(Boolean).slice(0, 2).map(p => p[0]!.toUpperCase()).join('');
const nombreCorto = (name: string) => { const p = name.trim().split(/\s+/); return p.length > 1 ? `${p[0]} ${p[p.length - 1]![0]}.` : p[0]; };

export default function FormacionInterGen({ titulo, cuando, plantel, respuestas, guardada, miJugadorId, puedeEditar, onGuardar, onCerrar }: Props) {
  const { disponibles, sinPagar, noPueden } = useMemo(() => separarPlantel(plantel, respuestas), [plantel, respuestas]);
  const porId = useMemo(() => new Map(disponibles.map(j => [j.participanteId, j])), [disponibles]);

  const [formacion, setFormacion] = useState(guardada?.formation ?? FORMACION_INICIAL);
  // Sin formación guardada, el capitán parte de una armada sola.
  const [titulares, setTitulares] = useState<Titulares>(() => (guardada
    ? limpiarTitulares(guardada.starters, guardada.formation, disponibles)
    : puedeEditar ? armarFormacion(disponibles, FORMACION_INICIAL, respuestas) : []));
  const [sel, setSel] = useState<Seleccion>(null);
  const [sucio, setSucio] = useState(!guardada);
  const [guardando, setGuardando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [onCerrar]);

  const hayFormacion = !!guardada || puedeEditar;
  const enCancha = new Set(titulares.filter(Boolean));
  const banca = disponibles.filter(j => !enCancha.has(j.participanteId)).sort((a, b) => a.name.localeCompare(b.name));
  const lineas = lineasDe(formacion);
  const faltan = titulares.filter(t => !t).length;

  const cambiar = (nuevos: Titulares) => { setTitulares(nuevos); setSucio(true); setSel(null); };

  const tocarCancha = (i: number) => {
    if (!puedeEditar) return;
    if (sel?.tipo === 'banca') {
      const n = [...titulares]; n[i] = sel.id; cambiar(n);
    } else if (sel?.tipo === 'cancha') {
      if (sel.i === i) { setSel(null); return; }
      const n = [...titulares]; [n[i], n[sel.i]] = [n[sel.i] ?? null, n[i] ?? null]; cambiar(n);
    } else {
      setSel({ tipo: 'cancha', i });
    }
  };

  const tocarBanca = (id: string) => {
    if (!puedeEditar) return;
    if (sel?.tipo === 'cancha') {
      const n = [...titulares]; n[sel.i] = id; cambiar(n);
    } else {
      setSel(sel?.tipo === 'banca' && sel.id === id ? null : { tipo: 'banca', id });
    }
  };

  const sacar = () => {
    if (sel?.tipo !== 'cancha') return;
    const n = [...titulares]; n[sel.i] = null; cambiar(n);
  };

  const elegirFormacion = (f: string) => {
    if (f === formacion) return;
    setFormacion(f);
    cambiar(limpiarTitulares(titulares, f, disponibles));
  };

  const guardar = async () => {
    setGuardando(true);
    const ok = await onGuardar({ formation: formacion, starters: titulares });
    setGuardando(false);
    if (ok) { setSucio(false); aviso.ok('Formación guardada'); }
  };

  const copiar = async () => {
    if (await copiarTexto(textoFormacion(titulo, cuando, formacion, titulares, disponibles))) {
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } else {
      aviso.error('No se pudo copiar la formación');
    }
  };

  /** Dónde va cada puesto: el arquero abajo, los delanteros arriba. */
  const lugar = (i: number): React.CSSProperties => {
    let desde = 0, linea = 0, pos = 0;
    for (let l = 0; l < lineas.length; l++) {
      if (i < desde + lineas[l]!) { linea = l; pos = i - desde; break; }
      desde += lineas[l]!;
    }
    return {
      position: 'absolute',
      bottom: `${5 + (linea / Math.max(lineas.length - 1, 1)) * 70}%`,
      left: `${(100 / (lineas[linea]! + 1)) * (pos + 1)}%`,
      transform: 'translateX(-50%)',
    };
  };

  const ayuda = sel?.tipo === 'cancha'
    ? (titulares[sel.i] ? 'Toca otro puesto para cambiarlos, o a alguien de la banca para que entre.' : 'Toca a alguien de la banca para ponerlo en este puesto.')
    : sel?.tipo === 'banca' ? 'Toca el puesto de la cancha donde va.'
    : 'Toca un puesto y después a quien va ahí.';

  return (
    <Capa>
      <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4"
        style={{ background: 'rgba(0,0,0,0.75)' }} onClick={onCerrar}>
        <div role="dialog" aria-modal="true" aria-label={`Formación: ${titulo}`}
          className="w-full sm:max-w-md max-h-[92vh] flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden"
          style={{ background: '#181c22' }} onClick={e => e.stopPropagation()}>
          <div className="px-5 pt-5 pb-4" style={{ background: '#0a0e14' }}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-soccer-green">Formación{hayFormacion ? ` · ${formacion}` : ''}</p>
                <h2 className="font-headline font-bold text-lg text-white leading-tight">{titulo}</h2>
                <p className="text-xs text-white/60 mt-0.5">{cuando}</p>
              </div>
              <button onClick={onCerrar} aria-label="Cerrar" className="p-2 rounded-full text-white/70 hover:text-white shrink-0"
                style={{ background: 'rgba(255,255,255,0.08)' }}>
                <X size={18} />
              </button>
            </div>
            {puedeEditar && (
              <div className="flex items-center gap-1.5 mt-4 flex-wrap">
                {FORMACIONES.map(f => (
                  <button key={f} onClick={() => elegirFormacion(f)} aria-pressed={f === formacion}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap transition-all"
                    style={f === formacion ? { background: VERDE, color: '#003822' } : { background: '#262a31', color: 'rgba(255,255,255,0.75)' }}>
                    {f}
                  </button>
                ))}
                <button onClick={() => cambiar(armarFormacion(disponibles, formacion, respuestas))}
                  title="Arma la formación sola, por puesto y estrellas"
                  className="ml-auto flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap text-white/80 hover:text-white"
                  style={{ background: '#262a31' }}>
                  <Wand2 size={13} /> Armar sola
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-3">
            {!hayFormacion ? (
              <p className="text-sm text-white/60 text-center py-10 px-4">El capitán todavía no arma la formación de este partido.</p>
            ) : disponibles.length === 0 ? (
              <p className="text-sm text-white/60 text-center py-10 px-4">
                Todavía no hay jugadores con la cuota pagada para este partido. Marca los pagos en la pestaña Jugadores.
              </p>
            ) : (
              <>
                {/* Cancha */}
                <div className="relative w-full rounded-2xl overflow-hidden" aria-label="Cancha"
                  style={{ aspectRatio: '4 / 5', background: 'repeating-linear-gradient(180deg, #0f3d2a 0 12.5%, #11472f 12.5% 25%)' }}>
                  <div aria-hidden className="absolute inset-2 rounded-xl" style={{ boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.22)' }} />
                  <div aria-hidden className="absolute left-2 right-2 top-1/2" style={{ height: 1.5, background: 'rgba(255,255,255,0.22)' }} />
                  <div aria-hidden className="absolute left-1/2 top-1/2 rounded-full"
                    style={{ width: '24%', aspectRatio: '1', transform: 'translate(-50%,-50%)', boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.22)' }} />
                  <div aria-hidden className="absolute left-1/2 bottom-2 rounded-t-lg"
                    style={{ width: '44%', height: '13%', transform: 'translateX(-50%)', boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.22)' }} />
                  <div aria-hidden className="absolute left-1/2 top-2 rounded-b-lg"
                    style={{ width: '44%', height: '13%', transform: 'translateX(-50%)', boxShadow: 'inset 0 0 0 1.5px rgba(255,255,255,0.22)' }} />

                  {titulares.map((id, i) => {
                    const j = id ? porId.get(id) : undefined;
                    const elegido = sel?.tipo === 'cancha' && sel.i === i;
                    const soyYo = !!j && j.id === miJugadorId;
                    return (
                      <button key={i} onClick={() => tocarCancha(i)} disabled={!puedeEditar} style={lugar(i)}
                        aria-label={j ? `${j.name}, titular` : 'Puesto vacío'} aria-pressed={puedeEditar ? elegido : undefined}
                        className="flex flex-col items-center gap-1 w-[22%] disabled:cursor-default">
                        <span className="w-11 h-11 rounded-full overflow-hidden flex items-center justify-center text-xs font-bold transition-all"
                          style={{
                            background: j ? '#0a0e14' : 'rgba(10,14,20,0.45)',
                            color: j ? VERDE : 'rgba(255,255,255,0.7)',
                            boxShadow: elegido ? `0 0 0 3px ${DORADO}` : soyYo ? `0 0 0 2.5px ${VERDE}` : j ? '0 0 0 2px rgba(255,255,255,0.85)' : 'inset 0 0 0 1.5px rgba(255,255,255,0.5)',
                          }}>
                          {j ? (j.photo_url ? <img src={j.photo_url} alt="" className="w-full h-full object-cover" /> : iniciales(j.name)) : <Plus size={16} />}
                        </span>
                        <span className="max-w-full truncate px-1.5 py-0.5 rounded-md text-[10px] font-bold leading-tight"
                          style={{ background: 'rgba(10,14,20,0.8)', color: soyYo ? VERDE : '#fff' }}>
                          {j ? nombreCorto(j.name) : i === 0 ? 'Arco' : 'Libre'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {puedeEditar && (
                  <div className="flex items-center justify-between gap-3 px-1">
                    <p className="text-xs text-white/60">{ayuda}</p>
                    {sel?.tipo === 'cancha' && titulares[sel.i] && (
                      <button onClick={sacar} className="shrink-0 px-3 py-1.5 rounded-lg text-xs font-bold text-white/80 hover:text-white" style={{ background: '#262a31' }}>
                        A la banca
                      </button>
                    )}
                  </div>
                )}

                {/* Banca */}
                <section aria-label="Banca">
                  <h3 className="px-1 mb-1.5 text-[11px] font-bold uppercase tracking-[0.15em] text-white/70">Banca ({banca.length})</h3>
                  {banca.length === 0 ? (
                    <p className="text-xs text-white/50 px-1">No queda nadie en la banca.</p>
                  ) : (
                    <div className="flex flex-wrap gap-1.5">
                      {banca.map(j => {
                        const elegido = sel?.tipo === 'banca' && sel.id === j.participanteId;
                        return (
                          <button key={j.participanteId} onClick={() => tocarBanca(j.participanteId)} disabled={!puedeEditar}
                            aria-pressed={puedeEditar ? elegido : undefined}
                            className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full text-xs font-semibold transition-all disabled:cursor-default"
                            style={elegido ? { background: DORADO, color: '#3d2a00' } : { background: '#1c2026', color: j.id === miJugadorId ? VERDE : '#fff' }}>
                            <span className="w-7 h-7 rounded-full overflow-hidden flex items-center justify-center text-[10px] font-bold shrink-0"
                              style={{ background: 'rgba(68,243,169,0.12)', color: VERDE }}>
                              {j.photo_url ? <img src={j.photo_url} alt="" className="w-full h-full object-cover" /> : iniciales(j.name)}
                            </span>
                            {j.name}
                            {respuestas.get(j.id) === 'va' && <Check size={12} aria-label="confirmado" />}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>
              </>
            )}

            {hayFormacion && (sinPagar.length > 0 || noPueden.length > 0) && (
              <div className="rounded-2xl p-3 text-xs text-white/60 space-y-1" style={{ background: '#1c2026' }}>
                <p className="font-bold text-white/80">Fuera de esta formación</p>
                {sinPagar.length > 0 && <p><span style={{ color: '#f87171' }}>Cuota pendiente:</span> {sinPagar.map(j => j.name).join(', ')}</p>}
                {noPueden.length > 0 && <p><span style={{ color: DORADO }}>No pueden ir:</span> {noPueden.map(j => j.name).join(', ')}</p>}
              </div>
            )}
          </div>

          {hayFormacion && disponibles.length > 0 && (
            <div className="p-3 flex gap-2" style={{ background: '#0a0e14' }}>
              <button onClick={copiar}
                className="flex-1 flex items-center justify-center gap-2 py-3 rounded-xl text-sm font-bold transition-all hover:brightness-110 active:scale-95"
                style={copiado ? { background: 'rgba(68,243,169,0.15)', color: VERDE }
                  : puedeEditar && sucio ? { background: '#262a31', color: '#fff' }
                  : { background: 'linear-gradient(135deg,#44f3a9,#00d68f)', color: '#003822' }}>
                {copiado ? <Check size={17} /> : <Copy size={17} />}
                {copiado ? 'Copiada' : puedeEditar && sucio ? 'Copiar' : 'Copiar para WhatsApp'}
              </button>
              {puedeEditar && sucio && (
                <button onClick={guardar} disabled={guardando}
                  className="flex-[2] py-3 rounded-xl text-sm font-bold transition-all hover:brightness-110 active:scale-95 disabled:opacity-50"
                  style={{ background: 'linear-gradient(135deg,#44f3a9,#00d68f)', color: '#003822' }}>
                  {guardando ? 'Guardando…' : faltan ? `Guardar (${faltan === 1 ? 'falta 1 puesto' : `faltan ${faltan} puestos`})` : 'Guardar formación'}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </Capa>
  );
}
