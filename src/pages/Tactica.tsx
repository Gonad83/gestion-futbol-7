import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, LayoutGrid, Link2, Play, Share2, Shield, Target, User, Users,
  type LucideIcon,
} from 'lucide-react';
import { PizarraAnimada } from '../components/PizarraAnimada';
import { useAuth } from '../hooks/useAuth';
import { equipoEnFichas, type JugadorReal } from '../lib/equipoReal';
import { supabase } from '../lib/supabase';
import {
  BIBLIOGRAFIA, FASES, FORMACIONES, LECCIONES, PUESTOS, faseDe, leccionesDe, modoDe, puestoDe, sirveEn,
  type Fase, type Formacion, type Leccion, type Modo, type Puesto,
} from '../lib/tactica';
import { cn } from '../lib/utils';

const CLAVE_VISTAS = 'tactica-vistas';
const CLAVE_PUESTO = 'tactica-puesto';
const CLAVE_FORMACION = 'tactica-formacion';
const CLAVE_NOMBRES = 'tactica-nombres';

const ESTILO_FASE: Record<Fase, { icono: LucideIcon; color: string }> = {
  basico: { icono: LayoutGrid, color: '#9acbff' },
  atacar: { icono: Target, color: '#44f3a9' },
  defender: { icono: Shield, color: '#ffd08b' },
};

function leerFormacion(): Formacion {
  try {
    const guardada = localStorage.getItem(CLAVE_FORMACION);
    return FORMACIONES.some((f) => f.id === guardada) ? (guardada as Formacion) : FORMACIONES[0].id;
  } catch {
    return FORMACIONES[0].id;
  }
}

function leerPuesto(): Puesto | null {
  try {
    const guardado = localStorage.getItem(CLAVE_PUESTO);
    return PUESTOS.some((p) => p.id === guardado) ? (guardado as Puesto) : null;
  } catch {
    return null;
  }
}

function leerVistas(): string[] {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_VISTAS) || '[]');
    return Array.isArray(guardado) ? guardado : [];
  } catch {
    return [];
  }
}

/**
 * Escuela táctica: lecciones animadas de fútbol 7. Se buscan como una duda del
 * partido: ¿del equipo o de mi puesto? ¿atacando o defendiendo?
 */
export default function Tactica() {
  const [params, setParams] = useSearchParams();
  // El puesto sale de la ficha del jugador; si lo cambia a mano, manda lo elegido.
  const { playerProfile, teamId } = useAuth();
  const puestoFicha = puestoDe(playerProfile?.position);
  const [puestoElegido, setPuestoElegido] = useState<Puesto | null>(leerPuesto);
  const miPuesto = puestoElegido ?? puestoFicha;

  // Todo se ordena primero por formación. Manda la elegida, salvo que el enlace
  // traiga una lección que solo existe en la otra.
  const [formacionElegida, setFormacionElegida] = useState<Formacion>(leerFormacion);
  const pedida = LECCIONES.find((l) => l.id === params.get('l'));
  const formacion: Formacion = !pedida || sirveEn(pedida, formacionElegida)
    ? formacionElegida
    : FORMACIONES.find((f) => f.id !== formacionElegida)!.id;

  const [guardadas] = useState<string[]>(leerVistas);
  const listaEn = (modo: Modo, fase: Fase, puesto: Puesto | null) => leccionesDe(formacion, modo, fase, puesto);

  // Sin lección en el enlace se abre la primera sin ver: de su puesto si se
  // conoce y, si no, del equipo.
  const porVer = [
    ...FASES.flatMap((f) => listaEn('puesto', f.id, miPuesto)),
    ...FASES.flatMap((f) => listaEn('equipo', f.id, null)),
  ];
  const leccion = pedida ?? porVer.find((l) => !guardadas.includes(l.id)) ?? porVer[0];

  // La lista que se ve sale de la lección abierta: su grupo (equipo o puesto) y su fase.
  const modoLeccion = modoDe(leccion);
  const fase = faseDe(leccion);
  const puestoLista: Puesto | null = modoLeccion === 'puesto'
    ? (miPuesto && leccion.puestos?.includes(miPuesto) ? miPuesto : leccion.puestos![0])
    : miPuesto;
  const listaDe = (f: Fase) => listaEn(modoLeccion, f, puestoLista);
  const lista = listaDe(fase);

  // Tocar «Mi puesto» sin puesto conocido muestra los puestos para elegir, sin cambiar la lección.
  const [eligiendoPuesto, setEligiendoPuesto] = useState<string | null>(null);
  const esperandoPuesto = eligiendoPuesto === leccion.id && modoLeccion === 'equipo';
  const modo: Modo = esperandoPuesto ? 'puesto' : modoLeccion;

  // «Anterior» y «Siguiente» recorren la fase abierta y siguen con las otras fases del mismo grupo.
  const recorrido = FASES.flatMap((f) => listaDe(f.id));
  const lugar = recorrido.indexOf(leccion);
  const anterior = lugar > 0 ? recorrido[lugar - 1] : undefined;
  const siguiente = lugar >= 0 ? recorrido[lugar + 1] : undefined;

  // Las fichas propias llevan los nombres del equipo, cada uno en su puesto.
  const [plantel, setPlantel] = useState<JugadorReal[]>([]);
  useEffect(() => {
    if (!teamId) return;
    let vigente = true;
    supabase.from('players')
      .select('id, name, nickname, position, secondary_position, rating')
      .eq('team_id', teamId)
      .eq('status', 'Activo')
      .then(({ data }) => { if (vigente && data) setPlantel(data as JugadorReal[]); });
    return () => { vigente = false; };
  }, [teamId]);
  const [conNombres, setConNombres] = useState(() => {
    try { return localStorage.getItem(CLAVE_NOMBRES) !== 'no'; } catch { return true; }
  });
  const alternarNombres = () => {
    setConNombres((v) => {
      try { localStorage.setItem(CLAVE_NOMBRES, v ? 'no' : 'si'); } catch { /* sin almacenamiento, vale solo esta visita */ }
      return !v;
    });
  };
  const formacionLeccion: Formacion = sirveEn(leccion, '1321') ? '1321' : '1231';
  const miId: string | undefined = playerProfile?.id;
  const nombres = useMemo(
    () => (plantel.length ? equipoEnFichas(plantel, formacionLeccion, miId) : undefined),
    [plantel, formacionLeccion, miId],
  );

  const [fuentesAbiertas, setFuentesAbiertas] = useState(false);
  const [abiertas, setAbiertas] = useState<string[]>([]);
  const [enlaceCopiado, setEnlaceCopiado] = useState('');
  const copiado = enlaceCopiado === leccion.id;

  // Abrir una lección la cuenta como vista: el progreso queda en el teléfono.
  const vistas = [...new Set([...guardadas, ...abiertas, leccion.id])];
  const vistasGuardar = JSON.stringify(vistas);
  useEffect(() => {
    try { localStorage.setItem(CLAVE_VISTAS, vistasGuardar); } catch { /* sin almacenamiento, no se guarda */ }
  }, [vistasGuardar]);

  const abrir = (destino: Leccion | undefined) => {
    if (!destino) return;
    setEligiendoPuesto(null);
    setAbiertas((previas) => [...previas, leccion.id]);
    setParams({ l: destino.id });
    // Si se bajó para tocar «Siguiente», sube hasta el título de la lección.
    const titulo = document.getElementById('leccion');
    if (titulo && titulo.getBoundingClientRect().top < 0) titulo.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  /** Primera lección de un grupo: en la misma fase si hay, si no en la primera que tenga. */
  const primeraDe = (m: Modo, p: Puesto | null) => {
    const listas = [fase, ...FASES.map((f) => f.id)].map((f) => listaEn(m, f, p));
    return listas.find((l) => l.length > 0)?.[0];
  };

  const elegirModo = (m: Modo) => {
    if (m === modo) return;
    if (m === 'equipo') {
      if (esperandoPuesto) setEligiendoPuesto(null);
      else abrir(primeraDe('equipo', null));
    } else if (miPuesto) abrir(primeraDe('puesto', miPuesto));
    else setEligiendoPuesto(leccion.id);
  };

  const elegirPuesto = (id: Puesto) => {
    setPuestoElegido(id);
    try { localStorage.setItem(CLAVE_PUESTO, id); } catch { /* sin almacenamiento, vale solo esta visita */ }
    if (modoLeccion === 'puesto' && leccion.puestos?.includes(id)) setEligiendoPuesto(null);
    else abrir(primeraDe('puesto', id));
  };

  const elegirFormacion = (id: Formacion) => {
    setFormacionElegida(id);
    try { localStorage.setItem(CLAVE_FORMACION, id); } catch { /* sin almacenamiento, vale solo esta visita */ }
    // Si la lección abierta no existe en esa formación, se abre la primera que sí.
    if (!sirveEn(leccion, id)) setParams({});
  };

  // La lección abierta queda centrada en la tira de lecciones.
  const tira = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const contenedor = tira.current;
    const actual = contenedor?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!contenedor || !actual) return;
    contenedor.scrollTo({ left: actual.offsetLeft - (contenedor.clientWidth - actual.clientWidth) / 2, behavior: 'smooth' });
  }, [leccion.id, modo]);

  const copiarEnlace = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/tactica?l=${leccion.id}`);
      setEnlaceCopiado(leccion.id);
    } catch { /* sin permiso para el portapapeles */ }
  };

  // En el teléfono abre el menú de compartir (WhatsApp) con el video adjunto;
  // donde no se puede compartir archivos, lo descarga.
  const [preparandoVideo, setPreparandoVideo] = useState(false);
  const compartirVideo = async () => {
    const url = `/videos/tactica/${leccion.id}.mp4`;
    const nombre = `tactica-${leccion.id}.mp4`;
    const descargar = () => {
      const enlace = document.createElement('a');
      enlace.href = url;
      enlace.download = nombre;
      enlace.click();
    };
    setPreparandoVideo(true);
    try {
      const respuesta = await fetch(url);
      if (!respuesta.ok) throw new Error('sin video');
      const archivo = new File([await respuesta.blob()], nombre, { type: 'video/mp4' });
      if (navigator.canShare?.({ files: [archivo] })) await navigator.share({ files: [archivo], title: leccion.titulo });
      else descargar();
    } catch (error) {
      // Cerrar el menú de compartir no es un error; cualquier otro, se descarga.
      if ((error as Error).name !== 'AbortError') descargar();
    } finally {
      setPreparandoVideo(false);
    }
  };

  const vistasEn = (l: Leccion[]) => l.filter((x) => vistas.includes(x.id)).length;
  const vistasValidas = vistas.filter((id) => LECCIONES.some((l) => l.id === id)).length;
  const fasesConLecciones = FASES.filter((f) => listaDe(f.id).length > 0);
  const nombrePuesto = (id: Puesto | null) => PUESTOS.find((p) => p.id === id)?.nombre;

  const botonSecundario = 'flex items-center justify-center gap-2 h-12 px-4 rounded-xl text-sm font-bold transition-colors bg-white/5 text-white/75 hover:text-white hover:bg-white/10 disabled:opacity-50';
  const MODOS: { id: Modo; nombre: string; icono: LucideIcon }[] = [
    { id: 'equipo', nombre: 'Equipo', icono: Users },
    { id: 'puesto', nombre: 'Mi puesto', icono: User },
  ];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-headline text-2xl md:text-3xl font-black tracking-tight text-white">Táctica</h1>
        <div className="flex items-center gap-3">
          <div className="flex rounded-full bg-white/5 p-1" role="group" aria-label="Formación">
            {FORMACIONES.map((f, i) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={formacion === f.id}
                onClick={() => elegirFormacion(f.id)}
                title={i === 0 ? 'Nuestra formación' : undefined}
                className={cn(
                  'px-3.5 h-9 rounded-full text-sm font-bold tabular-nums transition-colors',
                  formacion === f.id ? 'bg-soccer-green text-[#003822]' : 'text-white/60 hover:text-white',
                )}
              >
                {f.nombre}
              </button>
            ))}
          </div>
          <span className="text-xs font-bold tabular-nums text-white/50" title="Lecciones vistas">
            <Check size={14} className="inline -mt-0.5 mr-1 text-soccer-green" />
            {vistasValidas}/{LECCIONES.length}
          </span>
        </div>
      </header>

      <nav aria-label="Buscar lección" className="space-y-3">
        {/* ¿Del equipo o de mi puesto? */}
        <div className="grid grid-cols-2 gap-1 rounded-2xl bg-white/5 p-1" role="group" aria-label="Lecciones de">
          {MODOS.map(({ id, nombre, icono: Icono }) => (
            <button
              key={id}
              type="button"
              aria-pressed={modo === id}
              onClick={() => elegirModo(id)}
              className={cn(
                'flex items-center justify-center gap-2 h-11 rounded-xl text-sm font-bold transition-colors',
                modo === id ? 'bg-surface-highest text-white' : 'text-white/55 hover:text-white',
              )}
            >
              <Icono size={17} className={modo === id ? 'text-soccer-green' : undefined} />
              {nombre}
              {id === 'puesto' && miPuesto && (
                <span className={cn('text-xs font-semibold truncate', modo === id ? 'text-white/55' : 'text-white/35')}>
                  · {nombrePuesto(modo === 'puesto' ? puestoLista : miPuesto)}
                </span>
              )}
            </button>
          ))}
        </div>

        {modo === 'puesto' && (
          <div className="space-y-2">
            {esperandoPuesto && <p className="text-sm font-bold text-white/80">¿En qué puesto juegas?</p>}
            <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0" role="group" aria-label="Puesto">
              {PUESTOS.map((p) => {
                const activo = !esperandoPuesto && puestoLista === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={activo}
                    onClick={() => elegirPuesto(p.id)}
                    className={cn(
                      'shrink-0 px-3 h-9 rounded-full text-[13px] font-bold transition-colors',
                      activo ? 'bg-soccer-green text-[#003822]' : 'bg-white/5 text-white/65 hover:text-white hover:bg-white/10',
                    )}
                  >
                    {p.nombre}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {!esperandoPuesto && (
          <>
            {/* ¿Atacando o defendiendo? */}
            <div className="flex gap-2" role="tablist" aria-label="Momento del juego">
              {fasesConLecciones.map((f) => {
                const activo = f.id === fase;
                const { icono: Icono, color } = ESTILO_FASE[f.id];
                const enFase = listaDe(f.id);
                return (
                  <button
                    key={f.id}
                    type="button"
                    role="tab"
                    aria-selected={activo}
                    onClick={() => !activo && abrir(enFase[0])}
                    className={cn(
                      'flex-1 min-w-0 flex items-center justify-center gap-1.5 h-11 px-2 rounded-xl text-[13px] sm:text-sm font-bold transition-colors',
                      activo ? 'text-[#10141a]' : 'bg-white/5 text-white/70 hover:text-white hover:bg-white/10',
                    )}
                    style={activo ? { background: color } : undefined}
                  >
                    <Icono size={16} className="shrink-0" style={activo ? undefined : { color }} />
                    <span className="truncate">{f.nombre}</span>
                    <span className={cn('hidden sm:inline text-[11px] tabular-nums', activo ? 'opacity-60' : 'text-white/35')}>
                      {vistasEn(enFase)}/{enFase.length}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Las lecciones de esa fase, como una lista de reproducción. */}
            <ol ref={tira} className="relative flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0 snap-x" aria-label="Lecciones">
              {lista.map((l, i) => {
                const actual = l.id === leccion.id;
                const vista = vistas.includes(l.id);
                return (
                  <li key={l.id} className="shrink-0 w-[11.5rem] snap-start" aria-current={actual ? 'true' : undefined}>
                    <button
                      type="button"
                      onClick={() => abrir(l)}
                      className={cn(
                        'w-full h-full text-left px-3 py-2.5 rounded-xl flex items-center gap-2.5 transition-colors',
                        actual ? 'bg-soccer-green/10 ring-1 ring-inset ring-soccer-green/40' : 'bg-surface-low hover:bg-surface',
                      )}
                    >
                      <span
                        className={cn(
                          'shrink-0 w-7 h-7 rounded-lg flex items-center justify-center font-headline font-black text-xs tabular-nums',
                          actual ? 'bg-soccer-green text-[#003822]' : vista ? 'bg-soccer-green/15 text-soccer-green' : 'bg-white/5 text-white/55',
                        )}
                      >
                        {actual ? <Play size={12} fill="currentColor" className="ml-0.5" /> : vista ? <Check size={14} /> : i + 1}
                      </span>
                      <span className="min-w-0 font-headline font-bold text-[13px] text-white leading-tight line-clamp-2">{l.titulo}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </>
        )}
      </nav>

      <section id="leccion" aria-labelledby="titulo-leccion" className="space-y-3 scroll-mt-4">
        <div className="flex items-end justify-between gap-3">
          <h2 id="titulo-leccion" className="font-headline text-xl md:text-2xl font-black tracking-tight text-white leading-tight">{leccion.titulo}</h2>
          <span className="shrink-0 text-xs font-bold tabular-nums text-white/45 pb-0.5">
            {FASES.find((f) => f.id === fase)!.nombre} · {lista.indexOf(leccion) + 1}/{lista.length}
          </span>
        </div>

        <PizarraAnimada
          key={leccion.id}
          leccion={leccion}
          nombres={conNombres ? nombres : undefined}
          final={(
            <>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-soccer-green">Para llevar a la cancha</p>
              <ul className="space-y-2">
                {leccion.claves.map((clave) => (
                  <li key={clave} className="flex gap-2 text-[13px] text-white/90 leading-snug">
                    <Check size={15} className="shrink-0 mt-0.5 text-soccer-green" />
                    {clave}
                  </li>
                ))}
              </ul>
              {siguiente && (
                <button type="button" onClick={() => abrir(siguiente)} className="btn-primary flex items-center justify-center gap-2 h-11 !py-0 mt-1">
                  Siguiente lección
                  <ArrowRight size={16} />
                </button>
              )}
            </>
          )}
        >
          {nombres && (
            <button
              type="button"
              role="switch"
              aria-checked={conNombres}
              onClick={alternarNombres}
              className="w-full flex items-center gap-3 rounded-xl bg-white/5 hover:bg-white/10 px-3 h-11 text-left transition-colors"
            >
              <Users size={17} className="shrink-0 text-soccer-green" />
              <span className="flex-1 min-w-0 text-[13px] font-bold text-white/80 truncate">Ver con los nombres de mi equipo</span>
              <span className={cn('shrink-0 w-9 h-5 rounded-full p-0.5 transition-colors', conNombres ? 'bg-soccer-green' : 'bg-white/20')}>
                <span className={cn('block w-4 h-4 rounded-full bg-white transition-transform', conNombres && 'translate-x-4')} />
              </span>
            </button>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => abrir(anterior)} disabled={!anterior} aria-label="Lección anterior" title={anterior?.titulo} className={botonSecundario}>
              <ArrowLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => abrir(siguiente)}
              disabled={!siguiente}
              className="btn-primary flex-1 min-w-0 flex items-center justify-center gap-2 h-12 !py-0 disabled:opacity-50"
            >
              <span className="truncate sm:hidden">{siguiente ? 'Siguiente' : 'Última lección'}</span>
              <span className="truncate hidden sm:inline">{siguiente ? `Siguiente: ${siguiente.titulo}` : 'Última lección'}</span>
              <ArrowRight size={18} className="shrink-0" />
            </button>
            <button type="button" onClick={compartirVideo} disabled={preparandoVideo} aria-label="Compartir el video" title="Compartir el video (WhatsApp)" className={botonSecundario}>
              <Share2 size={18} />
            </button>
            <button
              type="button"
              onClick={copiarEnlace}
              aria-label={copiado ? 'Enlace copiado' : 'Copiar enlace'}
              title={copiado ? 'Enlace copiado' : 'Copiar enlace'}
              className={cn(botonSecundario, copiado && '!bg-soccer-green/15 !text-soccer-green')}
            >
              {copiado ? <Check size={18} /> : <Link2 size={18} />}
            </button>
          </div>
        </PizarraAnimada>
      </section>

      <section aria-labelledby="titulo-libros">
        <h2 id="titulo-libros">
          <button
            type="button"
            onClick={() => setFuentesAbiertas((v) => !v)}
            aria-expanded={fuentesAbiertas}
            aria-controls="lista-libros"
            className="flex items-center gap-2 text-sm font-bold text-white/50 hover:text-white transition-colors"
          >
            <BookOpen size={16} className="text-neon-gold" />
            Libros y fuentes
            <ChevronDown size={16} className={cn('transition-transform', fuentesAbiertas && 'rotate-180')} />
          </button>
        </h2>
        {fuentesAbiertas && (
          <div id="lista-libros" className="space-y-3 mt-3">
            <p className="text-sm text-white/55 max-w-2xl">
              Las lecciones resumen con nuestras palabras los principios que enseñan estas obras; no reproducen su texto.
            </p>
            <ul className="grid gap-3 md:grid-cols-2">
              {Object.entries(BIBLIOGRAFIA).map(([clave, libro]) => (
                <li key={clave} className="rounded-2xl bg-surface-low p-4">
                  <p className="text-sm font-semibold text-white/90 leading-snug">{libro.cita}</p>
                  <p className="text-xs text-white/55 mt-1.5 leading-snug">{libro.aporta}</p>
                  <a href={libro.url} target="_blank" rel="noopener noreferrer" className="inline-block mt-2 text-xs font-bold text-soccer-green hover:underline">
                    Ver fuente
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
