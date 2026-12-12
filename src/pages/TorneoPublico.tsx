import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CalendarDays, CircleCheck, MapPin } from 'lucide-react';
import { Campeon, EscudoEquipo, ListaPartidos, Llaves, Solapas, TablasGrupos } from '../components/torneo/VistaTorneo';
import { cargarTorneoPublico, inscribirEquipo, type TorneoPublico as Datos } from '../lib/api/torneos';
import { textoDias } from '../lib/fechasTorneo';
import { normalizarTelefono } from '../lib/formato';
import { MARCA } from '../lib/seo';
import { calcular } from '../lib/torneo';

const CADA_MINUTO = 60_000;

/** Página del torneo para quien tenga el enlace, sin cuenta: inscripción, partidos, tablas y copas. */
export default function TorneoPublico() {
  const { slug = '' } = useParams();
  const [datos, setDatos] = useState<Datos | null | undefined>();
  const [error, setError] = useState(false);
  const [pestaña, setPestaña] = useState<'partidos' | 'tablas' | 'copas'>('partidos');

  useEffect(() => {
    let vivo = true;
    const leer = () => cargarTorneoPublico(slug)
      .then(d => { if (vivo) { setDatos(d); setError(false); } })
      .catch(() => vivo && setError(true));
    leer();
    // Los resultados se refrescan solos mientras alguien mira la página.
    const reloj = setInterval(() => { if (document.visibilityState === 'visible') leer(); }, CADA_MINUTO);
    return () => { vivo = false; clearInterval(reloj); };
  }, [slug]);

  const nombre = datos?.nombre;
  useEffect(() => { if (nombre) document.title = `${nombre} · ${MARCA}`; }, [nombre]);

  const estado = useMemo(() => calcular(datos?.equipos ?? [], datos?.partidos ?? []), [datos]);

  return (
    <div className="min-h-screen flex flex-col">
      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-8 space-y-6">
        {datos === undefined && !error && <p role="status" className="text-center text-white/60 py-20">Cargando torneo…</p>}
        {datos === undefined && error && <p role="alert" className="text-center text-white/75 py-20">No se pudo cargar el torneo. Revisa tu conexión y recarga la página.</p>}
        {datos === null && (
          <div className="text-center py-20">
            <h1 className="font-headline font-bold text-2xl text-white">Este torneo no está disponible</h1>
            <p className="text-white/65 mt-2">Puede que aún no lo publiquen. Pídele el enlace a quien lo organiza.</p>
          </div>
        )}
        {datos && (
          <>
            <header>
              <h1 className="font-headline font-black text-3xl sm:text-4xl text-white break-words">{datos.nombre}</h1>
              <div className="flex flex-wrap gap-x-5 gap-y-1 mt-3 text-sm text-white/75">
                {datos.dias.length > 0 && <span className="flex items-center gap-2"><CalendarDays size={16} className="text-soccer-green shrink-0" /> {textoDias(datos.dias)}</span>}
                {datos.lugar && <span className="flex items-center gap-2"><MapPin size={16} className="text-soccer-green shrink-0" /> {datos.lugar}</span>}
              </div>
            </header>

            <Campeon equipos={datos.equipos} estado={estado} />

            {datos.inscripcion_abierta && <Inscripcion slug={slug} datos={datos} />}

            {datos.partidos.length > 0 ? (
              <>
                <Solapas valor={pestaña} onCambiar={setPestaña} opciones={[['partidos', 'Partidos'], ['tablas', 'Tablas'], ['copas', 'Copas']]} />
                {pestaña === 'partidos' && <ListaPartidos equipos={datos.equipos} partidos={datos.partidos} estado={estado} />}
                {pestaña === 'tablas' && <TablasGrupos estado={estado} partidos={datos.partidos} />}
                {pestaña === 'copas' && <Llaves equipos={datos.equipos} partidos={datos.partidos} estado={estado} />}
              </>
            ) : datos.equipos.length > 0 && (
              <section>
                <h2 className="font-headline font-bold text-lg text-white mb-3">Equipos confirmados</h2>
                <ul className="grid sm:grid-cols-2 gap-2">
                  {datos.equipos.map(e => (
                    <li key={e.id} className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 font-semibold text-white min-w-0">
                      <EscudoEquipo nombre={e.nombre} size={32} /> <span className="break-words min-w-0">{e.nombre}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>
      <footer className="px-4 py-6 text-center text-sm text-white/55">
        Hecho con <Link to="/" className="font-semibold text-soccer-green">MiClubPro</Link>
      </footer>
    </div>
  );
}

function Inscripcion({ slug, datos }: { slug: string; datos: Datos }) {
  const [d, setD] = useState({ nombre: '', contacto: '', telefono: '' });
  const [enviando, setEnviando] = useState(false);
  const [problema, setProblema] = useState('');
  const [inscrito, setInscrito] = useState('');

  const enviar = async (e: FormEvent) => {
    e.preventDefault();
    setProblema('');
    let telefono: string | null;
    try { telefono = normalizarTelefono(d.telefono); } catch (err) { setProblema((err as Error).message); return; }
    setEnviando(true);
    const motivo = await inscribirEquipo(slug, { ...d, telefono: telefono ?? '' });
    setEnviando(false);
    if (motivo) setProblema(motivo); else setInscrito(d.nombre.trim());
  };

  const info = datos.info_inscripcion && <p className="mt-3 rounded-2xl bg-surface-high p-4 text-sm text-white/85 whitespace-pre-line break-words">{datos.info_inscripcion}</p>;

  if (inscrito) {
    return (
      <section role="status" className="rounded-3xl bg-surface p-6">
        <CircleCheck size={36} className="text-soccer-green" />
        <h2 className="font-headline font-bold text-xl text-white mt-3 break-words">{inscrito} quedó inscrito</h2>
        <p className="text-sm text-white/70 mt-1">Quien organiza lo revisa y lo confirma. Guarda este enlace: aquí saldrán el fixture y los resultados.</p>
        {info}
      </section>
    );
  }
  if (datos.cupos_libres === 0) {
    return <section className="rounded-3xl bg-surface p-6"><h2 className="font-headline font-bold text-xl text-white">Ya no quedan cupos</h2><p className="text-sm text-white/70 mt-1">Si se baja un equipo, aquí volverá a aparecer la inscripción.</p></section>;
  }
  return (
    <section className="rounded-3xl bg-surface p-6">
      <h2 className="font-headline font-bold text-xl text-white">Inscribe a tu equipo</h2>
      <p className="text-sm text-white/70 mt-1">{datos.cupos_libres === 1 ? 'Queda 1 cupo' : `Quedan ${datos.cupos_libres} cupos`} de {datos.cupo}.</p>
      {info}
      <form onSubmit={enviar} className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2"><span className="block text-sm font-semibold text-white mb-1.5">Nombre del equipo</span>
          <input className="input-field" required minLength={2} maxLength={40} value={d.nombre} onChange={e => setD({ ...d, nombre: e.target.value })} /></label>
        <label className="block"><span className="block text-sm font-semibold text-white mb-1.5">Tu nombre</span>
          <input className="input-field" required minLength={2} maxLength={80} autoComplete="name" value={d.contacto} onChange={e => setD({ ...d, contacto: e.target.value })} /></label>
        <label className="block"><span className="block text-sm font-semibold text-white mb-1.5">Tu WhatsApp</span>
          <input className="input-field" required type="tel" maxLength={20} autoComplete="tel" placeholder="9 1234 5678" value={d.telefono} onChange={e => setD({ ...d, telefono: e.target.value })} /></label>
        {problema && <p role="alert" className="sm:col-span-2 text-sm text-red-300">{problema}</p>}
        <div className="sm:col-span-2">
          <button type="submit" disabled={enviando} className="btn-primary w-full sm:w-auto">{enviando ? 'Enviando…' : 'Inscribir equipo'}</button>
          <p className="text-xs text-white/55 mt-3">Tu nombre y tu teléfono los ve solo quien organiza.</p>
        </div>
      </form>
    </section>
  );
}
