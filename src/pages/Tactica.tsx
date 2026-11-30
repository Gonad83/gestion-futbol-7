import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ArrowRight, BookOpen, Check, Film, Link2 } from 'lucide-react';
import { PizarraAnimada } from '../components/PizarraAnimada';
import { useAuth } from '../hooks/useAuth';
import { BIBLIOGRAFIA, LECCIONES, NIVELES, PUESTOS, leccionesPara, puestoDe, type Nivel, type Puesto } from '../lib/tactica';
import { cn } from '../lib/utils';

const CLAVE_VISTAS = 'tactica-vistas';
const CLAVE_PUESTO = 'tactica-puesto';
type Filtro = Nivel | 'para-ti';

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
  const paraTi = puesto ? leccionesPara(puesto) : [];

  // Sin lección en el enlace se abre la primera que le sirve a su puesto.
  const leccion = LECCIONES.find((l) => l.id === params.get('l')) ?? paraTi[0] ?? LECCIONES[0];
  const indice = LECCIONES.indexOf(leccion);
  const enParaTi = paraTi.indexOf(leccion);
  // Dentro de sus recomendadas sigue ese orden; al terminarlas, el general.
  const siguiente = (enParaTi >= 0 ? paraTi[enParaTi + 1] : undefined) ?? LECCIONES[indice + 1];
  const nivel = NIVELES.find((n) => n.id === leccion.nivel)!;

  // El nivel elegido a mano vale mientras no se cambie de lección; al abrir
  // otra, la lista muestra el nivel de esa lección.
  const [eleccion, setEleccion] = useState<{ leccion: string; nivel: Filtro } | null>(null);
  const filtroElegido = eleccion?.leccion === leccion.id ? eleccion.nivel : enParaTi >= 0 ? 'para-ti' : leccion.nivel;
  const filtro: Filtro = filtroElegido === 'para-ti' && !puesto ? leccion.nivel : filtroElegido;

  const elegirPuesto = (id: Puesto) => {
    setPuestoElegido(id);
    setEleccion({ leccion: leccion.id, nivel: 'para-ti' });
    try { localStorage.setItem(CLAVE_PUESTO, id); } catch { /* sin almacenamiento, vale solo esta visita */ }
  };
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

  const abrir = (id: string, mismaPestana = false) => {
    setAbiertas((previas) => [...previas, leccion.id]);
    // Desde la lista se queda en la pestaña donde estaba; «Siguiente» va a la de la lección.
    if (mismaPestana) setEleccion({ leccion: id, nivel: filtro });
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

  const vistasParaTi = paraTi.filter((l) => vistas.includes(l.id)).length;
  const pestanas: { id: Filtro; nombre: string; color: string; bajada: string }[] = [
    ...(puesto ? [{
      id: 'para-ti' as const,
      nombre: 'Para ti',
      color: '#44f3a9',
      bajada: `Lo que más le sirve a tu puesto (${PUESTOS.find((p) => p.id === puesto)!.nombre.toLowerCase()}): llevas ${vistasParaTi} de ${paraTi.length}. Después, sigue con las demás pestañas.`,
    }] : []),
    ...NIVELES,
  ];

  const vistasValidas = vistas.filter((id) => LECCIONES.some((l) => l.id === id)).length;

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.25em] text-soccer-green mb-1">Escuela táctica</p>
          <h1 className="font-headline text-3xl md:text-4xl font-black tracking-tight text-white">Cómo jugamos</h1>
          <p className="text-sm text-white/60 mt-1">Fútbol 7 explicado con fichas, de lo básico a lo avanzado.</p>
        </div>
        <div className="text-right">
          <p className="font-headline text-2xl font-black tabular-nums text-white">
            {vistasValidas}<span className="text-white/40 text-base"> / {LECCIONES.length}</span>
          </p>
          <p className="text-[11px] font-semibold uppercase tracking-widest text-white/50">lecciones vistas</p>
        </div>
      </header>

      <section id="leccion" aria-labelledby="titulo-leccion" className="space-y-5 scroll-mt-4">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] mb-1" style={{ color: nivel.color }}>
            {nivel.nombre} · Lección {indice + 1}
          </p>
          <h2 id="titulo-leccion" className="font-headline text-2xl font-black tracking-tight text-white">{leccion.titulo}</h2>
          <p className="text-sm text-white/60 mt-0.5">{leccion.resumen}</p>
        </div>

        <PizarraAnimada key={leccion.id} leccion={leccion}>
          <div className="rounded-2xl bg-surface-low p-4 md:p-5">
            <h3 className="text-[11px] font-bold uppercase tracking-[0.2em] text-white/50 mb-3">Para llevar a la cancha</h3>
            <ul className="space-y-2">
              {leccion.claves.map((clave) => (
                <li key={clave} className="flex gap-2.5 text-sm text-white/85 leading-snug">
                  <Check size={16} className="shrink-0 mt-0.5 text-soccer-green" />
                  {clave}
                </li>
              ))}
            </ul>
            <p className="text-xs text-white/50 mt-4 leading-relaxed">
              Para profundizar: {leccion.fuentes.map((f) => BIBLIOGRAFIA[f].cita.split('.')[0].split(',')[0]).join(' · ')}
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            {siguiente && (
              <button type="button" onClick={() => abrir(siguiente.id)} className="btn-primary flex-1 min-w-[12rem] flex items-center justify-center gap-2 !py-3">
                <span className="truncate">Siguiente: {siguiente.titulo}</span>
                <ArrowRight size={16} className="shrink-0" />
              </button>
            )}
            <button
              type="button"
              onClick={compartirVideo}
              disabled={preparandoVideo}
              className="flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold transition-colors bg-white/5 text-white/70 hover:text-white hover:bg-white/10 disabled:opacity-60"
            >
              <Film size={16} />
              {preparandoVideo ? 'Preparando…' : 'Compartir video'}
            </button>
            <button
              type="button"
              onClick={copiarEnlace}
              className={cn(
                'flex items-center justify-center gap-2 px-4 py-3 rounded-xl text-sm font-bold transition-colors',
                copiado ? 'bg-soccer-green/15 text-soccer-green' : 'bg-white/5 text-white/70 hover:text-white hover:bg-white/10',
              )}
            >
              {copiado ? <Check size={16} /> : <Link2 size={16} />}
              {copiado ? 'Enlace copiado' : 'Copiar enlace'}
            </button>
          </div>
        </PizarraAnimada>
      </section>

      <section aria-labelledby="titulo-lecciones" className="space-y-4">
        <h2 id="titulo-lecciones" className="font-headline text-xl font-black tracking-tight text-white">Todas las lecciones</h2>

        <div className="rounded-2xl bg-surface-low p-4">
          <p className="text-sm font-semibold text-white/85">
            {puesto ? 'Tu puesto' : '¿En qué puesto juegas?'}
            <span className="font-normal text-white/50">
              {puesto
                ? puestoElegido || !playerProfile?.position ? ' · elegido por ti' : ` · según tu ficha (${playerProfile.position})`
                : ' Elige uno y te mostramos primero las lecciones que más te sirven.'}
            </span>
          </p>
          <div className="flex flex-wrap gap-2 mt-3">
            {PUESTOS.map((p) => (
              <button
                key={p.id}
                type="button"
                aria-pressed={puesto === p.id}
                onClick={() => elegirPuesto(p.id)}
                className={cn(
                  'px-3.5 h-10 rounded-full text-sm font-bold transition-colors',
                  puesto === p.id ? 'bg-soccer-green text-[#003822]' : 'bg-white/5 text-white/65 hover:text-white hover:bg-white/10',
                )}
              >
                {p.nombre}
              </button>
            ))}
          </div>
        </div>

        <div className="flex gap-2 overflow-x-auto pb-1 -mx-4 px-4 md:mx-0 md:px-0" role="tablist" aria-label="Nivel">
          {pestanas.map((n) => {
            const activo = filtro === n.id;
            return (
              <button
                key={n.id}
                type="button"
                role="tab"
                aria-selected={activo}
                onClick={() => setEleccion({ leccion: leccion.id, nivel: n.id })}
                className={cn(
                  'shrink-0 px-4 h-11 rounded-full text-sm font-bold transition-colors',
                  activo ? 'text-[#10141a]' : 'bg-white/5 text-white/65 hover:text-white hover:bg-white/10',
                )}
                style={activo ? { background: n.color } : undefined}
              >
                {n.nombre}
              </button>
            );
          })}
        </div>
        <p className="text-sm text-white/55">{pestanas.find((n) => n.id === filtro)!.bajada}</p>

        <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {(filtro === 'para-ti' ? paraTi : LECCIONES.filter((l) => l.nivel === filtro)).map((l) => {
            const i = LECCIONES.indexOf(l);
            const actual = l.id === leccion.id;
            const vista = vistas.includes(l.id);
            return (
              <li key={l.id}>
                <button
                  type="button"
                  onClick={() => abrir(l.id, true)}
                  aria-current={actual ? 'true' : undefined}
                  className={cn(
                    'w-full h-full text-left p-4 rounded-2xl flex gap-3.5 transition-colors',
                    actual ? 'bg-soccer-green/10 ring-1 ring-inset ring-soccer-green/30' : 'bg-surface-low hover:bg-surface',
                  )}
                >
                  <span
                    className={cn(
                      'shrink-0 w-9 h-9 rounded-xl flex items-center justify-center font-headline font-black text-sm tabular-nums',
                      vista ? 'bg-soccer-green/15 text-soccer-green' : 'bg-white/5 text-white/60',
                    )}
                  >
                    {vista && !actual ? <Check size={16} /> : i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="block font-headline font-bold text-white leading-tight">{l.titulo}</span>
                    <span className="block text-xs text-white/55 mt-1 leading-snug">{l.resumen}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      <section aria-labelledby="titulo-libros" className="space-y-4">
        <div className="flex items-center gap-2.5">
          <BookOpen size={18} className="text-neon-gold" />
          <h2 id="titulo-libros" className="font-headline text-xl font-black tracking-tight text-white">Libros y fuentes</h2>
        </div>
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
      </section>
    </div>
  );
}
