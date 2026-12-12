import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, ChevronRight, Plus, Trophy } from 'lucide-react';
import { FormularioTorneo } from '../components/torneo/FormularioTorneo';
import { crearTorneo, listarTorneos, type Torneo } from '../lib/api/torneos';
import { textoDias } from '../lib/fechasTorneo';

/** Los torneos que organiza esta cuenta. */
export default function Torneos() {
  const navegar = useNavigate();
  const [torneos, setTorneos] = useState<Torneo[] | null>(null);
  const [error, setError] = useState(false);
  const [creando, setCreando] = useState(false);

  useEffect(() => {
    let vivo = true;
    listarTorneos().then(t => vivo && setTorneos(t)).catch(() => vivo && setError(true));
    return () => { vivo = false; };
  }, []);

  if (creando) {
    return (
      <div className="fade-in pb-40 md:pb-24 max-w-3xl mx-auto">
        <button type="button" onClick={() => setCreando(false)} className="flex items-center gap-2 py-2 text-sm font-semibold text-white/60 hover:text-white"><ArrowLeft size={16} /> Torneos</button>
        <h1 className="font-headline font-black text-3xl text-white mt-2 mb-6">Nuevo torneo</h1>
        <FormularioTorneo textoBoton="Crear torneo" onGuardar={async datos => { navegar(`/torneos/${await crearTorneo(datos)}`); }} />
      </div>
    );
  }

  return (
    <div className="fade-in pb-40 md:pb-24 max-w-3xl mx-auto space-y-6">
      <header className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="font-headline font-black text-3xl text-white">Torneos</h1>
        {torneos && torneos.length > 0 && <button type="button" className="btn-primary" onClick={() => setCreando(true)}><Plus size={18} /> Nuevo torneo</button>}
      </header>

      {error && <p role="alert" className="rounded-2xl bg-red-500/10 p-4 text-sm text-red-200">No se pudieron cargar los torneos. Revisa tu conexión y recarga la página.</p>}
      {!torneos && !error && <p role="status" className="text-sm text-white/60">Cargando…</p>}

      {torneos?.length === 0 && (
        <section className="rounded-3xl bg-surface p-8 text-center">
          <Trophy size={40} className="mx-auto text-neon-gold" />
          <h2 className="font-headline font-bold text-xl text-white mt-4">Arma tu primer torneo</h2>
          <p className="text-sm text-white/65 mt-2 max-w-sm mx-auto">Los equipos se inscriben con un enlace. Tú sorteas, anotas los resultados y las tablas se calculan solas.</p>
          <button type="button" className="btn-primary mt-6 mx-auto" onClick={() => setCreando(true)}><Plus size={18} /> Nuevo torneo</button>
        </section>
      )}

      <ul className="space-y-2">
        {torneos?.map(t => (
          <li key={t.id}>
            <Link to={`/torneos/${t.id}`} className="flex items-center gap-4 rounded-2xl bg-surface p-4 hover:bg-surface-high transition-colors">
              <Trophy size={22} className="text-neon-gold shrink-0" />
              <span className="flex-1 min-w-0">
                <span className="block font-headline font-bold text-white break-words">{t.nombre}</span>
                <span className="block text-sm text-white/60">{[textoDias(t.dias), `${t.cupo} equipos`, t.publicado ? 'Publicado' : t.inscripcion_abierta ? 'Inscripciones abiertas' : 'En preparación'].filter(Boolean).join(' · ')}</span>
              </span>
              <ChevronRight size={18} className="text-white/40 shrink-0" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
