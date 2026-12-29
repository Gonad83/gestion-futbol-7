import { Link } from 'react-router-dom';
import { Play } from 'lucide-react';
import { anioWrapped, enTemporadaDeWrapped } from '../../lib/wrapped';

/** Invitación al Wrapped en el inicio. Solo en diciembre y enero. */
export function TarjetaWrapped() {
  if (!enTemporadaDeWrapped()) return null;
  const anio = anioWrapped();
  return (
    <Link to="/wrapped" className="relative flex items-center justify-between gap-4 overflow-hidden rounded-[20px] p-5" style={{ background: '#ffd08b', color: '#3a2500' }}>
      <span aria-hidden="true" className="absolute -right-10 top-1/2 -translate-y-1/2 w-44 h-44 rounded-full" style={{ border: '3px solid rgba(58,37,0,0.18)' }} />
      <span className="relative">
        <span className="block font-headline text-xl font-black tracking-tight">Tu Wrapped {anio} está listo</span>
        <span className="block text-sm font-semibold mt-0.5">Revive tu año en la cancha y mira lo que viene.</span>
      </span>
      <span className="relative shrink-0 w-12 h-12 rounded-full flex items-center justify-center" style={{ background: '#3a2500', color: '#ffd08b' }}>
        <Play size={20} fill="currentColor" />
      </span>
    </Link>
  );
}
