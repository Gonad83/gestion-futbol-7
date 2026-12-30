import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import type { JugadorDash } from '../../lib/api/dashboard';
import { anioWrapped, enTemporadaDeWrapped } from '../../lib/wrapped';

/** El Wrapped de todo el equipo, en grande al comienzo del inicio. Solo en diciembre y enero. */
export function TarjetaWrappedEquipo({ jugadores }: { jugadores: JugadorDash[] }) {
  if (!enTemporadaDeWrapped()) return null;
  const anio = anioWrapped();
  const caras = jugadores.filter((j) => j.photo_url).slice(0, 8);
  return (
    <Link to="/wrapped/equipo" className="relative block overflow-hidden rounded-[24px] p-6 sm:p-8" style={{ background: '#44f3a9', color: '#003822' }}>
      <svg aria-hidden="true" viewBox="0 0 400 240" preserveAspectRatio="xMaxYMid slice" className="absolute inset-0 w-full h-full" fill="none" stroke="#003822" strokeWidth="3" opacity=".16">
        <path d="M300 0V240" /><circle cx="300" cy="120" r="78" /><circle cx="300" cy="120" r="4" />
      </svg>
      <span className="relative block font-headline font-black tracking-tight leading-[1.02] text-4xl sm:text-5xl max-w-[12ch]">El {anio} de todo el equipo</span>
      <span className="relative block font-semibold mt-3 max-w-[34ch]">Los partidos, las figuras, la dupla del año y cada persona que se puso la camiseta.</span>
      {caras.length > 2 && (
        <span className="relative mt-5 flex" aria-hidden="true">
          {caras.map((j, n) => <img key={j.id} src={j.photo_url!} alt="" className={`w-11 h-11 sm:w-12 sm:h-12 rounded-full object-cover ${n ? '-ml-2.5' : ''}`} style={{ border: '3px solid #44f3a9' }} />)}
        </span>
      )}
      <span className="relative mt-6 inline-flex items-center gap-2.5 h-12 px-6 rounded-full font-bold" style={{ background: '#003822', color: '#44f3a9' }}>
        <Play size={18} fill="currentColor" /> Ver el Wrapped del equipo
      </span>
    </Link>
  );
}
