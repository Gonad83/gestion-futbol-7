import type { ReactNode } from 'react';
import { RotateCcw, Share2 } from 'lucide-react';
import type { Wrapped } from '../../lib/wrapped';
import { armarLaminas, resumenFinal } from './laminas';
import { Reproductor } from './Reproductor';

interface Props {
  wrapped: Wrapped;
  nombre: string;
  /** Apodo o nombre de pila: para hablarle de cerca. */
  corto: string;
  equipo: string;
  /** Hay algo encima (el video): la música y el avance esperan. */
  detenida: boolean;
  onCompartir: () => void;
  onCerrar: () => void;
  /** Para el capitán: elegir de quién ver el Wrapped. */
  selector?: ReactNode;
}

/** El Wrapped contado como una historia: avanza solo, se toca para adelantar o volver y se puede pausar. */
export function Historia({ wrapped, nombre, corto, equipo, detenida, onCompartir, onCerrar, selector }: Props) {
  const r = wrapped.resumen;
  return (
    <Reproductor laminas={armarLaminas(wrapped, nombre, corto, equipo)} etiqueta={`Wrapped ${r.anio} de ${nombre}`} partir="Vivir mi año" detenida={detenida} onCerrar={onCerrar} final={(verDeNuevo) => (
    <>
      {resumenFinal(wrapped, nombre, equipo)}
      <div className="mt-8 space-y-3">
        <button type="button" onClick={onCompartir} className="w-full h-12 rounded-full font-bold flex items-center justify-center gap-2 cursor-pointer" style={{ background: '#44f3a9', color: '#003822' }}>
          <Share2 size={18} /> Compartir mi video
        </button>
        <button type="button" onClick={verDeNuevo} className="w-full h-12 rounded-full font-bold flex items-center justify-center gap-2 cursor-pointer" style={{ background: '#262a31' }}>
          <RotateCcw size={18} /> Ver de nuevo
        </button>
        {selector}
      </div>
    </>
    )} />
  );
}
