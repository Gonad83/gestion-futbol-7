import { useMemo, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { aviso } from '../../lib/avisos';
import { fechaLarga } from '../../lib/fechasTorneo';
import { hoyLocal } from '../../lib/formato';
import { MAX_EQUIPOS, MIN_EQUIPOS, simular, textoGrupos, type DiaTorneo } from '../../lib/torneo';
import type { DatosTorneo } from '../../lib/api/torneos';

/** Próximo sábado y domingo: lo más común para un torneo corto. */
function proximoFinde(): DiaTorneo[] {
  const sabado = new Date();
  sabado.setDate(sabado.getDate() + ((6 - sabado.getDay() + 7) % 7 || 7));
  const domingo = new Date(sabado);
  domingo.setDate(domingo.getDate() + 1);
  return [sabado, domingo].map(d => ({ fecha: hoyLocal(d), desde: '09:00', hasta: '19:00' }));
}

const diaSiguiente = (dia?: DiaTorneo): DiaTorneo => {
  if (!dia) return proximoFinde()[0];
  const d = new Date(`${dia.fecha}T12:00:00`);
  d.setDate(d.getDate() + 1);
  return { ...dia, fecha: hoyLocal(d) };
};

const Campo = ({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) => (
  <label className="block">
    <span className="block text-sm font-semibold text-white mb-1.5">{titulo}</span>
    {children}
    {ayuda && <span className="block text-xs text-white/55 mt-1.5">{ayuda}</span>}
  </label>
);

export function FormularioTorneo({ inicial, textoBoton, onGuardar }: {
  inicial?: DatosTorneo; textoBoton: string; onGuardar: (datos: DatosTorneo) => Promise<void>;
}) {
  const [d, setD] = useState<DatosTorneo>(() => inicial ?? {
    nombre: '', lugar: '', cupo: 12, dias: proximoFinde(), canchas: 2, minutos: 45, copa_plata: true, tercer_lugar: false, info_inscripcion: '',
  });
  const [guardando, setGuardando] = useState(false);
  const poner = (cambios: Partial<DatosTorneo>) => setD(antes => ({ ...antes, ...cambios }));
  const ponerDia = (i: number, cambios: Partial<DiaTorneo>) => poner({ dias: d.dias.map((x, j) => (j === i ? { ...x, ...cambios } : x)) });

  const { cupo, dias, canchas, minutos, copa_plata, tercer_lugar } = d;
  const repetido = new Set(dias.map(x => x.fecha)).size !== dias.length;
  const diasListos = dias.length > 0 && !repetido && dias.every(x => x.fecha && x.desde && x.hasta && x.desde < x.hasta);
  const previa = useMemo(
    () => (diasListos ? simular(cupo, { dias, canchas, minutos, copa_plata, tercer_lugar }) : null),
    [cupo, dias, canchas, minutos, copa_plata, tercer_lugar, diasListos],
  );

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    if (d.nombre.trim().length < 3) return aviso.error('Ponle un nombre al torneo.');
    if (repetido) return aviso.error('Hay dos días con la misma fecha.');
    if (!diasListos) return aviso.error('Revisa los días: cada uno necesita fecha y una hora de término después de la de inicio.');
    setGuardando(true);
    try {
      await onGuardar({
        ...d, nombre: d.nombre.trim(), lugar: d.lugar?.trim() || null, info_inscripcion: d.info_inscripcion?.trim() || null,
        dias: [...d.dias].sort((a, b) => a.fecha.localeCompare(b.fecha)),
      });
    } catch (err) {
      aviso.error('No se pudo guardar: ' + (err as Error).message);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <form onSubmit={enviar} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo titulo="Nombre del torneo">
          <input className="input-field" required maxLength={80} value={d.nombre} onChange={e => poner({ nombre: e.target.value })} placeholder="Copa de Verano 2027" />
        </Campo>
        <Campo titulo="Dónde se juega">
          <input className="input-field" maxLength={120} value={d.lugar ?? ''} onChange={e => poner({ lugar: e.target.value })} placeholder="Club o dirección" />
        </Campo>
      </div>

      <div className="grid gap-4 grid-cols-2 sm:grid-cols-3">
        <Campo titulo="Equipos">
          <select className="input-field" value={cupo} onChange={e => poner({ cupo: Number(e.target.value) })}>
            {Array.from({ length: MAX_EQUIPOS - MIN_EQUIPOS + 1 }, (_, i) => MIN_EQUIPOS + i).map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </Campo>
        <Campo titulo="Canchas">
          <select className="input-field" value={canchas} onChange={e => poner({ canchas: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </Campo>
        <Campo titulo="Un partido cada" ayuda="Juego, entretiempo y cambio de equipos.">
          <select className="input-field" value={minutos} onChange={e => poner({ minutos: Number(e.target.value) })}>
            {[...new Set([20, 25, 30, 35, 40, 45, 50, 60, 75, 90, minutos])].sort((a, b) => a - b).map(n => <option key={n} value={n}>{n} minutos</option>)}
          </select>
        </Campo>
      </div>

      <fieldset>
        <legend className="text-sm font-semibold text-white mb-1.5">Días y horarios</legend>
        <div className="space-y-2">
          {dias.map((x, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_auto] sm:grid-cols-[1.4fr_1fr_1fr_auto] gap-2 items-center rounded-2xl bg-surface-low p-2">
              <input type="date" aria-label={`Fecha del día ${i + 1}`} className="input-field [color-scheme:dark] col-span-3 sm:col-span-1" value={x.fecha} onChange={e => ponerDia(i, { fecha: e.target.value })} />
              <input type="time" aria-label={`Primer partido del día ${i + 1}`} className="input-field [color-scheme:dark]" value={x.desde} onChange={e => ponerDia(i, { desde: e.target.value })} />
              <input type="time" aria-label={`Hora de término del día ${i + 1}`} className="input-field [color-scheme:dark]" value={x.hasta} onChange={e => ponerDia(i, { hasta: e.target.value })} />
              <button type="button" aria-label={`Quitar el día ${i + 1}`} disabled={dias.length === 1} onClick={() => poner({ dias: dias.filter((_, j) => j !== i) })}
                className="w-11 h-11 flex items-center justify-center rounded-xl text-white/55 hover:text-red-400 disabled:opacity-30 transition-colors">
                <Trash2 size={17} />
              </button>
            </div>
          ))}
        </div>
        {dias.length < 4 && (
          <button type="button" onClick={() => poner({ dias: [...dias, diaSiguiente(dias.at(-1))] })} className="mt-2 flex items-center gap-1.5 py-2 text-sm font-semibold text-soccer-green">
            <Plus size={16} /> Agregar día
          </button>
        )}
      </fieldset>

      <div className="space-y-3">
        {([
          ['copa_plata', 'Copa Plata', 'Los que no clasifican a la Copa Oro siguen jugando por otra copa.'],
          ['tercer_lugar', 'Partido por el tercer lugar', 'Se juega antes de la final.'],
        ] as const).map(([campo, titulo, ayuda]) => (
          <label key={campo} className="flex items-start gap-3 cursor-pointer">
            <input type="checkbox" className="mt-0.5 w-5 h-5 accent-[#44f3a9] shrink-0" checked={d[campo]} onChange={e => poner({ [campo]: e.target.checked })} />
            <span><span className="block text-sm font-semibold text-white">{titulo}</span><span className="block text-xs text-white/55">{ayuda}</span></span>
          </label>
        ))}
      </div>

      <Campo titulo="Valor de la inscripción y cómo pagarla" ayuda="Lo ven los equipos al inscribirse. El pago te llega directo a ti, no pasa por la app.">
        <textarea className="input-field min-h-24" maxLength={600} value={d.info_inscripcion ?? ''} onChange={e => poner({ info_inscripcion: e.target.value })} placeholder="$80.000 por equipo. Se paga por transferencia antes del viernes." />
      </Campo>

      {previa && (
        <div role="status" className={`rounded-2xl p-4 text-sm ${previa.horario.ok ? 'bg-soccer-green/10 text-white/85' : 'bg-red-500/10 text-red-200'}`}>
          {previa.horario.ok ? (
            <>
              <p className="font-semibold text-white">Con {cupo} equipos: {textoGrupos(previa.formato.grupos)}, {previa.total} partidos.</p>
              <p className="mt-0.5">Terminaría el {fechaLarga(previa.horario.termina.fecha)} a las {previa.horario.termina.hora}.
                {previa.horario.seguidos > 0 && ' Va apretado: algunos equipos jugarían dos partidos seguidos.'}</p>
            </>
          ) : (
            <>
              <p className="font-semibold text-white">Con {cupo} equipos son {previa.total} partidos y en este horario no caben.</p>
              <p className="mt-0.5">Hay espacio para {previa.horario.caben}, y las copas tienen que esperar a que terminen los grupos. Suma una cancha, más horas u otro día.</p>
            </>
          )}
        </div>
      )}

      <button type="submit" disabled={guardando} className="btn-primary w-full sm:w-auto">{guardando ? 'Guardando…' : textoBoton}</button>
    </form>
  );
}
