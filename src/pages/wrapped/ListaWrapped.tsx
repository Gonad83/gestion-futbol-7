import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Play } from 'lucide-react';
import type { ExtrasT } from '../../lib/extras';
import { plural, type DatosTemporada } from '../../lib/temporada';
import { armarWrapped, type VotoT } from '../../lib/wrapped';
import { Foto } from './Reproductor';

interface Props { datos: DatosTemporada; votos: VotoT[]; extras?: ExtrasT; anio: number }

/** Para el capitán: el Wrapped de cada jugador, a un toque. */
export function ListaWrapped({ datos, votos, extras, anio }: Props) {
  const filas = useMemo(() => datos.jugadores
    .map((j) => ({ j, w: armarWrapped(datos, j, anio, votos, extras) }))
    // Quien ya no está en el plantel aparece solo si jugó ese año.
    .filter(({ j, w }) => j.status !== 'Inactivo' || w.resumen.jugados > 0)
    .sort((a, b) => a.j.name.localeCompare(b.j.name, 'es')), [datos, votos, extras, anio]);
  return (
    <main className="min-h-dvh bg-dark-bg text-white px-5 py-6">
      <div className="max-w-3xl mx-auto">
        <Link to="/dashboard" className="inline-flex items-center gap-2 h-11 text-sm font-bold text-white/70"><ArrowLeft size={18} /> Volver al inicio</Link>
        <h1 className="font-headline text-3xl font-black tracking-tight mt-3">Los Wrapped {anio} del plantel</h1>
        <p className="text-white/70 mt-1">Toca a un jugador para ver su año.</p>
        <ul className="grid sm:grid-cols-2 gap-3 mt-6">
          {filas.map(({ j, w }) => (
            <li key={j.id}>
              <Link to={`/wrapped?anio=${anio}&jugador=${j.id}`} className="flex items-center gap-4 rounded-2xl p-3 pr-4 bg-[#1c2026] hover:bg-[#262a31] transition-colors">
                <span className="wr-noche shrink-0"><Foto url={w.foto} nombre={j.name} className="wr-foto-lista" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold truncate">{j.name}</span>
                  <span className="block text-sm font-semibold text-soccer-green truncate">{w.sello.nombre}</span>
                  {w.resumen.jugados > 0 && <span className="block text-sm text-white/70">{plural(w.resumen.jugados, 'partido', 'partidos')}</span>}
                </span>
                <Play size={18} fill="currentColor" className="shrink-0 text-soccer-green" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </main>
  );
}
