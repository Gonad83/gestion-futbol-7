import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Pause, Play, RotateCcw, Share2, X } from 'lucide-react';
import { plural } from '../../lib/temporada';
import type { Wrapped } from '../../lib/wrapped';
import './wrapped.css';

type Tono = 'noche' | 'verde' | 'azul' | 'oro';
type Trazo = 'centro' | 'area' | 'corner';
interface Lamina { id: string; tono: Tono; trazo: Trazo; contenido: ReactNode }

const INICIALES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

/** Líneas de cancha, el dibujo de fondo de todas las láminas. */
function Cancha({ trazo }: { trazo: Trazo }) {
  return (
    <svg className="wr-cancha" viewBox="0 0 400 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {trazo === 'centro' && <><path d="M0 400H400" /><circle cx="200" cy="400" r="150" /><circle cx="200" cy="400" r="4" /></>}
      {trazo === 'area' && <><path d="M40 0V230H360V0M120 0V90H280V0" /><path d="M125 230A85 85 0 0 0 275 230" /></>}
      {trazo === 'corner' && <><path d="M376 0V776H0" /><path d="M376 676A100 100 0 0 0 276 776" /></>}
    </svg>
  );
}

const puesto = (n: number | null, que: string) => (n === 1 ? `Nadie en el equipo ${que} más que tú.` : n === 2 ? 'Segundo lugar del equipo.' : n === 3 ? 'Tercer lugar del equipo.' : null);

function armarLaminas(w: Wrapped, nombre: string, equipo: string): Lamina[] {
  const r = w.resumen;
  const proximo = r.anio + 1;
  const max = Math.max(1, ...w.porMes);
  const total = w.partidos.length;
  const columnas = total <= 12 ? 4 : total <= 35 ? 7 : total <= 70 ? 10 : 13;
  const l: Lamina[] = [];

  l.push({ id: 'portada', tono: 'verde', trazo: 'centro', contenido: (
    <>
      <p className="wr-texto">{equipo}</p>
      <p className="wr-numero" style={{ fontSize: 'clamp(6rem, 34vw, 9rem)' }}>{r.anio}</p>
      <h1 className="wr-titulo mt-3">{nombre}, este fue tu año en la cancha</h1>
    </>
  ) });

  if (r.jugados === 0) {
    l.push({ id: 'sin-partidos', tono: 'noche', trazo: 'area', contenido: (
      <>
        <h2 className="wr-titulo">Este año no coincidimos en la cancha</h2>
        <p className="wr-texto mt-4 opacity-80">Pasa: trabajo, lesiones, la vida. Tu lugar en el equipo sigue siendo tuyo.</p>
      </>
    ) });
  } else {
    l.push({ id: 'partidos', tono: 'noche', trazo: 'corner', contenido: (
      <>
        <p className="wr-numero" style={{ color: 'var(--wr-acento)' }}>{r.jugados}</p>
        <h2 className="wr-titulo">{r.jugados === 1 ? 'partido jugado' : 'partidos jugados'}</h2>
        <div className="grid gap-2 mt-7" style={{ gridTemplateColumns: `repeat(${columnas}, 1fr)`, maxWidth: columnas * 34 }}
          role="img" aria-label={`Jugaste ${r.jugados} de ${total} partidos`}>
          {w.partidos.map((p) => (
            <span key={p.id} className="aspect-square rounded-full" style={p.jugo ? { background: 'var(--wr-acento)' } : { boxShadow: 'inset 0 0 0 2px rgba(255,255,255,.28)' }} />
          ))}
        </div>
        <p className="wr-texto mt-6 opacity-80">
          Cada punto verde es un día en que estuviste. {puesto(w.puestoJugados, 'jugó')}
        </p>
      </>
    ) });

    l.push({ id: 'mes', tono: 'azul', trazo: 'area', contenido: (
      <>
        <h2 className="wr-titulo">
          {w.porMes.filter((n) => n === max).length === 1 ? <><span className="capitalize">{r.mesTop}</span> fue tu mes</> : 'Así se movió tu año'}
        </h2>
        <div className="flex items-end gap-1.5 h-44 mt-8" role="img" aria-label={`Partidos jugados por mes: ${w.porMes.join(', ')}`}>
          {w.porMes.map((n, i) => (
            <div key={i} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5 text-xs font-bold">
              {n === max && <span>{n}</span>}
              <span className="w-full rounded-t-md" style={{ height: `${Math.max(2, (n / max) * 78)}%`, background: 'var(--wr-tinta)', opacity: n === max ? 1 : 0.4 }} />
              <span>{INICIALES[i]}</span>
            </div>
          ))}
        </div>
        {r.mejorRacha > 1 && <p className="wr-texto mt-7">Y llegaste a jugar {r.mejorRacha} partidos seguidos sin fallar.</p>}
      </>
    ) });
  }

  if (r.goles > 0 || r.asistencias > 0) {
    const conGoles = r.goles > 0;
    const n = conGoles ? r.goles : r.asistencias;
    l.push({ id: 'goles', tono: 'verde', trazo: 'area', contenido: (
      <>
        <p className="wr-numero">{n}</p>
        <h2 className="wr-titulo">{conGoles ? (n === 1 ? 'gol' : 'goles') : (n === 1 ? 'asistencia de gol' : 'asistencias de gol')}</h2>
        <p className="wr-texto mt-5">
          {conGoles && r.asistencias > 0 && `Y ${plural(r.asistencias, 'asistencia', 'asistencias')} para que otros celebraran. `}
          {(conGoles ? puesto(w.puestoGoles, 'convirtió') : puesto(w.puestoAsistencias, 'asistió')) ?? 'Cada uno se gritó como una final.'}
        </p>
      </>
    ) });
  }

  if (r.ganados > 0) {
    l.push({ id: 'triunfos', tono: 'noche', trazo: 'centro', contenido: (
      <>
        <p className="wr-numero" style={{ color: 'var(--wr-acento)' }}>{r.ganados}</p>
        <h2 className="wr-titulo">{r.ganados === 1 ? 'triunfo celebrado' : 'triunfos celebrados'}</h2>
        <p className="wr-texto mt-5 opacity-80">
          {r.empatados + r.perdidos > 0
            ? `También ${[r.empatados && plural(r.empatados, 'empate', 'empates'), r.perdidos && plural(r.perdidos, 'derrota', 'derrotas')].filter(Boolean).join(' y ')}. De ahí también se aprende.`
            : 'Ni un empate ni una derrota. Año perfecto.'}
        </p>
      </>
    ) });
  }

  if (r.mvps > 0) {
    l.push({ id: 'mvp', tono: 'oro', trazo: 'centro', contenido: (
      <>
        <p className="wr-numero">{r.mvps}</p>
        <h2 className="wr-titulo">{r.mvps === 1 ? 'vez MVP del partido' : 'veces MVP del partido'}</h2>
        <p className="wr-texto mt-5">Lo decidieron quienes jugaron contigo. No hay mejor premio.</p>
      </>
    ) });
  }

  if (r.socio) {
    l.push({ id: 'socio', tono: 'azul', trazo: 'centro', contenido: (
      <>
        <p className="wr-texto">Tu dupla del año</p>
        <h2 className="wr-titulo mt-2" style={{ fontSize: '3.25rem' }}>{r.socio.nombre}</h2>
        <p className="wr-texto mt-5">Compartieron equipo en {r.socio.veces} partidos. Mándale un abrazo de fin de año.</p>
      </>
    ) });
  }

  l.push({ id: 'sello', tono: r.mvps > 0 ? 'noche' : 'oro', trazo: 'corner', contenido: (
    <>
      <p className="wr-texto">Si tu {r.anio} tuviera un nombre, sería</p>
      <h2 className="wr-titulo mt-3" style={{ fontSize: '3.5rem', color: 'var(--wr-acento)' }}>{w.sello.nombre}</h2>
      <p className="wr-texto mt-5">{w.sello.texto}</p>
    </>
  ) });

  l.push({ id: 'proximo', tono: 'verde', trazo: 'area', contenido: (
    <>
      <h2 className="wr-titulo" style={{ fontSize: '3rem' }}>El {proximo} va a ser mejor</h2>
      <p className="wr-texto mt-4">Tres desafíos para ti:</p>
      <ul className="mt-3 space-y-2">
        {w.metas.map((m) => (
          <li key={m} className="wr-texto rounded-2xl px-4 py-3" style={{ background: 'rgba(0,56,34,.12)' }}>{m}</li>
        ))}
      </ul>
      <p className="wr-texto mt-6">{w.mensaje}</p>
    </>
  ) });
  return l;
}

interface Props {
  wrapped: Wrapped;
  nombre: string;
  equipo: string;
  compartiendo: boolean;
  onCompartir: () => void;
  onCerrar: () => void;
  /** Para el capitán: elegir de quién ver el Wrapped. */
  selector?: ReactNode;
}

/** El Wrapped contado como una historia: avanza solo, se toca para adelantar o volver y se puede pausar. */
export function Historia({ wrapped, nombre, equipo, compartiendo, onCompartir, onCerrar, selector }: Props) {
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [presionado, setPresionado] = useState(false);
  const desde = useRef(0);
  const r = wrapped.resumen;

  const cifras = [
    { valor: r.jugados, texto: r.jugados === 1 ? 'partido' : 'partidos' },
    { valor: `${r.asistenciaPct}%`, texto: 'asistencia' },
    ...(r.goles ? [{ valor: r.goles, texto: r.goles === 1 ? 'gol' : 'goles' }] : []),
    ...(r.asistencias ? [{ valor: r.asistencias, texto: r.asistencias === 1 ? 'asistencia de gol' : 'asistencias de gol' }] : []),
    ...(r.ganados ? [{ valor: r.ganados, texto: r.ganados === 1 ? 'triunfo' : 'triunfos' }] : []),
    ...(r.mvps ? [{ valor: r.mvps, texto: r.mvps === 1 ? 'vez MVP' : 'veces MVP' }] : []),
  ];

  const laminas: Lamina[] = [...armarLaminas(wrapped, nombre, equipo), { id: 'final', tono: 'noche', trazo: 'centro', contenido: (
    <>
      <p className="wr-texto opacity-80">{equipo}, {r.anio}</p>
      <h2 className="wr-titulo mt-1">{nombre}</h2>
      <p className="wr-texto mt-1" style={{ color: 'var(--wr-acento)' }}>{wrapped.sello.nombre}</p>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 mt-7">
        {cifras.map((c) => (
          <div key={c.texto} className="flex flex-col-reverse">
            <dt className="text-sm font-semibold text-white/70">{c.texto}</dt>
            <dd className="font-headline text-4xl font-black tabular-nums">{c.valor}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 space-y-3">
        <button type="button" onClick={onCompartir} disabled={compartiendo} className="w-full h-12 rounded-full font-bold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60" style={{ background: '#44f3a9', color: '#003822' }}>
          <Share2 size={18} /> {compartiendo ? 'Creando imagen…' : 'Compartir Wrapped'}
        </button>
        <button type="button" onClick={() => { setI(0); setPausa(false); }} className="w-full h-12 rounded-full font-bold flex items-center justify-center gap-2 cursor-pointer" style={{ background: '#262a31' }}>
          <RotateCcw size={18} /> Ver de nuevo
        </button>
        {selector}
      </div>
    </>
  ) }];

  const ultima = laminas.length - 1;
  const actual = laminas[Math.min(i, ultima)];
  const ir = (paso: number) => setI((n) => Math.max(0, Math.min(ultima, n + paso)));

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar();
      if (e.target instanceof HTMLSelectElement) return;
      if (e.key === 'ArrowRight') setI((n) => Math.min(ultima, n + 1));
      if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1));
    };
    window.addEventListener('keydown', tecla);
    return () => window.removeEventListener('keydown', tecla);
  }, [ultima, onCerrar]);

  // Mantener apretado detiene la historia; al soltar después de un rato no se cambia de lámina.
  const toque = (paso: number) => ({
    onPointerDown: () => { desde.current = Date.now(); setPresionado(true); },
    onPointerUp: () => setPresionado(false),
    onPointerLeave: () => setPresionado(false),
    onPointerCancel: () => setPresionado(false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
    onClick: (e: React.MouseEvent) => { if (e.detail === 0 || Date.now() - desde.current < 350) ir(paso); },
  });

  return (
    <div className="wr-fondo">
      <main className={`wr-marco wr-${actual.tono} ${pausa || presionado ? 'wr-pausa' : ''}`} aria-label={`Wrapped ${r.anio} de ${nombre}`}>
        <Cancha trazo={actual.trazo} />
        {i > 0 && i < ultima && <button type="button" aria-label="Anterior" className="wr-toque left-0 w-1/3" {...toque(-1)} />}
        {i < ultima && <button type="button" aria-label="Siguiente" className="wr-toque right-0 w-2/3" {...toque(1)} />}

        <div className="wr-avance" aria-hidden="true">
          {laminas.map((l, n) => (
            <span key={l.id} className="wr-tramo">
              {n < i || (n === i && i === ultima) ? <i /> : n === i ? <i className="corre" onAnimationEnd={() => ir(1)} /> : null}
            </span>
          ))}
        </div>
        <div className="absolute z-[3] right-2 flex" style={{ top: 'calc(env(safe-area-inset-top) + 22px)' }}>
          {i < ultima && (
            <button type="button" onClick={() => setPausa((p) => !p)} aria-label={pausa ? 'Continuar' : 'Pausar'} className="w-11 h-11 flex items-center justify-center cursor-pointer">
              {pausa ? <Play size={20} fill="currentColor" /> : <Pause size={20} fill="currentColor" />}
            </button>
          )}
          <button type="button" onClick={onCerrar} aria-label="Cerrar" className="w-11 h-11 flex items-center justify-center cursor-pointer"><X size={24} /></button>
        </div>

        <section key={actual.id} className={`wr-lamina ${i === ultima ? 'wr-final' : ''}`} aria-live="polite">{actual.contenido}</section>
      </main>
    </div>
  );
}
