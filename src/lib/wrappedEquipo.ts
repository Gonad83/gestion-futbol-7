/**
 * El Wrapped del equipo: el año contado entre todos. Mismo tono que wrapped.ts:
 * solo lo que suma y nada de lo que esté en cero. Las lesiones y las cuotas
 * quedan fuera a propósito, porque esto lo ve todo el plantel.
 */
import { cronicaDe, mayuscula, nombreCorto } from './cronica';
import type { ExtrasT } from './extras';
import { fichaDeEquipo, type PartidoDeEquipo } from './fichaEquipoInterGen';
import { NOSOTROS, PROGRAMAS, calcularTorneo } from './programaInterGen';
import { plural, resumenTemporada, type DatosTemporada, type JugadorT } from './temporada';
import type { VotoT } from './wrapped';

export interface Persona { id: string; nombre: string; foto: string | null }
export interface Puesto extends Persona { valor: number }
/** Lo que cada persona sumó en el año. */
export interface Ficha extends Persona {
  sello: string;
  jugados: number;
  goles: number;
  mvps: number;
  votos: number;
  racha: number;
  juntas: number;
  socio: { nombre: string; veces: number } | null; // con quién más compartió equipo
}

export interface Dupla { a: Persona; b: Persona; veces: number }

export interface WrappedEquipo {
  anio: number;
  partidos: number;
  camisetas: number;            // veces que alguien del plantel se presentó a jugar
  promedio: number;             // jugadores del plantel por partido
  porMes: number[];
  mesTop: string | null;        // null si hay empate
  lleno: { fecha: string; cuantos: number } | null; // el partido con más gente del plantel
  goles: number;                // de los dos lados, en los partidos con marcador
  goleadores: Puesto[];
  presentes: Puesto[];          // quienes más jugaron
  racha: { personas: Persona[]; largo: number } | null;
  dupla: Dupla | null;
  otrasDuplas: Dupla[];         // las dos que siguen
  votos: number;
  figuras: { personas: Persona[]; veces: number } | null; // más veces MVP
  votados: Puesto[];
  juntas: { cuantas: number; personas: number; lista: { fecha: string; nombre: string }[] } | null;
  torneo: { titulo: string; partidos: PartidoDeEquipo[]; ganados: number; favor: number; convocados: number } | null;
  plantel: Ficha[];
  metas: string[];
}

const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

export const persona = (j: JugadorT): Persona => ({ id: j.id, nombre: nombreCorto(j), foto: j.photo_url || null });

/** Los primeros `n`, sumando a quien empate con el último para no dejar a nadie fuera por orden alfabético. */
function primeros(lista: Puesto[], n: number): Puesto[] {
  const orden = lista.filter((p) => p.valor > 0).sort((a, b) => b.valor - a.valor || a.nombre.localeCompare(b.nombre, 'es'));
  return orden.filter((p) => p.valor >= (orden[Math.min(n, orden.length) - 1]?.valor ?? 0));
}

function lideres(lista: Puesto[]): { personas: Persona[]; valor: number } | null {
  const valor = Math.max(0, ...lista.map((p) => p.valor));
  return valor ? { valor, personas: lista.filter((p) => p.valor === valor).map(({ id, nombre, foto }) => ({ id, nombre, foto })) } : null;
}

/** Quienes más veces compartieron equipo, de más a menos. */
function duplasDe(d: DatosTemporada, jugaron: Map<string, Set<string>>, fichas: Map<string, Persona>): Dupla[] {
  const juntos = new Map<string, number>();
  // Un partido puede tener varios armados guardados: vale el último, como en temporada.ts.
  for (const [id, e] of new Map(d.armados.map((a) => [a.match_id, a]))) {
    const estuvieron = jugaron.get(id);
    if (!estuvieron) continue;
    for (const lado of [e.a, e.b]) {
      const l = [...new Set(lado)].filter((p) => estuvieron.has(p)).sort();
      l.forEach((a, i) => l.slice(i + 1).forEach((b) => juntos.set(`${a}|${b}`, (juntos.get(`${a}|${b}`) ?? 0) + 1)));
    }
  }
  return [...juntos].filter(([, veces]) => veces >= 3).sort((x, y) => y[1] - x[1] || x[0].localeCompare(y[0])).slice(0, 3).map(([par, veces]) => {
    const [a, b] = par.split('|');
    return { a: fichas.get(a)!, b: fichas.get(b)!, veces };
  });
}

function torneoDe(t: ExtrasT['torneo'], anio: number): WrappedEquipo['torneo'] {
  const programa = PROGRAMAS[anio];
  if (!t || !programa) return null;
  const resultados = new Map(t.resultados.map((r) => [r.match_code, r]));
  const partidos = fichaDeEquipo(programa, calcularTorneo(programa, resultados), resultados, NOSOTROS)?.partidos.filter((p) => p.estado) ?? [];
  if (!partidos.length) return null;
  return {
    titulo: `Inter Generaciones ${anio}`, partidos,
    ganados: partidos.filter((p) => p.estado === 'G').length,
    favor: partidos.reduce((s, p) => s + (p.favor ?? 0), 0),
    convocados: new Set(t.convocados.filter((c) => c.status === 'va').map((c) => c.player_id)).size,
  };
}

/** null si el equipo no jugó ningún partido ese año. */
export function armarWrappedEquipo(d: DatosTemporada, anio: number, votos: VotoT[] = [], x?: ExtrasT): WrappedEquipo | null {
  const fichas = new Map(d.jugadores.map((j) => [j.id, persona(j)]));
  const jugaron = new Map<string, Set<string>>(); // partido → quiénes del plantel estuvieron
  const sumar = (partido: string, jugador: string) => {
    if (!fichas.has(jugador)) return;
    if (!jugaron.has(partido)) jugaron.set(partido, new Set());
    jugaron.get(partido)!.add(jugador);
  };
  d.asistencia.forEach((a) => { if (a.status === 'Voy') sumar(a.match_id, a.player_id); });
  d.stats.forEach((s) => sumar(s.match_id, s.player_id));

  // Sin nadie anotado suele ser una copia duplicada o una fecha que no se jugó.
  const partidos = d.partidos.filter((p) => new Date(p.date).getFullYear() === anio && jugaron.has(p.id)).sort((a, b) => a.date.localeCompare(b.date));
  const torneo = torneoDe(x?.torneo ?? null, anio);
  if (!partidos.length) return null;

  const ids = new Set(partidos.map((p) => p.id));
  const cuantos = (id: string) => jugaron.get(id)!.size;
  const camisetas = partidos.reduce((s, p) => s + cuantos(p.id), 0);
  const porMes = new Array(12).fill(0) as number[];
  partidos.forEach((p) => porMes[new Date(p.date).getMonth()]++);
  const tope = Math.max(...porMes);
  const lleno = partidos.reduce((a, b) => (cuantos(b.id) > cuantos(a.id) ? b : a));

  const resumenes = d.jugadores.map((j) => ({ j, r: resumenTemporada(d, j, anio) }));
  const puestos = (valor: (id: string, r: (typeof resumenes)[number]['r']) => number): Puesto[] =>
    resumenes.map(({ j, r }) => ({ ...fichas.get(j.id)!, valor: valor(j.id, r) }));

  const delAnio = votos.filter((v) => v.voted_player_id && ids.has(v.match_id) && fichas.has(v.voted_player_id));
  const recibidos = new Map<string, number>();
  delAnio.forEach((v) => recibidos.set(v.voted_player_id!, (recibidos.get(v.voted_player_id!) ?? 0) + 1));
  const mvps = new Map<string, Set<string>>();
  d.mvps.forEach((m) => { if (ids.has(m.match_id)) mvps.set(m.player_id, (mvps.get(m.player_id) ?? new Set()).add(m.match_id)); });

  const [dupla = null, ...otrasDuplas] = duplasDe({ ...d, armados: d.armados.filter((a) => ids.has(a.match_id)) }, jugaron, fichas);
  const racha = lideres(puestos((_, r) => r.mejorRacha));
  const figuras = lideres(puestos((id) => mvps.get(id)?.size ?? 0));
  const juntas = x?.eventos.filter((e) => e.event_type === 'Recreacional') ?? [];
  const deJunta = new Set(juntas.map((e) => e.id));
  // Una vez por junta, aunque la confirmación esté repetida.
  const aJuntas = new Map<string, Set<string>>();
  x?.ida.forEach((a) => { if (deJunta.has(a.match_id) && fichas.has(a.player_id)) aJuntas.set(a.player_id, (aJuntas.get(a.player_id) ?? new Set()).add(a.match_id)); });
  const enTorneo = new Set(x?.torneo?.convocados.filter((c) => c.status === 'va').map((c) => c.player_id));
  const goles = partidos.reduce((s, p) => s + (p.goles_a ?? 0) + (p.goles_b ?? 0), 0);
  const promedio = Math.round(camisetas / partidos.length);

  const metas = [`Superar los ${plural(partidos.length, 'partido', 'partidos')} de este año`];
  if (racha && racha.valor > 1) metas.push(`Que alguien rompa la racha de ${racha.valor} partidos seguidos`);
  metas.push(torneo ? 'Volver al Inter Generaciones, y llegar más lejos' : juntas.length ? 'Más terceros tiempos juntos' : 'Un tercer tiempo con todo el plantel');
  if (metas.length < 3) metas.push('Llenar la cancha todas las semanas');

  return {
    anio, partidos: partidos.length, camisetas, promedio, porMes,
    mesTop: porMes.filter((n) => n === tope).length === 1 ? MESES[porMes.indexOf(tope)] : null,
    lleno: cuantos(lleno.id) > promedio ? { fecha: lleno.date, cuantos: cuantos(lleno.id) } : null,
    goles,
    goleadores: primeros(puestos((_, r) => r.goles), 3),
    presentes: primeros(puestos((_, r) => r.jugados), 3),
    racha: racha && racha.valor >= 3 ? { personas: racha.personas, largo: racha.valor } : null,
    dupla, otrasDuplas,
    votos: delAnio.length,
    figuras: figuras && { personas: figuras.personas, veces: figuras.valor },
    votados: primeros(puestos((id) => recibidos.get(id) ?? 0), 3),
    juntas: juntas.length ? { cuantas: juntas.length, personas: aJuntas.size,
      lista: [...juntas].sort((a, b) => a.date.localeCompare(b.date)).map((e) => ({ fecha: e.date, nombre: e.description?.trim().replace(/\s+/g, ' ') || 'Junta del equipo' })) } : null,
    torneo,
    plantel: resumenes.filter(({ j, r }) => r.jugados > 0 || (torneo && enTorneo.has(j.id)))
      .sort((a, b) => b.r.jugados - a.r.jugados || a.j.name.localeCompare(b.j.name, 'es'))
      .map(({ j, r }) => ({ ...fichas.get(j.id)!, sello: mayuscula(r.jugados ? cronicaDe(d, j, anio, votos).sello.nombre : 'Carta de torneo'),
        jugados: r.jugados, goles: r.goles, mvps: mvps.get(j.id)?.size ?? 0, votos: recibidos.get(j.id) ?? 0, racha: r.mejorRacha, juntas: aJuntas.get(j.id)?.size ?? 0,
        socio: r.socio && r.socio.veces >= 3 ? { nombre: fichas.get(r.socio.id)?.nombre ?? r.socio.nombre, veces: r.socio.veces } : null })),
    metas,
  };
}

/** Filas de la imagen para el grupo de WhatsApp. */
export function filasEquipo(w: WrappedEquipo): { etiqueta: string; valor: string }[] {
  const nombres = (l: Persona[]) => (l.length > 3 ? plural(l.length, 'jugador', 'jugadores') : l.map((p) => p.nombre).join(' · '));
  const primero = (l: Puesto[]) => nombres(l.filter((p) => p.valor === l[0].valor));
  return [
    { etiqueta: 'Partidos', valor: String(w.partidos) },
    { etiqueta: 'Se pusieron la camiseta', valor: String(w.plantel.length) },
    ...(w.goles ? [{ etiqueta: 'Goles', valor: String(w.goles) }] : []),
    ...(w.presentes.length ? [{ etiqueta: 'Más partidos', valor: primero(w.presentes) }] : []),
    ...(w.goleadores.length ? [{ etiqueta: 'Más goles', valor: primero(w.goleadores) }] : []),
    ...(w.figuras ? [{ etiqueta: 'Más veces MVP', valor: nombres(w.figuras.personas) }] : []),
    ...(w.votados.length ? [{ etiqueta: 'Más votos', valor: primero(w.votados) }] : []),
    ...(w.dupla ? [{ etiqueta: 'Dupla del año', valor: `${w.dupla.a.nombre} y ${w.dupla.b.nombre}` }] : []),
    ...(w.mesTop ? [{ etiqueta: 'Mes más futbolero', valor: w.mesTop }] : []),
  ].slice(0, 8);
}
