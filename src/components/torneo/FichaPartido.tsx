import { useEffect, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import { aviso, confirmar } from '../../lib/avisos';
import { fechaLarga } from '../../lib/fechasTorneo';
import { choques, jugado, ladoDe, nombrePartido, type EquipoTorneo, type EstadoTorneo, type Lado, type PartidoTorneo } from '../../lib/torneo';
import { Capa } from '../Capa';
import { EscudoEquipo } from './VistaTorneo';

type Props = {
  partido: PartidoTorneo;
  equipos: EquipoTorneo[];
  partidos: PartidoTorneo[];
  estado: EstadoTorneo;
  minutos: number;
  canchas: number;
  onGuardar: (cambios: Partial<PartidoTorneo>) => Promise<boolean>;
  onCerrar: () => void;
};

/** Anotar el resultado de un partido o cambiarle la hora y la cancha. */
export function FichaPartido({ partido, equipos, partidos, estado, minutos, canchas, onGuardar, onCerrar }: Props) {
  const [goles, setGoles] = useState({ local: partido.goles_local ?? 0, visita: partido.goles_visita ?? 0 });
  const [penales, setPenales] = useState<Lado | null>(partido.penales);
  const [horario, setHorario] = useState({ fecha: partido.fecha ?? '', hora: partido.hora ?? '', cancha: partido.cancha ?? 1 });
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const cerrar = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', cerrar);
    return () => window.removeEventListener('keydown', cerrar);
  }, [onCerrar]);

  const lados = { local: ladoDe(partido, 'local', { equipos, estado }), visita: ladoDe(partido, 'visita', { equipos, estado }) };
  const conEquipos = Boolean(lados.local.id && lados.visita.id);
  const aPenales = partido.fase !== 'grupo' && goles.local === goles.visita;

  const guardar = async (cambios: Partial<PartidoTorneo>, cerrar = true) => {
    setGuardando(true);
    const ok = await onGuardar(cambios);
    setGuardando(false);
    if (ok && cerrar) onCerrar();
  };

  const guardarResultado = () => {
    if (aPenales && !penales) return aviso.error('Terminó empatado: marca quién ganó en los penales.');
    return guardar({ goles_local: goles.local, goles_visita: goles.visita, penales: aPenales ? penales : null });
  };
  const borrarResultado = async () => {
    if (await confirmar('¿Borrar este resultado?', { peligro: true, textoConfirmar: 'Borrar' })) {
      await guardar({ goles_local: null, goles_visita: null, penales: null });
    }
  };
  const guardarHorario = async () => {
    if (!horario.fecha || !horario.hora) return aviso.error('Falta la fecha o la hora.');
    const choque = choques({ ...partido, ...horario }, partidos, estado, minutos);
    if (choque && !(await confirmar(
      choque === 'cancha' ? 'Esa cancha ya tiene un partido a esa hora. ¿Lo cambio igual?' : 'Uno de los equipos ya juega a esa hora. ¿Lo cambio igual?',
      { textoConfirmar: 'Cambiar igual' },
    ))) return;
    await guardar(horario);
  };

  return (
    <Capa>
      <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4" onClick={onCerrar}>
        <div role="dialog" aria-modal="true" aria-labelledby="ficha-partido" onClick={e => e.stopPropagation()}
          className="fade-in w-full max-w-md max-h-[92dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]">
          <div className="flex items-start justify-between gap-3 mb-5">
            <div>
              <h2 id="ficha-partido" className="font-headline font-bold text-lg text-white">{nombrePartido(partido)}</h2>
              {partido.fecha && <p className="text-sm text-white/60 first-letter:uppercase">{fechaLarga(partido.fecha)} · {partido.hora} · Cancha {partido.cancha}</p>}
            </div>
            <button type="button" aria-label="Cerrar" onClick={onCerrar} className="w-11 h-11 -mt-2 -mr-2 flex items-center justify-center rounded-xl text-white/60 hover:text-white"><X size={20} /></button>
          </div>

          {conEquipos ? (
            <>
              <div className="space-y-3">
                {(['local', 'visita'] as const).map(lado => (
                  <div key={lado} className="flex items-center gap-3">
                    <EscudoEquipo nombre={lados[lado].nombre} size={34} />
                    <span className="flex-1 min-w-0 font-semibold text-white break-words">{lados[lado].texto}</span>
                    <button type="button" aria-label={`Quitar un gol a ${lados[lado].texto}`} disabled={goles[lado] === 0}
                      onClick={() => setGoles(g => ({ ...g, [lado]: g[lado] - 1 }))}
                      className="w-11 h-11 rounded-xl bg-surface-high flex items-center justify-center text-white disabled:opacity-30"><Minus size={18} /></button>
                    <output aria-label={`Goles de ${lados[lado].texto}`} className="w-9 text-center font-headline font-black text-3xl text-white tabular-nums">{goles[lado]}</output>
                    <button type="button" aria-label={`Sumar un gol a ${lados[lado].texto}`} disabled={goles[lado] === 99}
                      onClick={() => setGoles(g => ({ ...g, [lado]: g[lado] + 1 }))}
                      className="w-11 h-11 rounded-xl bg-soccer-green/15 flex items-center justify-center text-soccer-green"><Plus size={18} /></button>
                  </div>
                ))}
              </div>
              {aPenales && (
                <fieldset className="mt-5">
                  <legend className="text-sm font-semibold text-white mb-2">¿Quién ganó en los penales?</legend>
                  <div className="grid grid-cols-2 gap-2">
                    {(['local', 'visita'] as const).map(lado => (
                      <button key={lado} type="button" aria-pressed={penales === lado} onClick={() => setPenales(lado)}
                        className={`rounded-xl px-3 py-2.5 text-sm font-semibold break-words ${penales === lado ? 'bg-neon-gold text-[#3a2600]' : 'bg-surface-high text-white/80'}`}>
                        {lados[lado].texto}
                      </button>
                    ))}
                  </div>
                </fieldset>
              )}
              <button type="button" className="btn-primary w-full mt-5" disabled={guardando} onClick={guardarResultado}>Guardar resultado</button>
              {jugado(partido) && (
                <button type="button" disabled={guardando} onClick={borrarResultado} className="w-full py-3 mt-1 text-sm font-semibold text-red-400">Borrar resultado</button>
              )}
            </>
          ) : (
            <p className="rounded-2xl bg-surface-high p-4 text-sm text-white/75">
              {lados.local.texto} contra {lados.visita.texto}. Se puede anotar cuando se sepa quiénes juegan.
            </p>
          )}

          <details className="mt-4 border-t border-white/[0.06] pt-4">
            <summary className="cursor-pointer text-sm font-semibold text-white/80">Cambiar hora o cancha</summary>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <input type="date" aria-label="Fecha" className="input-field [color-scheme:dark] col-span-2" value={horario.fecha} onChange={e => setHorario(h => ({ ...h, fecha: e.target.value }))} />
              <input type="time" aria-label="Hora" className="input-field [color-scheme:dark]" value={horario.hora} onChange={e => setHorario(h => ({ ...h, hora: e.target.value }))} />
              <select aria-label="Cancha" className="input-field" value={horario.cancha} onChange={e => setHorario(h => ({ ...h, cancha: Number(e.target.value) }))}>
                {Array.from({ length: Math.max(canchas, horario.cancha) }, (_, i) => i + 1).map(n => <option key={n} value={n}>Cancha {n}</option>)}
              </select>
            </div>
            <button type="button" className="btn-secondary w-full mt-3" disabled={guardando} onClick={guardarHorario}>Guardar horario</button>
          </details>
        </div>
      </div>
    </Capa>
  );
}
