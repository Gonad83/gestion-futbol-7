import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronDown, Link2, Play, Share2 } from 'lucide-react';
import { PizarraAnimada } from '../components/PizarraAnimada';
import { useAuth } from '../hooks/useAuth';
import {
  BIBLIOGRAFIA, FORMACIONES, LECCIONES, NIVELES, PUESTOS, leccionesPara, puestoDe, sirveEn,
  type Formacion, type Leccion, type Puesto,
} from '../lib/tactica';
import { cn } from '../lib/utils';

const CLAVE_VISTAS = 'tactica-vistas';
const CLAVE_PUESTO = 'tactica-puesto';
const CLAVE_FORMACION = 'tactica-formacion';

/** Pestañas de la lista. Cada formación muestra las suyas. */
type Filtro = 'para-ti' | 'sistema' | 'posicion' | 'principios' | 'basico' | 'intermedio' | 'avanzado';
const color = (nivel: string) => NIVELES.find((n) => n.id === nivel)!.color;
const PESTANAS: Record<Formacion, { id: Filtro; nombre: string; color: string }[]> = {
  '1321': [
    { id: 'sistema', nombre: 'El sistema', color: color('1321') },
    { id: 'posicion', nombre: 'Por posición', color: color('posicion') },
    { id: 'principios', nombre: 'Principios de juego', color: color('intermedio') },
  ],
  '1231': [
    { id: 'basico', nombre: 'Básico', color: color('basico') },
    { id: 'intermedio', nombre: 'Intermedio', color: color('intermedio') },
    { id: 'avanzado', nombre: 'Avanzado', color: color('avanzado') },
    { id: 'posicion', nombre: 'Por posición', color: color('posicion') },
  ],
};

/** La pestaña donde vive una lección dentro de una formación. */
function pestanaDe(leccion: Leccion, formacion: Formacion): Filtro {
  if (leccion.nivel === 'posicion') return 'posicion';
  if (formacion === '1231') return leccion.nivel as Filtro;
  return leccion.nivel === '1321' ? 'sistema' : 'principios';
}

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

/** Escuela táctica: lecciones animadas de fútbol 7, de lo básico a lo avanzado. */
export default function Tactica() {
  const [params, setParams] = useSearchParams();
  // El puesto sale de la ficha del jugador; si lo cambia a mano, manda lo elegido.
  const { playerProfile } = useAuth();
  const puestoFicha = puestoDe(playerProfile?.position);
  const [puestoElegido, setPuestoElegido] = useState<Puesto | null>(leerPuesto);
  const puesto = puestoElegido ?? puestoFicha;

  // Todo se ordena primero por formación. Manda la elegida, salvo que el enlace
  // traiga una lección que solo existe en la otra.
  const [formacionElegida, setFormacionElegida] = useState<Formacion>(leerFormacion);
  const pedida = LECCIONES.find((l) => l.id === params.get('l'));
  const formacion: Formacion = !pedida || sirveEn(pedida, formacionElegida)
    ? formacionElegida
    : FORMACIONES.find((f) => f.id !== formacionElegida)!.id;
  const deLaFormacion = LECCIONES.filter((l) => sirveEn(l, formacion));
  const paraTi = puesto ? leccionesPara(puesto, formacion) : [];
  const listaDe = (pestana: Filtro) => (pestana === 'para-ti' ? paraTi : deLaFormacion.filter((l) => pestanaDe(l, formacion) === pestana));
  const pestanasFormacion = PESTANAS[formacion];

  // Sin lección en el enlace se abre la primera que le sirve a su puesto.
  const leccion = pedida ?? paraTi[0] ?? listaDe(pestanasFormacion[0].id)[0];

  // La pestaña elegida a mano vale mientras no se cambie de lección; al abrir
  // otra, la lista muestra la pestaña de esa lección.
  const [eleccion, setEleccion] = useState<{ leccion: string; nivel: Filtro } | null>(null);
  const propia = paraTi.includes(leccion) ? 'para-ti' : pestanaDe(leccion, formacion);
  const elegida = eleccion?.leccion === leccion.id ? eleccion.nivel : propia;
  const filtro: Filtro = elegida === 'para-ti' ? (puesto ? elegida : pestanaDe(leccion, formacion)) : pestanasFormacion.some((p) => p.id === elegida) ? elegida : propia;

  // «Anterior» y «Siguiente» recorren la pestaña abierta y siguen con el resto de la formación.
  const enOrden = pestanasFormacion.flatMap((p) => listaDe(p.id));
  const recorrido = filtro === 'para-ti' ? [...paraTi, ...enOrden.filter((l) => !paraTi.includes(l))] : enOrden;
  const lugar = recorrido.indexOf(leccion);
  const anterior = lugar > 0 ? recorrido[lugar - 1] : undefined;
  const siguiente = lugar >= 0 ? recorrido[lugar + 1] : undefined;

  const elegirPuesto = (id: Puesto) => {
    setPuestoElegido(id);
    setEleccion({ leccion: leccion.id, nivel: 'para-ti' });
    try { localStorage.setItem(CLAVE_PUESTO, id); } catch { /* sin almacenamiento, vale solo esta visita */ }
  };
  const elegirFormacion = (id: Formacion) => {
    setFormacionElegida(id);
    try { localStorage.setItem(CLAVE_FORMACION, id); } catch { /* sin almacenamiento, vale solo esta visita */ }
    // Si la lección abierta no existe en esa formación, se abre la primera que sí.
    if (!sirveEn(leccion, id)) setParams({});
  };
  const [fuentesAbiertas, setFuentesAbiertas] = useState(false);
  const [guardadas] = useState<string[]>(leerVistas);
  const [abiertas, setAbiertas] = useState<string[]>([]);
  const [enlaceCopiado, setEnlaceCopiado] = useState('');
  const copiado = enlaceCopiado === leccion.id;

  // Abrir una lección la cuenta como vista: el progreso queda en el teléfono.
  const vistas = [...new Set([...guardadas, ...abiertas, leccion.id])];
  const vistasGuardar = JSON.stringify(vistas);
  useEffect(() => {
    try { localStorage.setItem(CLAVE_VISTAS, vistasGuardar); } catch { /* sin almacenamiento, no se guarda */ }
  }, [vistasGuardar]);

  const abrir = (destino: Leccion) => {
    const id = destino.id;
    setAbiertas((previas) => [...previas, leccion.id]);
    // Se queda en la pestaña abierta mientras la lección esté en ella.
    setEleccion({ leccion: id, nivel: listaDe(filtro).includes(destino) ? filtro : pestanaDe(destino, formacion) });
    setParams({ l: id });
    document.getElementById('leccion')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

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

  const pestanas: { id: Filtro; nombre: string; color: string }[] = [
    ...(puesto ? [{ id: 'para-ti' as const, nombre: 'Para ti', color: '#44f3a9' }] : []),
    ...pestanasFormacion,
  ];
  const vistasEn = (lista: Leccion[]) => lista.filter((l) => vistas.includes(l.id)).length;
  const vistasValidas = vistas.filter((id) => LECCIONES.some((l) => l.id === id)).length;

  // Dónde está la lección dentro de su pestaña, para el «3 de 9» sobre la cancha.
  const pestanaActual = pestanas.find((p) => p.id === filtro)!;
  const enPestana = listaDe(filtro).includes(leccion) ? listaDe(filtro) : listaDe(propia);
  const nombrePestana = listaDe(filtro).includes(leccion) ? pestanaActual.nombre : pestanas.find((p) => p.id === propia)?.nombre;

  const botonSecundario = 'flex items-center justify-center gap-2 h-12 px-4 rounded-xl text-sm font-bold transition-colors bg-white/5 text-white/75 hover:text-white hover:bg-white/10 disabled:opacity-50';

  return (
    <div className="space-y-8">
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

      <section id="leccion" aria-labelledby="titulo-leccion" className="space-y-3 scroll-mt-4">
        <div className="flex items-end justify-between gap-3">
          <h2 id="titulo-leccion" className="font-headline text-xl md:text-2xl font-black tracking-tight text-white leading-tight">{leccion.titulo}</h2>
          {nombrePestana && (
            <span className="shrink-0 text-xs font-bold tabular-nums text-white/45 pb-0.5">
              {nombrePestana} · {enPestana.indexOf(leccion) + 1}/{enPestana.length}
            </span>
          )}
        </div>

        <PizarraAnimada
          key={leccion.id}
          leccion={leccion}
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
          <div className="flex gap-2">
            <button type="button" onClick={() => anterior && abrir(anterior)} disabled={!anterior} aria-label="Lección anterior" title={anterior?.titulo} className={botonSecundario}>
              <ArrowLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => siguiente && abrir(siguiente)}
              disabled={!siguiente}
              className="btn-primary flex-1 min-w-0 flex items-center justify-center gap-2 h-12 !py-0 disabled:opacity-50"
            >
              {/* En el celular no cabe el título: basta con «Siguiente». */}
              <span className="sm:hidden">{siguiente ? 'Siguiente' : 'Última lección'}</span>
              <span className="hidden sm:inline truncate">{siguiente ? `Siguiente: ${siguiente.titulo}` : 'Última lección'}</span>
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

      <section aria-labelledby="titulo-lecciones" className="space-y-3">
        <h2 id="titulo-lecciones" className="font-headline text-lg font-black tracking-tight text-white">Lecciones</h2>

        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0" role="group" aria-label="Mi puesto">
          <span className="shrink-0 text-xs font-bold text-white/45 mr-1">Mi puesto</span>
          {PUESTOS.map((p) => (
            <button
              key={p.id}
              type="button"
              aria-pressed={puesto === p.id}
              onClick={() => elegirPuesto(p.id)}
              className={cn(
                'shrink-0 px-3 h-9 rounded-full text-[13px] font-bold transition-colors',
                puesto === p.id ? 'bg-soccer-green text-[#003822]' : 'bg-white/5 text-white/60 hover:text-white hover:bg-white/10',
              )}
            >
              {p.nombre}
            </button>
          ))}
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0" role="tablist" aria-label="Grupo de lecciones">
          {pestanas.map((n) => {
            const activo = filtro === n.id;
            const lista = listaDe(n.id);
            return (
              <button
                key={n.id}
                type="button"
                role="tab"
                aria-selected={activo}
                onClick={() => setEleccion({ leccion: leccion.id, nivel: n.id })}
                className={cn(
                  'shrink-0 flex items-center gap-2 px-4 h-11 rounded-full text-sm font-bold transition-colors',
                  activo ? 'text-[#10141a]' : 'bg-white/5 text-white/65 hover:text-white hover:bg-white/10',
                )}
                style={activo ? { background: n.color } : undefined}
              >
                {n.nombre}
                <span className={cn('text-xs tabular-nums', activo ? 'opacity-60' : 'text-white/40')}>{vistasEn(lista)}/{lista.length}</span>
              </button>
            );
          })}
        </div>

        <ol className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
          {listaDe(filtro).map((l, i) => {
            const actual = l.id === leccion.id;
            const vista = vistas.includes(l.id);
            return (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => abrir(l)}
                  aria-current={actual ? 'true' : undefined}
                  className={cn(
                    'w-full h-full text-left px-3 py-3 rounded-xl flex items-center gap-3 transition-colors',
                    actual ? 'bg-soccer-green/10 ring-1 ring-inset ring-soccer-green/30' : 'bg-surface-low hover:bg-surface',
                  )}
                >
                  <span
                    className={cn(
                      'shrink-0 w-8 h-8 rounded-lg flex items-center justify-center font-headline font-black text-xs tabular-nums',
                      actual ? 'bg-soccer-green text-[#003822]' : vista ? 'bg-soccer-green/15 text-soccer-green' : 'bg-white/5 text-white/55',
                    )}
                  >
                    {actual ? <Play size={13} fill="currentColor" className="ml-0.5" /> : vista ? <Check size={15} /> : i + 1}
                  </span>
                  <span className="min-w-0 font-headline font-bold text-[15px] text-white leading-tight">{l.titulo}</span>
                </button>
              </li>
            );
          })}
        </ol>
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
