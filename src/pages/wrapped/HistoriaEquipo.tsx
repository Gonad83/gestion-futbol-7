import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Download, Image, Play, RotateCcw } from 'lucide-react';
import type { WrappedEquipo } from '../../lib/wrappedEquipo';
import { armarLaminasEquipo, resumenEquipo } from './laminasEquipo';
import { Reproductor } from './Reproductor';

interface Props {
  wrapped: WrappedEquipo;
  equipo: string;
  compartiendo: boolean;
  /** Si quien mira tiene ficha en el plantel, se le ofrece ver el suyo. */
  conPersonal: boolean;
  /** El video está encima: la historia espera. */
  detenida: boolean;
  onVideo: () => void;
  onCompartir: () => void;
  onCerrar: () => void;
}

export function HistoriaEquipo({ wrapped: w, equipo, compartiendo, conPersonal, detenida, onVideo, onCompartir, onCerrar }: Props) {
  const laminas = useMemo(() => armarLaminasEquipo(w, equipo), [w, equipo]);
  const boton = 'w-full h-12 rounded-full font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60';
  return (
    <Reproductor laminas={laminas} etiqueta={`Wrapped ${w.anio} de ${equipo}`} partir="Vivir nuestro año" detenida={detenida} onCerrar={onCerrar} final={(verDeNuevo) => (
      <>
        {resumenEquipo(w, equipo)}
        <div className="mt-7 space-y-3">
          <button type="button" onClick={onVideo} className={boton} style={{ background: '#44f3a9', color: '#003822' }}><Download size={18} /> Descargar el video</button>
          <button type="button" onClick={onCompartir} disabled={compartiendo} className={boton} style={{ background: '#262a31' }}>
            <Image size={18} /> {compartiendo ? 'Creando imagen…' : 'Compartir una imagen'}
          </button>
          {conPersonal && <Link to={`/wrapped?anio=${w.anio}`} className={boton} style={{ background: '#ffd08b', color: '#3a2500' }}><Play size={18} fill="currentColor" /> Ver mi Wrapped</Link>}
          <button type="button" onClick={verDeNuevo} className={boton} style={{ background: '#262a31' }}><RotateCcw size={18} /> Ver de nuevo</button>
        </div>
      </>
    )} />
  );
}
