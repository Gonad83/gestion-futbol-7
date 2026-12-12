import { useState } from 'react';
import { Trophy } from 'lucide-react';
import { cn } from '../../lib/utils';
import { fechaCorta, fechaLarga } from '../../lib/fechasTorneo';
import {
  ganadorDe, jugado, ladoDe, nombrePartido,
  type EquipoTorneo, type EstadoTorneo, type Lado, type PartidoTorneo,
} from '../../lib/torneo';

/** Tablas, partidos y llaves: lo mismo que ve el organizador y lo que ve el público. */

const COLORES = ['#44f3a9', '#9acbff', '#ffd08b', '#f9a8d4', '#c4b5fd', '#fca5a5', '#67e8f9', '#bef264'];

/** Escudo con las iniciales; el color sale del nombre, así cada equipo tiene siempre el suyo. */
export function EscudoEquipo({ nombre, size = 28 }: { nombre?: string; size?: number }) {
  const palabras = (nombre ?? '').replace(/[^\p{L}\p{N} ]/gu, '').split(' ').filter(Boolean);
  const iniciales = (palabras.length > 1 ? palabras[0][0] + palabras[1][0] : (palabras[0] ?? '?').slice(0, 2)).toUpperCase();
  const color = nombre ? COLORES[[...nombre].reduce((s, c) => s + c.codePointAt(0)!, 0) % COLORES.length] : 'rgba(255,255,255,0.35)';
  return (
    <span aria-hidden className="rounded-full flex items-center justify-center font-headline font-black shrink-0 bg-surface-highest"
      style={{ width: size, height: size, fontSize: size * 0.36, color, boxShadow: `inset 0 0 0 1.5px ${nombre ? `${color}55` : 'rgba(255,255,255,0.1)'}` }}>
      {iniciales}
    </span>
  );
}

type Datos = { equipos: EquipoTorneo[]; partidos: PartidoTorneo[]; estado: EstadoTorneo };

export function TablasGrupos({ estado, partidos }: Pick<Datos, 'estado' | 'partidos'>) {
  // Los puestos que pasan directo a la Copa Oro; con tres grupos eso depende de la tabla general.
  const directos = new Set(partidos.filter(p => p.fase === 'oro')
    .flatMap(p => [p.origen_local, p.origen_visita]).filter(o => o?.startsWith('pos:')).map(o => o!.slice(4)));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {estado.tablas.map(t => (
        <section key={t.grupo} className="rounded-2xl bg-surface overflow-hidden">
          <h3 className="px-4 pt-4 pb-2 font-headline font-bold text-white">Grupo {t.grupo}</h3>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-[11px] text-white/50">
                <th scope="col" className="text-left font-semibold pl-4 py-1.5">Equipo</th>
                {[['PJ', 'Partidos jugados'], ['G', 'Ganados'], ['E', 'Empatados'], ['P', 'Perdidos'], ['DG', 'Diferencia de goles'], ['Pts', 'Puntos']].map(([c, largo]) => (
                  <th key={c} scope="col" title={largo} className={cn('font-semibold w-8 text-center', c === 'Pts' && 'pr-3 w-11', 'GEP'.includes(c) && 'hidden sm:table-cell')}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {t.filas.map(f => (
                <tr key={f.id} className="odd:bg-white/[0.025]">
                  <th scope="row" className="py-2.5 pl-4 pr-2 text-left font-semibold text-white">
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className={cn('w-4 text-xs tabular-nums shrink-0', directos.has(`${t.grupo}:${f.puesto}`) ? 'text-neon-gold font-black' : 'text-white/50')}>{f.puesto}</span>
                      <EscudoEquipo nombre={f.nombre} size={26} />
                      <span className="break-words min-w-0">{f.nombre}</span>
                    </span>
                  </th>
                  <td className="text-center text-white/70">{f.pj}</td>
                  <td className="text-center text-white/70 hidden sm:table-cell">{f.g}</td>
                  <td className="text-center text-white/70 hidden sm:table-cell">{f.e}</td>
                  <td className="text-center text-white/70 hidden sm:table-cell">{f.p}</td>
                  <td className="text-center text-white/70">{f.dg > 0 ? `+${f.dg}` : f.dg}</td>
                  <td className="text-center font-headline font-black text-white pr-3">{f.pts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
      <p className="text-xs text-white/55 lg:col-span-2 px-1">
        {directos.size > 0 && 'En dorado, los puestos que pasan a la Copa Oro. '}
        Si empatan en puntos se define por diferencia de goles, goles a favor y partido entre ellos.
      </p>
    </div>
  );
}

function Marcador({ p, lado }: { p: PartidoTorneo; lado: Lado }) {
  if (!jugado(p)) return null;
  return (
    <span className="font-headline font-black text-lg text-white tabular-nums shrink-0">
      {lado === 'local' ? p.goles_local : p.goles_visita}
      {p.penales === lado && <span className="text-[11px] font-bold text-neon-gold ml-1" title="Ganó por penales">pen.</span>}
    </span>
  );
}

function FilaPartido({ p, datos, onAbrir, conFecha }: { p: PartidoTorneo; datos: Datos; onAbrir?: (codigo: string) => void; conFecha?: boolean }) {
  const cruce = datos.estado.cruces.get(p.codigo);
  const gano = ganadorDe(p, cruce);
  const contenido = (
    <>
      <span className="w-[4.5rem] shrink-0 text-left">
        {conFecha && p.fecha && <span className="block text-[11px] text-white/55 first-letter:uppercase">{fechaCorta(p.fecha)}</span>}
        <span className="block font-headline font-bold text-white tabular-nums">{p.hora}</span>
        <span className="block text-[11px] text-white/55">Cancha {p.cancha}</span>
      </span>
      <span className="flex-1 min-w-0 space-y-1.5 text-left">
        {(['local', 'visita'] as const).map(lado => {
          const e = ladoDe(p, lado, datos);
          return (
            <span key={lado} className="flex items-center gap-2.5">
              <EscudoEquipo nombre={e.nombre} size={24} />
              <span className={cn('flex-1 min-w-0 text-sm break-words', e.nombre ? 'font-semibold text-white' : 'text-white/55', gano && gano !== e.id && 'text-white/55 font-medium')}>{e.texto}</span>
              <Marcador p={p} lado={lado} />
            </span>
          );
        })}
        <span className="block text-[11px] text-white/55">{nombrePartido(p)}</span>
      </span>
    </>
  );
  const clase = 'w-full flex items-center gap-3 rounded-2xl bg-surface px-4 py-3';
  return onAbrir ? (
    <button type="button" onClick={() => onAbrir(p.codigo)} className={cn(clase, 'hover:bg-surface-high transition-colors')}>
      {contenido}
      <span className="sr-only">{jugado(p) ? 'Corregir resultado' : 'Anotar resultado'}</span>
    </button>
  ) : <div className={clase}>{contenido}</div>;
}

/** Los partidos por día, con un filtro para que cada equipo vea solo los suyos. */
export function ListaPartidos({ onAbrir, ...datos }: Datos & { onAbrir?: (codigo: string) => void }) {
  const [equipo, setEquipo] = useState('');
  const visibles = datos.partidos.filter(p => {
    const c = datos.estado.cruces.get(p.codigo);
    return !equipo || c?.local === equipo || c?.visita === equipo;
  });
  const dias = [...new Set(visibles.map(p => p.fecha))];
  return (
    <div className="space-y-5">
      <label className="block max-w-xs">
        <span className="sr-only">Ver los partidos de</span>
        <select className="input-field" value={equipo} onChange={e => setEquipo(e.target.value)}>
          <option value="">Todos los equipos</option>
          {datos.equipos.filter(e => e.grupo).sort((a, b) => a.nombre.localeCompare(b.nombre)).map(e => <option key={e.id} value={e.id}>{e.nombre}</option>)}
        </select>
      </label>
      {dias.map(dia => (
        <section key={dia}>
          <h3 className="font-headline font-bold text-white mb-2 first-letter:uppercase">{dia ? fechaLarga(dia) : 'Sin fecha'}</h3>
          <div className="grid gap-2 lg:grid-cols-2">
            {visibles.filter(p => p.fecha === dia).map(p => <FilaPartido key={p.codigo} p={p} datos={datos} onAbrir={onAbrir} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

const RONDAS: Record<number, string> = { 8: 'Cuartos de final', 4: 'Semifinales', 2: 'Final' };

export function Llaves({ onAbrir, ...datos }: Datos & { onAbrir?: (codigo: string) => void }) {
  const copas = ([['oro', 'Copa Oro', '#ffd08b'], ['plata', 'Copa Plata', '#9acbff']] as const)
    .map(([fase, titulo, color]) => ({ fase, titulo, color, partidos: datos.partidos.filter(p => p.fase === fase) }))
    .filter(c => c.partidos.length);
  const tercero = datos.partidos.find(p => p.fase === 'tercero');
  return (
    <div className="space-y-8">
      {!datos.estado.gruposCerrados && (
        <p className="text-sm text-white/60">Los nombres aparecen solos a medida que terminan los grupos.</p>
      )}
      {copas.map(c => (
        <section key={c.fase}>
          <h3 className="font-headline font-bold text-lg mb-3 flex items-center gap-2" style={{ color: c.color }}>
            <Trophy size={18} /> {c.titulo}
          </h3>
          <div className={cn('grid gap-4 items-center', c.partidos.length > 3 ? 'lg:grid-cols-3' : 'lg:grid-cols-2')}>
            {[8, 4, 2].filter(r => c.partidos.some(p => p.ronda === r)).map(r => (
              <div key={r} className="space-y-2">
                <p className="text-xs font-semibold text-white/60">{RONDAS[r]}</p>
                {c.partidos.filter(p => p.ronda === r).sort((a, b) => a.codigo.localeCompare(b.codigo))
                  .map(p => <FilaPartido key={p.codigo} p={p} datos={datos} onAbrir={onAbrir} conFecha />)}
                {r === 2 && c.fase === 'oro' && tercero && (
                  <div className="pt-3 space-y-2">
                    <p className="text-xs font-semibold text-white/60">Tercer lugar</p>
                    <FilaPartido p={tercero} datos={datos} onAbrir={onAbrir} conFecha />
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export function Campeon({ equipos, estado }: Pick<Datos, 'equipos' | 'estado'>) {
  const nombre = (id?: string) => equipos.find(e => e.id === id)?.nombre;
  if (!estado.campeon) return null;
  return (
    <section className="rounded-3xl p-6 text-center" style={{ background: 'radial-gradient(120% 120% at 50% 0%, rgba(255,208,139,0.22) 0%, #0a0e14 70%)' }}>
      <Trophy size={40} className="mx-auto text-neon-gold" />
      <p className="text-sm text-neon-gold font-semibold mt-2">Campeón</p>
      <p className="font-headline font-black text-3xl text-white break-words">{nombre(estado.campeon)}</p>
      <p className="text-sm text-white/70 mt-2">
        Segundo lugar: {nombre(estado.subcampeon)}
        {estado.campeonPlata && <> · Copa Plata: {nombre(estado.campeonPlata)}</>}
      </p>
    </section>
  );
}

export function Solapas<T extends string>({ opciones, valor, onCambiar }: { opciones: [T, string][]; valor: T; onCambiar: (v: T) => void }) {
  return (
    <div role="tablist" className="flex sm:gap-1 p-1 rounded-2xl bg-surface-lowest">
      {opciones.map(([id, texto]) => (
        <button key={id} type="button" role="tab" aria-selected={valor === id} onClick={() => onCambiar(id)}
          className={cn('flex-1 whitespace-nowrap px-2 sm:px-4 py-2.5 rounded-xl text-[13px] sm:text-sm font-semibold transition-colors', valor === id ? 'bg-surface-high text-white' : 'text-white/60 hover:text-white')}>
          {texto}
        </button>
      ))}
    </div>
  );
}
