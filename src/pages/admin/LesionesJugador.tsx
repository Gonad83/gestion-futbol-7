import { useCallback, useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { aviso } from '../../lib/avisos';
import { diaDe } from '../../lib/extras';

interface Lesion { id: string; desde: string; hasta: string | null }
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Santiago' }).format(new Date());

/**
 * Lesiones de un jugador, para el capitán. Se anotan solas al cambiar el estado a
 * Lesionado y de vuelta a Activo; aquí se agregan las anteriores o se corrigen.
 */
export function LesionesJugador({ jugadorId }: { jugadorId: string }) {
  const [lista, setLista] = useState<Lesion[]>([]);
  const [anotando, setAnotando] = useState(false);
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState('');
  const [guardando, setGuardando] = useState(false);

  const cargar = useCallback(async () => {
    const { data } = await supabase.from('lesiones').select('id, desde, hasta').eq('player_id', jugadorId).order('desde', { ascending: false });
    setLista(data ?? []);
  }, [jugadorId]);
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void cargar(); }, [cargar]);

  const guardar = async () => {
    if (hasta < desde) return aviso.error('La fecha en que volvió no puede ser anterior a la lesión.');
    setGuardando(true);
    const { error } = await supabase.from('lesiones').insert({ player_id: jugadorId, desde, hasta });
    setGuardando(false);
    if (error) return aviso.error('No se pudo guardar la lesión: ' + error.message);
    setAnotando(false); setDesde(''); setHasta('');
    aviso.ok('Lesión anotada. Aparecerá en su Wrapped.');
    void cargar();
  };
  const borrar = async (id: string) => {
    const { error } = await supabase.from('lesiones').delete().eq('id', id);
    if (error) return aviso.error('No se pudo borrar: ' + error.message);
    void cargar();
  };

  return (
    <div className="mt-2">
      {lista.map((l) => (
        <div key={l.id} className="flex items-center justify-between gap-2 text-sm text-white/75">
          <span>Lesión: {l.hasta ? `${diaDe(l.desde)} al ${diaDe(l.hasta)} de ${l.hasta.slice(0, 4)}` : `desde el ${diaDe(l.desde)}`}</span>
          <button type="button" onClick={() => borrar(l.id)} aria-label={`Borrar lesión del ${diaDe(l.desde)}`} className="w-11 h-11 flex items-center justify-center text-white/60 hover:text-white cursor-pointer"><Trash2 size={16} /></button>
        </div>
      ))}
      {anotando ? (
        <div className="grid grid-cols-2 gap-2 p-3 rounded-xl" style={{ background: '#10141a' }}>
          <label className="text-xs font-semibold text-white/70">Se lesionó
            <input type="date" className="input-field mt-1" max={hoy()} value={desde} onChange={(e) => setDesde(e.target.value)} />
          </label>
          <label className="text-xs font-semibold text-white/70">Volvió
            <input type="date" className="input-field mt-1" min={desde} max={hoy()} value={hasta} onChange={(e) => setHasta(e.target.value)} />
          </label>
          <button type="button" onClick={() => setAnotando(false)} className="h-11 rounded-xl text-sm font-bold text-white cursor-pointer" style={{ background: '#262a31' }}>Cancelar</button>
          <button type="button" onClick={guardar} disabled={!desde || !hasta || guardando} className="h-11 rounded-xl text-sm font-bold cursor-pointer disabled:opacity-40" style={{ background: '#44f3a9', color: '#003822' }}>{guardando ? 'Guardando…' : 'Guardar'}</button>
        </div>
      ) : (
        <button type="button" onClick={() => setAnotando(true)} className="h-11 text-sm font-bold text-soccer-green cursor-pointer">Anotar una lesión anterior</button>
      )}
    </div>
  );
}
