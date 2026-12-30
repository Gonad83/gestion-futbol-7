/* eslint-disable react-refresh/only-export-components -- láminas: se arman con una función, no como componente */
import type { CSSProperties } from 'react';
import { diaDe } from '../../lib/extras';
import { plural } from '../../lib/temporada';
import type { Ficha, Persona, Puesto, WrappedEquipo } from '../../lib/wrappedEquipo';
import { Cuenta, Foto, type Lamina } from './Reproductor';
import './equipo.css';

const INICIALES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];
const POR_LAMINA = 4;
const turno = (n: number) => ({ '--n': n }) as CSSProperties;
const unir = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);

/** Lista con foto y número. Quienes empatan comparten el puesto. */
function Podio({ puestos, uno, varios }: { puestos: Puesto[]; uno: string; varios: string }) {
  return (
    <ol className="mt-6 space-y-3">
      {puestos.slice(0, 5).map((p) => (
        <li key={p.id} className="we-puesto flex items-center gap-4">
          <Foto url={p.foto} nombre={p.nombre} />
          <span className="min-w-0">
            <span className="block font-headline text-2xl font-black leading-tight truncate">{p.nombre}</span>
            <span className="block text-base font-semibold">{plural(p.valor, uno, varios)}</span>
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Lo que sumó una persona en el año, en renglones cortos. Lo que está en cero no se nombra. */
function datosDe(p: Ficha): string[] {
  const juntar = (...l: (string | false)[]) => l.filter(Boolean).join(' · ');
  return [
    juntar(p.jugados > 0 && plural(p.jugados, 'partido', 'partidos'), p.racha >= 3 && `${p.racha} seguidos`),
    juntar(p.goles > 0 && plural(p.goles, 'gol', 'goles'), p.mvps > 0 && `${p.mvps} MVP`, p.votos > 0 && plural(p.votos, 'voto', 'votos'), p.juntas > 0 && plural(p.juntas, 'junta', 'juntas')),
    p.socio ? `${p.socio.veces} veces junto a ${p.socio.nombre}` : '',
  ].filter(Boolean);
}

function Caras({ personas }: { personas: Persona[] }) {
  return <div className="we-caras">{personas.map((p, n) => <span key={p.id} style={turno(n)} className="contents"><Foto url={p.foto} nombre={p.nombre} /></span>)}</div>;
}

function Mosaico({ personas }: { personas: Persona[] }) {
  const columnas = personas.length <= 4 ? 2 : personas.length <= 12 ? 3 : 4;
  // Se repiten desde el principio para que la última fila no quede con huecos.
  const celdas = Array.from({ length: Math.ceil(personas.length / columnas) * columnas }, (_, n) => personas[n % personas.length]);
  return (
    <span className="we-mosaico" style={{ gridTemplateColumns: `repeat(${columnas}, 1fr)`, gridAutoRows: '1fr' }}>
      {celdas.map((p, n) => <span key={n}>{p.nombre.charAt(0)}{p.foto && <img src={p.foto} alt="" onError={(e) => e.currentTarget.remove()} />}</span>)}
    </span>
  );
}

export function armarLaminasEquipo(w: WrappedEquipo, equipo: string): Lamina[] {
  const l: Lamina[] = [];
  const tope = Math.max(1, ...w.porMes);

  l.push({ id: 'portada', tono: 'verde', trazo: 'centro', voz: 'equipo-portada', contenido: (
    <>
      <Caras personas={w.plantel.slice(0, 24)} />
      <p className="wr-texto mt-7">El {w.anio} de</p>
      <h1 className="wr-titulo mt-1" style={{ fontSize: '3rem' }}>{equipo}</h1>
      <p className="wr-texto mt-3">Un año, un equipo y {plural(w.plantel.length, 'persona', 'personas')} que lo hicieron posible.</p>
    </>
  ) });

  l.push({ id: 'partidos', tono: 'noche', trazo: 'corner', voz: 'equipo-partidos', contenido: (
    <>
      <Cuenta hasta={w.partidos} acento />
      <h2 className="wr-titulo">{w.partidos === 1 ? 'partido juntos' : 'partidos juntos'}</h2>
      <p className="wr-texto mt-6 opacity-80">
        Uno por uno, semana a semana.
      </p>
    </>
  ) });

  if (w.camisetas > w.partidos) {
    l.push({ id: 'camisetas', tono: 'verde', trazo: 'area', contenido: (
      <>
        <Cuenta hasta={w.camisetas} />
        <h2 className="wr-titulo">veces nos pusimos la camiseta</h2>
        {w.lleno && <p className="wr-texto mt-6">El {diaDe(w.lleno.fecha)} fuimos {w.lleno.cuantos} del plantel: el día en que más llegamos.</p>}
      </>
    ) });
  }

  l.push({ id: 'meses', tono: 'azul', trazo: 'area', voz: w.partidos >= 6 ? 'mes' : undefined, contenido: (
    <>
      <h2 className="wr-titulo">{w.mesTop ? `${w.mesTop} fue nuestro mes` : 'Así se movió nuestro año'}</h2>
      <div className="flex items-end gap-1.5 h-44 mt-8" role="img" aria-label={`Partidos por mes, de enero a diciembre: ${w.porMes.join(', ')}`}>
        {w.porMes.map((n, i) => (
          <div key={i} className="flex-1 h-full flex flex-col justify-end items-center gap-1.5 text-xs font-bold">
            {n > 0 && <span>{n}</span>}
            <span className="w-full rounded-t-md" style={{ height: `${Math.max(2, (n / tope) * 76)}%`, background: 'var(--wr-tinta)', opacity: n === tope ? 1 : 0.4 }} />
            <span>{INICIALES[i]}</span>
          </div>
        ))}
      </div>
      <p className="wr-texto mt-7">{plural(w.porMes.filter(Boolean).length, 'mes', 'meses')} con cancha. El equipo no se enfrió.</p>
    </>
  ) });

  if (w.goles > 0) {
    l.push({ id: 'goles', tono: 'verde', trazo: 'area', voz: 'goles', ovacion: true, contenido: (
      <>
        <Cuenta hasta={w.goles} />
        <h2 className="wr-titulo">{w.goles === 1 ? 'gol gritado' : 'goles gritados'}</h2>
        {w.goleadores.length > 0 && <Podio puestos={w.goleadores.slice(0, 3)} uno="gol" varios="goles" />}
      </>
    ) });
  }

  if (w.presentes.length > 0) {
    l.push({ id: 'presentes', tono: 'oro', trazo: 'corner', voz: 'equipo-presentes', contenido: (
      <>
        <h2 className="wr-titulo">Los infaltables</h2>
        <Podio puestos={w.presentes} uno="partido" varios="partidos" />
      </>
    ) });
  }

  if (w.racha) {
    l.push({ id: 'racha', tono: 'noche', trazo: 'centro', contenido: (
      <>
        <Cuenta hasta={w.racha.largo} acento />
        <h2 className="wr-titulo">partidos seguidos sin fallar</h2>
        <p className="wr-texto mt-5 opacity-80">
          {w.racha.personas.length > 4 ? `La mejor racha del año la comparten ${w.racha.personas.length} personas.`
            : w.racha.personas.length > 1 ? `La mejor racha del año la comparten ${unir(w.racha.personas.map((p) => p.nombre))}.`
              : `La mejor racha del año es de ${w.racha.personas[0].nombre}.`}
        </p>
        {w.racha.personas.length <= 4 && <div className="flex mt-6">{w.racha.personas.map((p, n) => <Foto key={p.id} url={p.foto} nombre={p.nombre} className={n ? '-ml-5' : ''} />)}</div>}
      </>
    ) });
  }

  if (w.figuras) {
    const { personas, veces } = w.figuras;
    l.push({ id: 'figuras', tono: 'verde', trazo: 'centro', voz: 'equipo-figura', ovacion: true, contenido: (
      <>
        {personas.length <= 3 && <div className="flex mb-6">{personas.map((p, n) => <Foto key={p.id} url={p.foto} nombre={p.nombre} className={n ? '-ml-5' : ''} />)}</div>}
        <p className="wr-texto">{personas.length > 1 ? 'Las figuras del año' : 'La figura del año'}</p>
        <h2 className="wr-titulo mt-1">{personas.length <= 3 ? unir(personas.map((p) => p.nombre)) : `${personas.length} figuras distintas`}</h2>
        <p className="wr-texto mt-5">{veces === 1 ? 'Una vez MVP' : `${veces} veces MVP`}{personas.length > 1 && ' cada uno'}. Nadie lo fue más en todo el año.</p>
      </>
    ) });
  }

  // Todos los que fueron figura alguna vez, no solo quien más.
  const premiados = w.plantel.filter((p) => p.mvps > 0).sort((a, b) => b.mvps - a.mvps);
  if (w.figuras && premiados.length > w.figuras.personas.length) {
    l.push({ id: 'premiados', tono: 'noche', trazo: 'area', minimo: 8000, contenido: (
      <>
        <h2 className="wr-titulo" style={{ fontSize: '2rem' }}>{premiados.length} personas fueron la figura de un partido</h2>
        <ul className="grid grid-cols-3 gap-x-2 gap-y-4 mt-6">
          {premiados.slice(0, 12).map((p, k) => (
            <li key={p.id} className="we-ficha flex flex-col items-center text-center min-w-0" style={turno(k)}>
              <Foto url={p.foto} nombre={p.nombre} />
              <span className="font-headline text-sm font-black leading-tight mt-1.5 max-w-full truncate">{p.nombre}</span>
              <span className="text-xs font-semibold leading-tight mt-0.5" style={{ color: 'var(--wr-acento)' }}>{plural(p.mvps, 'vez', 'veces')}</span>
            </li>
          ))}
        </ul>
      </>
    ) });
  }

  if (w.votados.length > 0) {
    l.push({ id: 'votados', tono: 'azul', trazo: 'corner', contenido: (
      <>
        <h2 className="wr-titulo">Lo que votó el camarín</h2>
        <p className="wr-texto mt-3">{plural(w.votos, 'voto', 'votos')} en el año. Los más elegidos:</p>
        <Podio puestos={w.votados} uno="voto" varios="votos" />
      </>
    ) });
  }

  if (w.dupla) {
    const { a, b, veces } = w.dupla;
    l.push({ id: 'dupla', tono: 'oro', trazo: 'centro', voz: 'socio', contenido: (
      <>
        <div className="flex mb-6"><Foto url={a.foto} nombre={a.nombre} /><Foto url={b.foto} nombre={b.nombre} className="-ml-6" /></div>
        <p className="wr-texto">La dupla del año</p>
        <h2 className="wr-titulo mt-1">{a.nombre} y {b.nombre}</h2>
        <p className="wr-texto mt-5">{veces} veces en el mismo equipo. Ya se conocen de memoria.</p>
        {w.otrasDuplas.length > 0 && (
          <ul className="mt-5 space-y-2">
            {w.otrasDuplas.map((o) => (
              <li key={o.a.id + o.b.id} className="wr-texto rounded-2xl px-4 py-2.5 flex justify-between gap-3" style={{ background: 'rgba(58,37,0,.12)' }}>
                <span className="min-w-0 truncate">{o.a.nombre} y {o.b.nombre}</span><span className="shrink-0">{o.veces}</span>
              </li>
            ))}
          </ul>
        )}
      </>
    ) });
  }

  if (w.torneo) {
    const { titulo, partidos, ganados, favor, convocados } = w.torneo;
    l.push({ id: 'torneo', tono: 'verde', trazo: 'corner', voz: 'equipo-torneo', ovacion: true, contenido: (
      <>
        <h2 className="wr-titulo">{titulo}</h2>
        <p className="wr-texto mt-4">
          {convocados > 0 && `${plural(convocados, 'persona dijo', 'personas dijeron')} “confirmo”. `}
          {ganados > 0 && `Ganamos ${plural(ganados, 'partido', 'partidos')}. `}
          {favor > 0 && `Gritamos ${plural(favor, 'gol', 'goles')}. `}Y dimos la cara contra todos:
        </p>
        <ul className="mt-5 space-y-2">
          {partidos.slice(0, 5).map((p) => (
            <li key={p.codigo} className="wr-texto rounded-2xl px-4 py-2.5 flex justify-between gap-3" style={{ background: 'rgba(0,56,34,.12)' }}>
              <span className="min-w-0 truncate">{p.rival}</span>{p.estado === 'G' && <span className="shrink-0">{p.favor} a {p.contra}</span>}
            </li>
          ))}
        </ul>
      </>
    ) });
  }

  if (w.juntas) {
    l.push({ id: 'juntas', tono: 'oro', trazo: 'area', voz: 'equipo-juntas', contenido: (
      <>
        <Cuenta hasta={w.juntas.cuantas} />
        <h2 className="wr-titulo">{w.juntas.cuantas === 1 ? 'tercer tiempo' : 'terceros tiempos'}</h2>
        <p className="wr-texto mt-5">{w.juntas.personas > 1 && `${w.juntas.personas} personas pasaron por la mesa. `}Lo que se conversa ahí también hace equipo.</p>
        <ul className="mt-5 space-y-2">
          {w.juntas.lista.slice(-4).map((j, n) => (
            <li key={n} className="rounded-2xl px-4 py-2.5" style={{ background: 'rgba(58,37,0,.12)' }}>
              <span className="block text-sm font-bold">{diaDe(j.fecha)}</span>
              <span className="block text-base font-semibold leading-snug">{j.nombre}</span>
            </li>
          ))}
        </ul>
      </>
    ) });
  }

  // El plantel completo: cada persona con sus números y el sello que se ganó en su propio Wrapped.
  // Un plantel muy grande se aprieta un poco antes que alargar la historia sin fin.
  const paginas = Math.min(7, Math.ceil(w.plantel.length / POR_LAMINA));
  for (let n = 0, desde = 0; n < paginas; n++) {
    // Se reparten parejo, para que la última no quede con una sola persona.
    const gente = w.plantel.slice(desde, desde += Math.ceil((w.plantel.length - desde) / (paginas - n)));
    l.push({ id: `plantel-${n}`, tono: n % 2 ? 'azul' : 'noche', trazo: n % 2 ? 'area' : 'centro', voz: n === 0 ? 'equipo-plantel' : undefined, minimo: 8000, contenido: (
      <>
        <h2 className="wr-titulo" style={{ fontSize: '2rem' }}>{n === 0 ? 'Este equipo es su gente' : 'Nuestra gente'}</h2>
        <ul className="mt-5 space-y-4">
          {gente.map((p, k) => (
            <li key={p.id} className="we-ficha we-datos flex items-center gap-4" style={turno(k * 3)}>
              <Foto url={p.foto} nombre={p.nombre} />
              <span className="min-w-0 flex-1">
                <span className="block font-headline text-2xl font-black leading-tight truncate">{p.nombre}</span>
                <span className="block text-base font-bold leading-snug" style={{ color: 'var(--wr-acento)' }}>{p.sello}</span>
                {datosDe(p).map((t) => <span key={t} className="block text-base font-semibold leading-snug">{t}</span>)}
              </span>
            </li>
          ))}
        </ul>
      </>
    ) });
  }

  l.push({ id: 'gracias', tono: 'noche', trazo: 'centro', voz: 'equipo-gracias', fondo: <Mosaico personas={w.plantel} />, contenido: (
    <>
      <h2 className="wr-titulo" style={{ fontSize: '3rem' }}>Gracias, equipo</h2>
      <p className="wr-texto mt-4">Por cada “confirmo”, cada pase y cada abrazo. {equipo} es esto: todos ustedes.</p>
    </>
  ) });

  l.push({ id: 'proximo', tono: 'verde', trazo: 'area', voz: 'proximo', ovacion: true, minimo: 9000, contenido: (
    <>
      <h2 className="wr-titulo" style={{ fontSize: '3rem' }}>El {w.anio + 1} lo jugamos juntos</h2>
      <p className="wr-texto mt-4">Tres desafíos para el equipo:</p>
      <ul className="mt-3 space-y-2">
        {w.metas.map((m) => <li key={m} className="wr-texto rounded-2xl px-4 py-3" style={{ background: 'rgba(0,56,34,.12)' }}>{m}</li>)}
      </ul>
    </>
  ) });
  return l;
}

/** Lo que se ve al terminar: el plantel y las cifras. */
export function resumenEquipo(w: WrappedEquipo, equipo: string) {
  const cifras = [
    { valor: w.partidos, texto: w.partidos === 1 ? 'partido' : 'partidos' },
    { valor: w.plantel.length, texto: w.plantel.length === 1 ? 'persona' : 'personas' },
    ...(w.goles ? [{ valor: w.goles, texto: w.goles === 1 ? 'gol' : 'goles' }] : []),
    { valor: w.camisetas, texto: 'veces con la camiseta puesta' },
    ...(w.votos ? [{ valor: w.votos, texto: w.votos === 1 ? 'voto de MVP' : 'votos de MVP' }] : []),
  ];
  return (
    <>
      <p className="text-sm font-semibold text-white/70 pr-28">Wrapped {w.anio}</p>
      <h2 className="wr-titulo mb-5" style={{ fontSize: '2rem' }}>{equipo}</h2>
      <Caras personas={w.plantel.slice(0, 24)} />
      <dl className="grid grid-cols-2 gap-x-4 gap-y-5 mt-6">
        {cifras.map((c) => (
          <div key={c.texto} className="flex flex-col-reverse justify-end">
            <dt className="text-sm font-semibold text-white/70">{c.texto}</dt>
            <dd className="font-headline text-4xl font-black tabular-nums">{c.valor}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

/** Todas las láminas, con la del final incluida: lo que lleva el video. */
export const laminasVideoEquipo = (w: WrappedEquipo, equipo: string): Lamina[] =>
  [...armarLaminasEquipo(w, equipo), { id: 'final', tono: 'noche', trazo: 'centro', contenido: resumenEquipo(w, equipo) }];
