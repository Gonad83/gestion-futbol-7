import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Pause, Play, Volume2, VolumeX, X } from 'lucide-react';
import duraciones from '../../lib/wrappedVoz.json';
import { Sonido } from './sonido';
import './wrapped.css';

export type Voz = keyof typeof duraciones;
export interface Lamina {
  id: string;
  tono: 'noche' | 'verde' | 'azul' | 'oro';
  trazo: 'centro' | 'area' | 'corner';
  contenido: ReactNode;
  voz?: Voz;
  ovacion?: boolean;
  /** Lo que llena la pantalla detrás del texto, en vez de la cancha. */
  fondo?: ReactNode;
  /** Tiempo mínimo en pantalla, para las que tienen más que leer. */
  minimo?: number;
}

/** Líneas de cancha, el dibujo de fondo de todas las láminas. */
function Cancha({ trazo }: { trazo: Lamina['trazo'] }) {
  return (
    <svg className="wr-cancha" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {trazo === 'centro' && <><path d="M0 400H400" /><circle cx="200" cy="400" r="150" /><circle cx="200" cy="400" r="4" /></>}
      {trazo === 'area' && <><path d="M40 0V230H360V0M120 0V90H280V0" /><path d="M125 230A85 85 0 0 0 275 230" /></>}
      {trazo === 'corner' && <><path d="M376 0V776H0" /><path d="M376 676A100 100 0 0 0 276 776" /></>}
    </svg>
  );
}

/** Foto redonda; sin foto (o si no carga), la inicial. */
export function Foto({ url, nombre, className = '' }: { url: string | null; nombre: string; className?: string }) {
  const [falla, setFalla] = useState(false);
  return (
    <span className={`wr-foto ${className}`}>
      {url && !falla ? <img src={url} alt="" onError={() => setFalla(true)} /> : <span aria-hidden="true">{nombre.charAt(0)}</span>}
    </span>
  );
}

const quieto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Número grande que sube hasta su valor. Para lectores de pantalla va directo el final. */
export function Cuenta({ hasta, acento }: { hasta: number; acento?: boolean }) {
  const [n, setN] = useState(() => (quieto() ? hasta : 0));
  useEffect(() => {
    if (quieto()) return;
    const inicio = performance.now();
    let cuadro = 0;
    const paso = (ahora: number) => {
      const t = Math.min(1, (ahora - inicio) / 1300);
      setN(Math.round(hasta * (1 - (1 - t) ** 3)));
      if (t < 1) cuadro = requestAnimationFrame(paso);
    };
    cuadro = requestAnimationFrame(paso);
    return () => cancelAnimationFrame(cuadro);
  }, [hasta]);
  return <p className="wr-numero" style={acento ? { color: 'var(--wr-acento)' } : undefined}><span aria-hidden="true">{n}</span><span className="sr-only">{hasta}</span></p>;
}

interface Props {
  laminas: Lamina[];
  /** La última: tiene botones, se queda quieta y permite volver a empezar. */
  final: (verDeNuevo: () => void) => ReactNode;
  etiqueta: string;
  /** Texto del botón de la portada. */
  partir: string;
  /** Hay algo encima (el video): la música y el avance esperan. */
  detenida?: boolean;
  onCerrar: () => void;
}

/** Reproduce láminas como una historia: avanza sola, se toca para adelantar o volver y se puede pausar. */
export function Reproductor({ laminas: antes, final, etiqueta, partir, detenida: tapada = false, onCerrar }: Props) {
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [presionado, setPresionado] = useState(false);
  const [empezo, setEmpezo] = useState(false);
  const [silencio, setSilencio] = useState(() => localStorage.getItem('wrapped-silencio') === '1');
  const [vuelta, setVuelta] = useState(0);
  const sonido = useRef<Sonido | null>(null);
  const desde = useRef(0);

  const verDeNuevo = () => { setI(0); setPausa(false); setVuelta((n) => n + 1); };
  const ultima = antes.length;
  const actual: Lamina = antes[i] ?? { id: 'final', tono: 'noche', trazo: 'centro', contenido: final(verDeNuevo) };
  const voces = antes.flatMap((l) => (l.voz ? [`voz-${l.voz}`] : [])).join(' ');
  const detenida = pausa || presionado || tapada;

  useEffect(() => {
    const s = new Sonido();
    s.preparar(['musica', 'ovacion', ...voces.split(' ').filter(Boolean)]);
    sonido.current = s;
    return () => s.cerrar();
  }, [voces]);

  // Cambiar de pestaña o bloquear el celular pone pausa: si no, la música seguiría sola.
  useEffect(() => {
    const oculta = () => { if (document.hidden) setPausa(true); };
    document.addEventListener('visibilitychange', oculta);
    return () => document.removeEventListener('visibilitychange', oculta);
  }, []);

  // Al ver de nuevo, la música parte desde el principio.
  useEffect(() => { if (vuelta) void sonido.current?.ponerMusica(); }, [vuelta]);
  useEffect(() => { sonido.current?.pausar(detenida); }, [detenida]);
  useEffect(() => {
    sonido.current?.silenciar(silencio);
    localStorage.setItem('wrapped-silencio', silencio ? '1' : '0');
  }, [silencio]);
  useEffect(() => {
    if (empezo) void sonido.current?.lamina(actual.voz && `voz-${actual.voz}`, !!actual.ovacion);
  }, [empezo, actual.id, actual.voz, actual.ovacion]);

  // El sonido solo puede partir desde un toque, así que la portada espera al botón.
  const empezar = () => { sonido.current?.empezar(silencio); setEmpezo(true); };
  const ir = (paso: number) => {
    if (!empezo) empezar();
    else setI((n) => Math.max(0, Math.min(ultima, n + paso)));
  };

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
      if (!empezo || e.target instanceof HTMLSelectElement) return;
      if (e.key === 'ArrowRight') setI((n) => Math.min(ultima, n + 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ultima, onCerrar, empezo]);

  // Mantener apretado detiene la historia; al soltar después de un rato no se cambia de lámina.
  const toque = (paso: number) => ({
    onPointerDown: () => { desde.current = Date.now(); setPresionado(true); },
    onPointerUp: () => setPresionado(false),
    onPointerLeave: () => setPresionado(false),
    onPointerCancel: () => setPresionado(false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: (e: React.MouseEvent) => { if (e.detail === 0 || Date.now() - desde.current < 350) ir(paso); },
  });

  const dura = Math.max(actual.minimo ?? 7000, (actual.voz ? duraciones[actual.voz] : 0) + (actual.ovacion ? 3000 : 2300));

  return (
    <div className="wr-fondo">
      <main className={`wr-marco wr-${actual.tono} ${detenida ? 'wr-pausa' : ''}`} style={{ '--wr-dura': `${dura}ms` } as CSSProperties} aria-label={etiqueta}>
        {actual.fondo ? <span className="wr-retrato">{actual.fondo}</span> : <Cancha trazo={actual.trazo} />}
        {i > 0 && i < ultima && <button type="button" aria-label="Anterior" className="wr-toque left-0 w-1/3" {...toque(-1)} />}
        {i < ultima && <button type="button" aria-label="Siguiente" className="wr-toque right-0 w-2/3" {...toque(1)} />}

        <div className="wr-avance" aria-hidden="true">
          {[...antes.map((l) => l.id), 'final'].map((id, n) => (
            <span key={id} className="wr-tramo">
              {n < i || (n === i && i === ultima) ? <i /> : n === i && empezo ? <i className="corre" onAnimationEnd={() => ir(1)} /> : null}
            </span>
          ))}
        </div>
        <div className="absolute z-[3] right-2 flex" style={{ top: 'calc(env(safe-area-inset-top) + 22px)' }}>
          <button type="button" onClick={() => setSilencio((v) => !v)} aria-label={silencio ? 'Activar sonido' : 'Silenciar'} className="w-11 h-11 flex items-center justify-center cursor-pointer">
            {silencio ? <VolumeX size={22} /> : <Volume2 size={22} />}
          </button>
          {empezo && i < ultima && (
            <button type="button" onClick={() => setPausa((p) => !p)} aria-label={pausa ? 'Continuar' : 'Pausar'} className="w-11 h-11 flex items-center justify-center cursor-pointer">
              {pausa ? <Play size={20} fill="currentColor" /> : <Pause size={20} fill="currentColor" />}
            </button>
          )}
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="w-11 h-11 flex items-center justify-center cursor-pointer"><X size={24} /></button>
        </div>

        <section key={actual.id} className={`wr-lamina ${i === ultima ? 'wr-final' : ''} ${actual.fondo ? 'wr-abajo' : ''}`} aria-live="polite">{actual.contenido}
          {/* Al empezar se esconde sin soltar su espacio, para que la portada no salte. */}
          {i === 0 && (
            <button type="button" onClick={empezar} style={{ visibility: empezo ? 'hidden' : 'visible' }} className="wr-partir mt-8 h-14 px-8 self-start rounded-full font-bold text-lg flex items-center gap-2.5 cursor-pointer">
              <Play size={20} fill="currentColor" /> {partir}
            </button>
          )}
        </section>
      </main>
    </div>
  );
}
