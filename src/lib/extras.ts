/**
 * Lo que la app sabe de un jugador más allá de los partidos: Jugador de la Semana,
 * lesiones, Inter Generaciones, juntas, cuotas, atributos y rol. Mismo tono que
 * wrapped.ts: solo lo que suma. Una cuota impaga o un atributo bajo no se mencionan.
 */
import { NOSOTROS, PROGRAMAS, partidosDe, type Resultado } from './programaInterGen.ts';
import { plural, type DatosTemporada, type JugadorT } from './temporada.ts';

export interface LesionT { player_id: string; desde: string; hasta: string | null }
export interface ExtrasT {
  lesiones: LesionT[];
  eventos: { id: string; date: string; event_type: string; description: string | null }[]; // no deportivos
  ida: { match_id: string; player_id: string }[];
  pagos: { player_id: string; status: string }[];
  emitidos: { voter_player_id: string }[]; // quién votó, sin decir por quién
  torneo: { convocados: { player_id: string; match_code: string; status: string }[]; goles: { player_id: string; match_code: string; goals: number }[]; resultados: Resultado[] } | null;
}

export interface Extras {
  semanas: { semana: string; partido: string; votos: number }[];
  semanasLider: boolean;        // nadie del equipo lo fue más veces
  lesion: { titulo: string; texto: string; activa: boolean; dias: number; desde: string; hasta: string | null } | null; // dias: cuánto duró, si ya terminó
  torneo: { titulo: string; partidos: number; goles: number; texto: string } | null;
  ficha: { etiqueta: string; valor: string }[];
}

const ZONA = 'America/Santiago';
/** Acepta fecha con hora o solo fecha (esa va al mediodía para que no cambie de día). */
export const diaDe = (iso: string) => new Intl.DateTimeFormat('es-CL', { timeZone: ZONA, day: 'numeric', month: 'long' }).format(new Date(iso.length === 10 ? `${iso}T15:00:00Z` : iso)).replace('-', ' de ');
const enChile = (iso: string) => new Intl.DateTimeFormat('en-CA', { timeZone: ZONA }).format(new Date(iso));
const unir = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);

const mesDe = (iso: string) => new Intl.DateTimeFormat('es-CL', { timeZone: 'UTC', month: 'long' }).format(new Date(iso));

/** Se cuenta por mes y no por día: las fechas suelen anotarse de memoria. */
function lesionDe(l: LesionT | undefined, anio: number, torneo: boolean): Extras['lesion'] {
  if (!l) return null;
  const { desde, hasta } = l;
  const deAntes = desde <= `${anio}-01-01`;
  if (!hasta) return { activa: true, dias: 0, desde, hasta, titulo: 'Primero, recupérate', texto: `${deAntes ? 'Una lesión te tuvo fuera de la cancha todo el año.' : `En ${mesDe(desde)} una lesión te sacó de la cancha.`} Sin apuro: tu lugar en el equipo te espera.` };
  const mismoMes = !deAntes && desde.slice(0, 7) === hasta.slice(0, 7);
  return {
    activa: false, desde, hasta, dias: Math.round((Date.parse(hasta) - Date.parse(desde)) / 864e5), titulo: 'Te lesionaste, y volviste',
    texto: `${deAntes ? 'Partiste el año con una lesión que te dejó fuera.' : `En ${mesDe(desde)} una lesión te dejó fuera.`} ${mismoMes ? 'Ese mismo mes' : `En ${mesDe(hasta)}`} volviste${torneo ? ', y alcanzaste a estar en el Inter Generaciones' : ' a la cancha'}. Eso no lo mide ninguna estadística.`,
  };
}

// Cierres del torneo: se reparten entre los convocados para que no lean todos lo mismo.
const CONTRA_JOVENES = [
  'Todos de generaciones más jóvenes, y ahí estuviste igual, dando la cara por la camiseta.',
  'Ellos ponían los años de menos. Tú pusiste el oficio.',
  'Rivales con menos años y más piernas, y no te escondiste.',
  'La diferencia de edad se notó en el carnet, no en las ganas.',
  'Había que tener personalidad para pararse frente a equipos tanto más jóvenes. La tuviste.',
];
const CONTRA_MAYORES = [
  'Todos con más años y más cancha que tú, y no te achicaste.',
  'Pararse en un torneo así frente a gente mayor no es poca cosa. Eso ya es tuyo.',
];
const PAREJO = ['Defendiste la camiseta en la cita más grande del año.', 'Era el torneo del año, y estuviste.'];

function torneoDe(t: ExtrasT['torneo'], j: JugadorT, anio: number): Extras['torneo'] {
  const programa = PROGRAMAS[anio];
  if (!t || !programa) return null;
  const goles = t.goles.filter((g) => g.player_id === j.id).reduce((s, g) => s + g.goals, 0);
  const mios = new Set([...t.convocados.filter((c) => c.player_id === j.id && c.status === 'va'), ...t.goles.filter((g) => g.player_id === j.id && g.goals > 0)].map((c) => c.match_code));
  const partidos = partidosDe(programa).filter((p) => mios.has(p.codigo) && (p.local === NOSOTROS || p.visita === NOSOTROS));
  if (!partidos.length) return null;
  const generacion = new Map(programa.grupos.flatMap((g) => g.equipos.map((e) => [e.nombre, e.generacion] as const)));
  const nuestra = generacion.get(NOSOTROS) ?? 0;
  const rivales = partidos.map((p) => (p.local === NOSOTROS ? p.visita! : p.local!));
  const ganados = partidos.filter((p) => {
    const r = t.resultados.find((x) => x.match_code === p.codigo);
    return r && (p.local === NOSOTROS ? r.home_goals > r.away_goals : r.away_goals > r.home_goals);
  }).length;
  // Quien nació en X sale del colegio cerca de X + 18: así se compara con cada rival y no
  // con la generación del equipo, que también lleva jugadores mucho menores.
  const mia = j.birth_date ? Number(j.birth_date.slice(0, 4)) + 18 : nuestra;
  const gen = rivales.map((r) => generacion.get(r) ?? mia);
  const cierres = gen.every((g) => g > mia + 1) ? CONTRA_JOVENES : gen.every((g) => g < mia - 1) ? CONTRA_MAYORES : PAREJO;
  const orden = [...new Set(t.convocados.map((c) => c.player_id))].sort().indexOf(j.id);
  const cierre = cierres[Math.max(orden, 0) % cierres.length];
  return {
    titulo: `Inter Generaciones ${anio}`, partidos: partidos.length, goles,
    texto: `Confirmaste ${plural(partidos.length, 'partido', 'partidos')} del torneo, contra ${unir(rivales)}.${goles ? ` Y metiste ${plural(goles, 'gol', 'goles')}.` : ''}${ganados ? ` Ganamos ${ganados}.` : ''} ${cierre}`,
  };
}

const ATRIBUTOS = { forma: 'forma física', tecnica: 'técnica', vision: 'visión de juego', defensa: 'defensa', ataque: 'ataque' } as const;

export function armarExtras(d: DatosTemporada, j: JugadorT, anio: number, x?: ExtrasT): Extras {
  const partidos = d.partidos.filter((p) => new Date(p.date).getFullYear() === anio);
  const fecha = new Map(partidos.map((p) => [p.id, p.date]));
  const estuvo = new Set(d.asistencia.filter((a) => a.player_id === j.id && a.status === 'Voy').map((a) => a.match_id));
  d.stats.forEach((s) => { if (s.player_id === j.id) estuvo.add(s.match_id); });
  const jugados = partidos.filter((p) => estuvo.has(p.id));

  const mvps = d.mvps.filter((m) => fecha.has(m.match_id));
  const veces = new Map<string, number>();
  mvps.forEach((m) => veces.set(m.player_id, (veces.get(m.player_id) ?? 0) + 1));
  const semanas = mvps.filter((m) => m.player_id === j.id)
    .map((m) => ({ semana: m.week_date ?? fecha.get(m.match_id)!, partido: fecha.get(m.match_id)!, votos: m.vote_count ?? 0 }))
    .sort((a, b) => a.partido.localeCompare(b.partido));

  const ficha: Extras['ficha'] = [];
  const poner = (etiqueta: string, valor: string | false | null | undefined | 0) => { if (valor) ficha.push({ etiqueta, valor }); };
  poner('En el equipo', j.match_role === 'captain' ? 'Capitanía' : j.match_role === 'subcaptain' ? 'Subcapitanía' : '');
  if (j.position) poner('En la cancha', j.secondary_position && j.secondary_position !== j.position ? `${j.position}, y también ${j.secondary_position}` : j.position);
  const notas = Object.entries(ATRIBUTOS).map(([k, nombre]) => ({ nombre, nota: Number(j[k as keyof typeof ATRIBUTOS]) || 0 }));
  const tope = Math.max(...notas.map((n) => n.nota));
  if (tope >= 5) {
    const mejores = notas.filter((n) => n.nota === tope).map((n) => n.nombre);
    poner('Tu punto más alto', mejores.length === notas.length ? `Parejo en todo: ${tope} de 7` : `${unir(mejores)}: ${tope} de 7`);
  }
  const formatos = new Map<string, number>();
  jugados.forEach((p) => { if (p.match_type) formatos.set(p.match_type, (formatos.get(p.match_type) ?? 0) + 1); });
  if (formatos.size > 1) poner('Formatos', unir([...formatos].map(([f, n]) => `${n} de ${f.replace('vs', ' contra ')}`)));
  if (x) {
    const juntas = x.eventos.filter((e) => e.event_type === 'Recreacional' && x.ida.some((a) => a.match_id === e.id && a.player_id === j.id));
    poner('Tercer tiempo', juntas.length && `${plural(juntas.length, 'junta', 'juntas')} con el equipo fuera de la cancha`);
    const emitidos = x.emitidos.filter((e) => e.voter_player_id === j.id).length;
    poner('Votaste por otros', emitidos && `En ${plural(emitidos, 'partido', 'partidos')} elegiste a la figura`);
    const cuotas = x.pagos.filter((p) => p.player_id === j.id && p.status === 'Pagado').length;
    poner('Tu aporte', cuotas > 2 && `${cuotas} cuotas: gracias a eso hubo cancha`);
  }
  // Un partido el día de su cumpleaños o hasta tres días después.
  if (j.birth_date) {
    const cumple = Date.parse(`${anio}${j.birth_date.slice(4)}T00:00:00Z`);
    const festejo = jugados.find((p) => { const dias = (Date.parse(`${enChile(p.date)}T00:00:00Z`) - cumple) / 864e5; return dias >= 0 && dias <= 3; });
    poner('Cumpleaños', festejo && `Lo celebraste en la cancha, el ${diaDe(festejo.date)}`);
  }

  const lesion = x?.lesiones.filter((l) => l.player_id === j.id && l.desde <= `${anio}-12-31` && (!l.hasta || l.hasta >= `${anio}-01-01`))
    // Si hubo varias: la que sigue abierta, o la más larga.
    .sort((a, b) => Number(!b.hasta) - Number(!a.hasta) || (Date.parse(b.hasta ?? b.desde) - Date.parse(b.desde)) - (Date.parse(a.hasta ?? a.desde) - Date.parse(a.desde)))[0];
  const torneo = x ? torneoDe(x.torneo, j, anio) : null;
  // El torneo es a comienzos de diciembre: solo cuenta como parte del regreso si ya estaba de vuelta.
  const llego = !!torneo && !!lesion?.hasta && lesion.hasta <= (PROGRAMAS[anio]?.dias[0].fecha ?? '');
  return {
    semanas, semanasLider: semanas.length > 0 && [...veces.values()].every((n) => n <= semanas.length),
    lesion: lesionDe(lesion, anio, llego),
    torneo, ficha,
  };
}
