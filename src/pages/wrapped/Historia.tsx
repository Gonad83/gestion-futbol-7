import type { ReactNode } from 'react';
import { RotateCcw, Share2 } from 'lucide-react';
import { plural } from '../../lib/temporada';
import { diaDe } from '../../lib/extras';
import type { Wrapped } from '../../lib/wrapped';
import { Cuenta, Foto, Reproductor, type Lamina } from './Reproductor';

const INICIALES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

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
    l.push({ id: 'momentos', minimo: 12000, tono: 'azul', trazo: 'area', contenido: (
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
    l.push({ id: 'ficha', minimo: 12000, tono: 'noche', trazo: 'centro', contenido: (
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
    l.push({ id: 'gracias', tono: w.foto ? 'noche' : 'oro', trazo: 'centro', voz: 'gracias', fondo: w.foto && <img src={w.foto} alt="" />, contenido: (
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

  return (
    <Reproductor laminas={armarLaminas(wrapped, nombre, corto, equipo)} etiqueta={`Wrapped ${r.anio} de ${nombre}`} partir="Vivir mi año" detenida={detenida} onCerrar={onCerrar} final={(verDeNuevo) => (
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
        <button type="button" onClick={verDeNuevo} className="w-full h-12 rounded-full font-bold flex items-center justify-center gap-2 cursor-pointer" style={{ background: '#262a31' }}>
          <RotateCcw size={18} /> Ver de nuevo
        </button>
        {selector}
      </div>
    </>
    )} />
  );
}
