import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Pause, Play, RotateCcw, Share2, Volume2, VolumeX, X } from 'lucide-react';
import { plural } from '../../lib/temporada';
import { diaDe } from '../../lib/extras';
import type { Wrapped } from '../../lib/wrapped';
import duraciones from '../../lib/wrappedVoz.json';
import { Sonido } from './sonido';
import './wrapped.css';

type Tono = 'noche' | 'verde' | 'azul' | 'oro';
type Trazo = 'centro' | 'area' | 'corner';
interface Lamina { id: string; tono: Tono; trazo: Trazo; contenido: ReactNode; voz?: keyof typeof duraciones; ovacion?: boolean; fondo?: string | null }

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

/** Foto redonda; sin foto (o si no carga), la inicial. */
function Foto({ url, nombre, className = '' }: { url: string | null; nombre: string; className?: string }) {
  const [falla, setFalla] = useState(false);
  return (
    <span className={`wr-foto ${className}`}>
      {url && !falla ? <img src={url} alt="" onError={() => setFalla(true)} /> : <span aria-hidden="true">{nombre.charAt(0)}</span>}
    </span>
  );
}

/** Número grande que sube hasta su valor. Para lectores de pantalla va directo el final. */
function Cuenta({ hasta, acento }: { hasta: number; acento?: boolean }) {
  const [n, setN] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? hasta : 0));
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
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

/** Tamaño de letra para que la palabra más larga quepa entera en un celular. */
const letra = (texto: string, max: number) => `${Math.min(max, 30 / Math.max(...texto.split(' ').map((p) => p.length)))}rem`;

const fechaLarga = (iso: string) => new Date(iso).toLocaleDateString('es-CL', { timeZone: 'America/Santiago', day: 'numeric', month: 'long' });

const puesto = (n: number | null, que: string) => (n === 1 ? `Nadie en el equipo ${que} más que tú.` : n === 2 ? 'Segundo lugar del equipo.' : n === 3 ? 'Tercer lugar del equipo.' : null);

function armarLaminas(w: Wrapped, nombre: string, corto: string, equipo: string): Lamina[] {
  const r = w.resumen;
  const proximo = r.anio + 1;
  const max = Math.max(1, ...w.porMes);
  const total = w.partidos.length;
  const columnas = total <= 12 ? 4 : total <= 35 ? 7 : total <= 70 ? 10 : 13;
  const l: Lamina[] = [];

  l.push({ id: 'portada', tono: 'verde', trazo: 'centro', voz: 'portada', contenido: (
    <>
      <Foto url={w.foto} nombre={nombre} className="wr-foto-grande" />
      <p className="wr-texto mt-6">{equipo}, {r.anio}</p>
      <h1 className="wr-titulo mt-1" style={{ fontSize: letra(w.cronica.titular, 2.5) }}>{w.cronica.titular}</h1>
    </>
  ) });

  const x = w.extras;
  if (r.jugados === 0 && !x.torneo) {
    l.push({ id: 'sin-partidos', tono: 'noche', trazo: 'area', voz: 'sin-partidos', contenido: (
      <>
        <h2 className="wr-titulo">Este año no coincidimos en la cancha</h2>
        <p className="wr-texto mt-4 opacity-80">Pasa: trabajo, lesiones, la vida. Tu lugar en el equipo sigue siendo tuyo.</p>
      </>
    ) });
  } else if (r.jugados > 0) {
    l.push({ id: 'partidos', tono: 'noche', trazo: 'corner', voz: 'partidos', contenido: (
      <>
        <Cuenta hasta={r.jugados} acento />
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

    l.push({ id: 'mes', tono: 'azul', trazo: 'area', voz: r.jugados >= 3 ? 'mes' : undefined, contenido: (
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
    l.push({ id: 'goles', tono: 'verde', trazo: 'area', voz: 'goles', ovacion: true, contenido: (
      <>
        <Cuenta hasta={n} />
        <h2 className="wr-titulo">{conGoles ? (n === 1 ? 'gol' : 'goles') : (n === 1 ? 'asistencia de gol' : 'asistencias de gol')}</h2>
        <p className="wr-texto mt-5">
          {conGoles && r.asistencias > 0 && `Y ${plural(r.asistencias, 'asistencia', 'asistencias')} para que otros celebraran. `}
          {(conGoles ? puesto(w.puestoGoles, 'convirtió') : puesto(w.puestoAsistencias, 'asistió')) ?? 'Cada uno se gritó como una final.'}
        </p>
      </>
    ) });
  }

  if (w.mejor) {
    const m = w.mejor;
    const aporte = [m.goles && plural(m.goles, 'gol', 'goles'), m.asistencias && plural(m.asistencias, 'asistencia', 'asistencias')].filter(Boolean).join(' y ');
    const marcador = m.marcador;
    l.push({ id: 'mejor', tono: 'oro', trazo: 'corner', voz: 'mejor', contenido: (
      <>
        <p className="wr-texto">Tu mejor partido fue el {fechaLarga(m.fecha)}</p>
        <h2 className="wr-titulo mt-2" style={{ fontSize: '3.25rem' }}>{aporte}</h2>
        <p className="wr-texto mt-5">
          {marcador && (marcador.propios > marcador.rivales ? `Tu equipo ganó ${marcador.propios} a ${marcador.rivales}. ` : marcador.propios === marcador.rivales ? `Empataron ${marcador.propios} a ${marcador.rivales}, y diste todo. ` : 'El resultado no acompañó, pero tú sí. ')}
          {m.mvp && 'Y te eligieron MVP.'}
        </p>
      </>
    ) });
  }

  // Sin goles anotados, su gran partido es el que más votos le dio.
  const estelar = w.cronica.estelar;
  if (!w.mejor && estelar && estelar.votos > 1) {
    l.push({ id: 'estelar', tono: 'oro', trazo: 'corner', voz: 'mejor', ovacion: estelar.mvp, contenido: (
      <>
        <p className="wr-texto">Si pudieras volver a jugar un partido, que sea el del</p>
        <h2 className="wr-titulo mt-2" style={{ fontSize: '3.25rem' }}>{fechaLarga(estelar.fecha)}</h2>
        <p className="wr-texto mt-5">Ese día {estelar.votos} compañeros votaron por ti{estelar.mvp ? ' y te llevaste el MVP' : ''}.</p>
      </>
    ) });
  }

  if (r.ganados > 0) {
    l.push({ id: 'triunfos', tono: 'noche', trazo: 'centro', voz: r.empatados + r.perdidos > 0 ? 'triunfos' : undefined, contenido: (
      <>
        <Cuenta hasta={r.ganados} acento />
        <h2 className="wr-titulo">{r.ganados === 1 ? 'triunfo celebrado' : 'triunfos celebrados'}</h2>
        <p className="wr-texto mt-5 opacity-80">
          {r.empatados + r.perdidos > 0
            ? `También ${[r.empatados && plural(r.empatados, 'empate', 'empates'), r.perdidos && plural(r.perdidos, 'derrota', 'derrotas')].filter(Boolean).join(' y ')}. De ahí también se aprende.`
            : 'Ni un empate ni una derrota. Año perfecto.'}
        </p>
      </>
    ) });
  }

  if (w.votos.total > 0) {
    const { total: votos, partidos: enPartidos } = w.votos;
    l.push({ id: 'votos', tono: 'verde', trazo: 'centro', voz: 'votos', ovacion: true, contenido: (
      <>
        <Cuenta hasta={votos} />
        <h2 className="wr-titulo">{votos === 1 ? 'voto de tus compañeros' : 'votos de tus compañeros'}</h2>
        <p className="wr-texto mt-5">
          {votos === 1 ? 'Alguien terminó el partido pensando que la figura fuiste tú.' : `En ${plural(enPartidos, 'partido', 'partidos distintos')}, alguien pensó que la figura fuiste tú.`}
          
        </p>
      </>
    ) });
  } else if (r.mvps > 0) {
    l.push({ id: 'mvp', tono: 'verde', trazo: 'centro', voz: 'votos', ovacion: true, contenido: (
      <>
        <Cuenta hasta={r.mvps} />
        <h2 className="wr-titulo">{r.mvps === 1 ? 'vez MVP del partido' : 'veces MVP del partido'}</h2>
        <p className="wr-texto mt-5">Lo decidieron quienes jugaron contigo. No hay mejor premio.</p>
      </>
    ) });
  }

  if (x.semanas.length > 0) {
    l.push({ id: 'semana', tono: 'oro', trazo: 'area', ovacion: true, contenido: (
      <>
        <Foto url={w.foto} nombre={nombre} />
        <h2 className="wr-titulo mt-5">Jugador de la Semana{x.semanas.length > 1 && `, ${x.semanas.length} veces`}</h2>
        <ul className="mt-5 space-y-2">
          {x.semanas.map((s) => (
            <li key={s.partido} className="wr-texto rounded-2xl px-4 py-3 flex justify-between gap-3" style={{ background: 'rgba(58,37,0,.12)' }}>
              <span>{diaDe(s.semana)}</span><span>{plural(s.votos, 'voto', 'votos')}</span>
            </li>
          ))}
        </ul>
        {x.semanasLider && <p className="wr-texto mt-5">Nadie en el equipo lo ganó más veces que tú.</p>}
      </>
    ) });
  }

  if (x.lesion) {
    l.push({ id: 'lesion', tono: 'noche', trazo: 'area', contenido: (
      <>
        <h2 className="wr-titulo" style={{ color: 'var(--wr-acento)' }}>{x.lesion.titulo}</h2>
        <p className="wr-texto mt-5">{x.lesion.texto}</p>
      </>
    ) });
  }

  if (x.torneo) {
    l.push({ id: 'torneo', tono: 'verde', trazo: 'corner', contenido: (
      <>
        <h2 className="wr-titulo">{x.torneo.titulo}</h2>
        <p className="wr-texto mt-5">{x.torneo.texto}</p>
      </>
    ) });
  }

  if (r.socio) {
    l.push({ id: 'socio', tono: 'azul', trazo: 'centro', voz: 'socio', contenido: (
      <>
        <div className="flex mb-6"><Foto url={w.foto} nombre={nombre} /><Foto url={w.fotoSocio} nombre={r.socio.nombre} className="-ml-6" /></div>
        <p className="wr-texto">Tu dupla del año</p>
        <h2 className="wr-titulo mt-2" style={{ fontSize: letra(r.socio.nombre, 3.25) }}>{r.socio.nombre}</h2>
        <p className="wr-texto mt-5">Compartieron equipo en {r.socio.veces} partidos. {w.companeros > 1 && `Y en total jugaste con ${w.companeros} compañeros distintos. `}Mándale un abrazo.</p>
      </>
    ) });
  }

  const rival = w.cronica.rival;
  if (rival) {
    l.push({ id: 'rival', tono: 'oro', trazo: 'centro', contenido: (
      <>
        <div className="flex items-center gap-4 mb-6">
          <Foto url={w.foto} nombre={nombre} /><span className="wr-titulo" aria-hidden="true">vs</span><Foto url={w.fotoRival} nombre={rival.nombre} />
        </div>
        <p className="wr-texto">Tu clásico personal</p>
        <h2 className="wr-titulo mt-2" style={{ fontSize: letra(rival.nombre, 3.25) }}>{rival.nombre}</h2>
        <p className="wr-texto mt-5">{rival.veces} veces les tocó en equipos contrarios. Ese duelo ya es tradición.</p>
      </>
    ) });
  }

  if (w.cronica.momentos.length > 1) {
    l.push({ id: 'momentos', tono: 'azul', trazo: 'area', contenido: (
      <>
        <h2 className="wr-titulo">Fechas para guardar</h2>
        <ol className="mt-6 space-y-4">
          {w.cronica.momentos.map((m) => (
            <li key={m.fecha + m.titulo}>
              <p className="text-sm font-bold opacity-70 first-letter:uppercase">{m.fecha}</p>
              <p className="font-headline text-xl font-black leading-tight">{m.titulo}</p>
              <p className="text-base font-semibold leading-snug">{m.texto}</p>
            </li>
          ))}
        </ol>
      </>
    ) });
  }

  if (x.ficha.length > 1) {
    l.push({ id: 'ficha', tono: 'noche', trazo: 'centro', contenido: (
      <>
        <h2 className="wr-titulo">Tu ficha del año</h2>
        <dl className="mt-6 space-y-3">
          {x.ficha.map((f) => (
            <div key={f.etiqueta}>
              <dt className="text-sm font-bold" style={{ color: 'var(--wr-acento)' }}>{f.etiqueta}</dt>
              <dd className="text-base font-semibold leading-snug first-letter:uppercase">{f.valor}</dd>
            </div>
          ))}
        </dl>
      </>
    ) });
  }

  l.push({ id: 'sello', tono: 'noche', trazo: 'corner', voz: 'sello', contenido: (
    <>
      <p className="wr-texto">Si tu {r.anio} tuviera un nombre, sería</p>
      <h2 className="wr-titulo mt-3" style={{ fontSize: letra(w.sello.nombre, 3.5), color: 'var(--wr-acento)' }}>{w.sello.nombre}</h2>
      <p className="wr-texto mt-5">{w.sello.texto}</p>
    </>
  ) });

  if (r.jugados > 0 || x.torneo) {
    l.push({ id: 'gracias', tono: w.foto ? 'noche' : 'oro', trazo: 'centro', voz: 'gracias', fondo: w.foto, contenido: (
      <>
        <h2 className="wr-titulo" style={{ fontSize: letra(corto, 3.25) }}>Gracias, {corto}</h2>
        <p className="wr-texto mt-4">{(w.cronica.gracias || 'Gracias por estar cuando el equipo te necesitó.').replace(/^Gracias por/, 'Por')} {equipo} es mejor porque estás tú.</p>
      </>
    ) });
  }

  l.push({ id: 'proximo', tono: 'verde', trazo: 'area', voz: r.jugados > 0 ? 'proximo' : undefined, ovacion: true, contenido: (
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
  /** Apodo o nombre de pila: para hablarle de cerca. */
  corto: string;
  equipo: string;
  /** Hay algo encima (el video): la música y el avance esperan. */
  detenida: boolean;
  onCompartir: () => void;
  onCerrar: () => void;
  /** Para el capitán: elegir de quién ver el Wrapped. */
  selector?: ReactNode;
}

/** El Wrapped contado como una historia: avanza solo, se toca para adelantar o volver y se puede pausar. */
export function Historia({ wrapped, nombre, corto, equipo, detenida, onCompartir, onCerrar, selector }: Props) {
  const [i, setI] = useState(0);
  const [pausa, setPausa] = useState(false);
  const [presionado, setPresionado] = useState(false);
  const [empezo, setEmpezo] = useState(false);
  const [silencio, setSilencio] = useState(() => localStorage.getItem('wrapped-silencio') === '1');
  const sonido = useRef<Sonido | null>(null);
  const desde = useRef(0);
  const r = wrapped.resumen;

  const cifras = [
    { valor: r.jugados, texto: r.jugados === 1 ? 'partido' : 'partidos' },
    { valor: `${r.asistenciaPct}%`, texto: 'asistencia' },
    ...(r.goles ? [{ valor: r.goles, texto: r.goles === 1 ? 'gol' : 'goles' }] : []),
    ...(r.asistencias ? [{ valor: r.asistencias, texto: r.asistencias === 1 ? 'asistencia de gol' : 'asistencias de gol' }] : []),
    ...(r.ganados ? [{ valor: r.ganados, texto: r.ganados === 1 ? 'triunfo' : 'triunfos' }] : []),
    ...(wrapped.votos.total ? [{ valor: wrapped.votos.total, texto: wrapped.votos.total === 1 ? 'voto de MVP' : 'votos de MVP' }] : []),
    ...(r.mvps ? [{ valor: r.mvps, texto: r.mvps === 1 ? 'vez MVP' : 'veces MVP' }] : []),
  ];

  const laminas: Lamina[] = [...armarLaminas(wrapped, nombre, corto, equipo), { id: 'final', tono: 'noche', trazo: 'centro', contenido: (
    <>
      <div className="flex items-center gap-4 pr-10">
        <Foto url={wrapped.foto} nombre={nombre} className="wr-foto-chica" />
        <div className="min-w-0">
          <p className="text-sm font-semibold text-white/70">{equipo}, {r.anio}</p>
          <h2 className="wr-titulo" style={{ fontSize: '1.75rem' }}>{nombre}</h2>
          <p className="font-bold" style={{ color: 'var(--wr-acento)' }}>{wrapped.sello.nombre}</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 mt-7">
        {cifras.map((c) => (
          <div key={c.texto} className="flex flex-col-reverse">
            <dt className="text-sm font-semibold text-white/70">{c.texto}</dt>
            <dd className="font-headline text-4xl font-black tabular-nums">{c.valor}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-8 space-y-3">
        <button type="button" onClick={onCompartir} className="w-full h-12 rounded-full font-bold flex items-center justify-center gap-2 cursor-pointer" style={{ background: '#44f3a9', color: '#003822' }}>
          <Share2 size={18} /> Compartir mi video
        </button>
        <button type="button" onClick={() => { setI(0); setPausa(false); void sonido.current?.ponerMusica(); }} className="w-full h-12 rounded-full font-bold flex items-center justify-center gap-2 cursor-pointer" style={{ background: '#262a31' }}>
          <RotateCcw size={18} /> Ver de nuevo
        </button>
        {selector}
      </div>
    </>
  ) }];

  const ultima = laminas.length - 1;
  const actual = laminas[Math.min(i, ultima)];
  const voces = laminas.flatMap((l) => (l.voz ? [`voz-${l.voz}`] : [])).join(' ');

  useEffect(() => {
    const s = new Sonido();
    s.preparar(['musica', 'ovacion', ...voces.split(' ')]);
    sonido.current = s;
    return () => s.cerrar();
  }, [voces]);

  // Cambiar de pestaña o bloquear el celular pone pausa: si no, la música seguiría sola.
  useEffect(() => {
    const oculta = () => { if (document.hidden) setPausa(true); };
    document.addEventListener('visibilitychange', oculta);
    return () => document.removeEventListener('visibilitychange', oculta);
  }, []);

  useEffect(() => { sonido.current?.pausar(pausa || presionado || detenida); }, [pausa, presionado, detenida]);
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

  const dura = Math.max(actual.id === 'momentos' || actual.id === 'ficha' ? 12000 : 7000, (actual.voz ? duraciones[actual.voz] : 0) + (actual.ovacion ? 3000 : 2300));

  return (
    <div className="wr-fondo">
      <main className={`wr-marco wr-${actual.tono} ${pausa || presionado || detenida ? 'wr-pausa' : ''}`} style={{ '--wr-dura': `${dura}ms` } as CSSProperties} aria-label={`Wrapped ${r.anio} de ${nombre}`}>
        {actual.fondo ? <span className="wr-retrato"><img src={actual.fondo} alt="" /></span> : <Cancha trazo={actual.trazo} />}
        {i > 0 && i < ultima && <button type="button" aria-label="Anterior" className="wr-toque left-0 w-1/3" {...toque(-1)} />}
        {i < ultima && <button type="button" aria-label="Siguiente" className="wr-toque right-0 w-2/3" {...toque(1)} />}

        <div className="wr-avance" aria-hidden="true">
          {laminas.map((l, n) => (
            <span key={l.id} className="wr-tramo">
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
              <Play size={20} fill="currentColor" /> Vivir mi año
            </button>
          )}
        </section>
      </main>
    </div>
  );
}
