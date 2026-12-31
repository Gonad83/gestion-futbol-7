import { Link } from 'react-router-dom';
import { ChevronRight, Play, Users } from 'lucide-react';
import { anioWrapped, enTemporadaDeWrapped } from '../../lib/wrapped';

/** Invitación al Wrapped en el inicio; el capitán además va a la lista de todos. Solo en diciembre y enero. */
export function TarjetaWrapped({ conLista }: { conLista: boolean }) {
  if (!enTemporadaDeWrapped()) return null;
  const anio = anioWrapped();
  return (
    <div className="space-y-3">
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
    {conLista && (
      <Link to="/wrapped?todos=1" className="flex items-center gap-3 rounded-[20px] px-5 h-14 font-bold text-white bg-[#1c2026] hover:bg-[#262a31] transition-colors">
        <Users size={20} style={{ color: '#ffd08b' }} /> Ver el Wrapped de cada jugador
        <ChevronRight size={20} className="ml-auto text-white/70" aria-hidden="true" />
      </Link>
    )}
    </div>
  );
}
