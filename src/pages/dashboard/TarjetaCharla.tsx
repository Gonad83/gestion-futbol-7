import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, ChevronRight, GraduationCap, Pencil, Play, Plus, Share2 } from 'lucide-react';
import type { PartidoDash } from '../../lib/api/dashboard';
import { leccionesDeCharla, textoCharla } from '../../lib/charla';
import { FASES, faseDe } from '../../lib/tactica';
import { leerVistas } from '../../lib/tacticaGuardado';
import { ModalCharla } from './ModalCharla';

interface Props {
  partido: PartidoDash;
  puedeEditar: boolean;
  /** Devuelve si quedó guardada. */
  onGuardar: (ids: string[]) => Promise<boolean>;
}

/**
 * Las jugadas que el capitán quiere que todos vean antes del partido. El
 * jugador las abre desde aquí; el capitán las elige y las manda por WhatsApp.
 */
export default function TarjetaCharla({ partido, puedeEditar, onGuardar }: Props) {
  const [eligiendo, setEligiendo] = useState(false);
  const [vistas] = useState(leerVistas);
  const lecciones = leccionesDeCharla(partido.charla);
  if (lecciones.length === 0 && !puedeEditar) return null;

  const porVer = lecciones.filter((l) => !vistas.includes(l.id)).length;
  const bajada = lecciones.length === 0
    ? 'Elige hasta 3 jugadas para que el equipo las vea antes del partido'
    : porVer === 0 ? 'Ya las viste todas' : porVer === 1 ? 'Te falta ver 1 jugada' : `Te faltan ver ${porVer} jugadas`;

  return (
    <section className="glass-card" aria-label="Charla previa">
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0" style={{ background: 'rgba(255,208,139,0.12)', color: '#ffd08b' }}>
          <GraduationCap size={17} />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-headline font-bold text-white leading-tight">Charla previa</h2>
          <p className="text-xs text-white/55 leading-snug">{bajada}</p>
        </div>
        {puedeEditar && lecciones.length > 0 && (
          <button type="button" onClick={() => setEligiendo(true)} aria-label="Cambiar las jugadas de la charla"
            className="shrink-0 w-11 h-11 -mr-2 rounded-xl flex items-center justify-center text-white/60 hover:text-white hover:bg-white/5 cursor-pointer">
            <Pencil size={16} />
          </button>
        )}
      </div>

      {lecciones.length > 0 && (
        <ol className="mt-3 space-y-2">
          {lecciones.map((l) => {
            const vista = vistas.includes(l.id);
            return (
              <li key={l.id}>
                <Link to={`/tactica?l=${l.id}`} className="flex items-center gap-3 min-h-14 px-3 py-2 rounded-2xl bg-white/5 hover:bg-white/10 transition-colors">
                  <span className="shrink-0 w-8 h-8 rounded-full flex items-center justify-center"
                    style={vista ? { background: 'rgba(68,243,169,0.15)', color: '#44f3a9' } : { background: '#44f3a9', color: '#003822' }}>
                    {vista ? <Check size={16} /> : <Play size={14} fill="currentColor" className="ml-0.5" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-headline font-bold text-sm text-white leading-tight">{l.titulo}</span>
                    <span className="block text-xs text-white/50">{FASES.find((f) => f.id === faseDe(l))!.nombre}{vista && ' · Vista'}</span>
                  </span>
                  <ChevronRight size={16} className="shrink-0 text-white/35" />
                </Link>
              </li>
            );
          })}
        </ol>
      )}

      {puedeEditar && (lecciones.length > 0 ? (
        <a href={`https://api.whatsapp.com/send?text=${encodeURIComponent(textoCharla(partido, lecciones, window.location.origin))}`}
          target="_blank" rel="noopener noreferrer"
          className="mt-3 h-12 rounded-xl flex items-center justify-center gap-2 text-sm font-bold text-soccer-green bg-soccer-green/10 hover:bg-soccer-green/15 transition-colors">
          <Share2 size={16} /> Compartir por WhatsApp
        </a>
      ) : (
        <button type="button" onClick={() => setEligiendo(true)}
          className="mt-3 w-full h-12 rounded-xl flex items-center justify-center gap-2 text-sm font-bold text-soccer-green bg-soccer-green/10 hover:bg-soccer-green/15 transition-colors cursor-pointer">
          <Plus size={16} /> Elegir jugadas
        </button>
      ))}

      {eligiendo && (
        <ModalCharla inicial={lecciones.map((l) => l.id)} onGuardar={onGuardar} onCerrar={() => setEligiendo(false)} />
      )}
    </section>
  );
}
