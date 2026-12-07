import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { Capa } from '../../components/Capa';
import { MAX_CHARLA, alternarLeccion, leccionesDeCharla } from '../../lib/charla';
import { FASES, FORMACIONES, LECCIONES, PUESTOS, faseDe, modoDe, sirveEn, type Fase, type Formacion, type Leccion } from '../../lib/tactica';
import { leerFormacion } from '../../lib/tacticaGuardado';
import { cn } from '../../lib/utils';

interface Props {
  inicial: string[];
  onGuardar: (ids: string[]) => Promise<boolean>;
  onCerrar: () => void;
}

/** Para elegir las jugadas de la charla: por formación y momento del juego. */
export function ModalCharla({ inicial, onGuardar, onCerrar }: Props) {
  const [elegidas, setElegidas] = useState(inicial);
  const [formacion, setFormacion] = useState<Formacion>(leerFormacion);
  const [fase, setFase] = useState<Fase>('defender');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', alTeclear);
    return () => window.removeEventListener('keydown', alTeclear);
  }, [onCerrar]);

  const enFase = LECCIONES.filter((l) => sirveEn(l, formacion) && faseDe(l) === fase);
  const grupos = [
    { nombre: 'Para todo el equipo', lista: enFase.filter((l) => modoDe(l) === 'equipo') },
    { nombre: 'Para un puesto', lista: enFase.filter((l) => modoDe(l) === 'puesto') },
  ].filter((g) => g.lista.length > 0);
  const llena = elegidas.length >= MAX_CHARLA;
  const sinCambios = elegidas.join() === inicial.join();
  const puestos = (l: Leccion) => PUESTOS.filter((p) => l.puestos?.includes(p.id)).map((p) => p.nombre).join(', ');

  const guardar = async () => {
    setGuardando(true);
    const ok = await onGuardar(elegidas);
    setGuardando(false);
    if (ok) onCerrar();
  };

  return (
    <Capa>
      <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4 bg-black/70" onClick={onCerrar}>
        <div role="dialog" aria-modal="true" aria-labelledby="titulo-charla" onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-lg h-[90dvh] sm:h-[min(44rem,90dvh)] flex flex-col rounded-t-3xl sm:rounded-3xl overflow-hidden" style={{ background: '#181c22' }}>
          <div className="p-4 pb-3 space-y-3 shrink-0">
            <div className="flex items-center justify-between gap-2">
              <h2 id="titulo-charla" className="font-headline font-bold text-lg text-white">Jugadas para la charla</h2>
              <button type="button" onClick={onCerrar} aria-label="Cerrar" autoFocus
                className="w-11 h-11 -m-2 rounded-xl flex items-center justify-center text-white/60 hover:text-white cursor-pointer"><X size={20} /></button>
            </div>
            <div className="flex rounded-full bg-white/5 p-1" role="group" aria-label="Formación">
              {FORMACIONES.map((f) => (
                <button key={f.id} type="button" aria-pressed={formacion === f.id} onClick={() => setFormacion(f.id)}
                  className={cn('flex-1 h-10 rounded-full text-sm font-bold tabular-nums transition-colors cursor-pointer',
                    formacion === f.id ? 'bg-surface-highest text-white' : 'text-white/60 hover:text-white')}>
                  {f.nombre}
                </button>
              ))}
            </div>
            <div className="flex gap-2" role="group" aria-label="Momento del juego">
              {FASES.map((f) => (
                <button key={f.id} type="button" aria-pressed={fase === f.id} onClick={() => setFase(f.id)}
                  className={cn('flex-1 h-10 rounded-xl text-sm font-bold transition-colors cursor-pointer',
                    fase === f.id ? 'bg-soccer-green text-[#003822]' : 'bg-white/5 text-white/70 hover:text-white')}>
                  {f.nombre}
                </button>
              ))}
            </div>
          </div>

          <div key={formacion + fase} className="flex-1 min-h-0 overflow-y-auto px-4 pb-4 space-y-4">
            {grupos.map((g) => (
              <div key={g.nombre} role="group" aria-label={g.nombre}>
                <p className="text-xs font-bold text-white/50 mb-2">{g.nombre}</p>
                <div className="space-y-1.5">
                  {g.lista.map((l) => {
                    const puesta = elegidas.includes(l.id);
                    return (
                      <button key={l.id} type="button" role="checkbox" aria-checked={puesta} disabled={llena && !puesta}
                        onClick={() => setElegidas((ids) => alternarLeccion(ids, l.id))}
                        className={cn('w-full min-h-12 px-3 py-2 rounded-xl flex items-center gap-3 text-left transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-default',
                          puesta ? 'bg-soccer-green/10 ring-1 ring-inset ring-soccer-green/40' : 'bg-white/5 enabled:hover:bg-white/10')}>
                        <span className={cn('shrink-0 w-6 h-6 rounded-lg flex items-center justify-center', puesta ? 'bg-soccer-green text-[#003822]' : 'bg-white/10')}>
                          {puesta && <Check size={15} strokeWidth={3} />}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm font-bold text-white leading-tight">{l.titulo}</span>
                          {modoDe(l) === 'puesto' && <span className="block text-xs text-white/50">{puestos(l)}</span>}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="shrink-0 p-4 space-y-3 bg-surface-lowest" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
            {/* Las elegidas siempre a la vista, aunque sean de otra formación o momento. */}
            {elegidas.length > 0 && (
              <ul className="space-y-1" aria-label="Elegidas">
                {leccionesDeCharla(elegidas).map((l, i) => (
                  <li key={l.id} className="flex items-center gap-2 text-sm text-white/85">
                    <span className="font-bold tabular-nums text-soccer-green">{i + 1}.</span>
                    <span className="min-w-0 flex-1 truncate">{l.titulo}</span>
                    <button type="button" onClick={() => setElegidas((ids) => alternarLeccion(ids, l.id))} aria-label={`Quitar ${l.titulo}`}
                      className="shrink-0 w-9 h-9 -my-1 rounded-lg flex items-center justify-center text-white/50 hover:text-white cursor-pointer"><X size={15} /></button>
                  </li>
                ))}
              </ul>
            )}
            <button type="button" onClick={guardar} disabled={guardando || sinCambios} className="btn-primary w-full h-12 !py-0 flex items-center justify-center disabled:opacity-50">
              {guardando ? 'Guardando…' : elegidas.length === 0 && inicial.length > 0 ? 'Quitar la charla' : `Guardar charla (${elegidas.length} de ${MAX_CHARLA})`}
            </button>
          </div>
        </div>
      </div>
    </Capa>
  );
}
