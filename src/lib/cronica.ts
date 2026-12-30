/**
 * La crónica del Wrapped: lo que solo le pasó a ese jugador.
 *
 * Mira al equipo completo para repartir los sellos sin repetirlos: cada categoría,
 * de la más rara a la más común, se la lleva quien más la merece de los que aún
 * no tienen. "Nadie más que tú" solo se dice si es cierto en todo el plantel.
 * Las fechas van en hora de Chile: el servidor corre en UTC y un partido del
 * martes en la noche le quedaría en miércoles.
 */
import { companerosDelAnio, partidosDelAnio, plural, resumenTemporada, type DatosTemporada, type JugadorT, type ResumenTemporada } from './temporada.ts';
import type { VotoT } from './wrapped.ts';

export type Linea = 'arco' | 'defensa' | 'banda' | 'medio' | 'ataque';
export interface Momento { iso: string; fecha: string; titulo: string; texto: string }
export interface Cronica {
  sello: { nombre: string; texto: string };
  titular: string;
  linea: Linea;
  momentos: Momento[];          // en orden, máximo 4
  estelar: { fecha: string; votos: number; mvp: boolean } | null; // el partido en que más lo votaron
  rival: { id: string; nombre: string; veces: number } | null;    // a quién más tuvo al frente
  gracias: string;
}

interface Perfil {
  j: JugadorT; corto: string; linea: Linea; r: ResumenTemporada;
  nuevo: boolean;               // entró con el año ya empezado
  jugadas: number[];            // posiciones, en la lista de fechas del año, de lo que jugó
  fechas: string[];             // fecha ISO de cada partido suyo del año, jugado o no
  racha: { largo: number; desde: string; hasta: string };
  regreso: { fecha: string; fuera: number } | null;
  votos: number; votosEn: number;
  estelar: Cronica['estelar'];
  rival: Cronica['rival'];
  companeros: number;
  inicio: number; cierre: number; // parte jugada del primer y del último cuarto del año
}

const ZONA = 'America/Santiago';
const dia = (iso: string) => new Intl.DateTimeFormat('es-CL', { timeZone: ZONA, day: 'numeric', month: 'long' }).format(new Date(iso)).replace('-', ' de ');

export const mayuscula = (n: string) => n.charAt(0).toUpperCase() + n.slice(1);

/** Apodo o primer nombre, siempre con mayúscula: "peña" → "Peña". */
export function nombreCorto(j: JugadorT): string {
  return mayuscula(j.nickname?.trim() || j.name.trim().split(' ')[0]);
}

export function lineaDe(posicion?: string | null): Linea {
  const p = (posicion ?? '').toLowerCase();
  if (/porter|arquer/.test(p)) return 'arco';
  if (/lateral|carril/.test(p)) return 'banda';
  if (/defens(a|or)|central(?!.*9)|líbero/.test(p) && !/delantero|medio/.test(p)) return 'defensa';
  if (/delant|extremo|punta/.test(p)) return 'ataque';
  return 'medio';
}

function perfilar(d: DatosTemporada, j: JugadorT, anio: number, votos: VotoT[]): Perfil {
  const r = resumenTemporada(d, j, anio);
  const lista = partidosDelAnio(d, j, anio);
  const fechaDe = new Map(d.partidos.map((p) => [p.id, p.date]));
  const fechas = lista.map((p) => fechaDe.get(p.id)!);
  const jugadas = lista.flatMap((p, i) => (p.jugo ? [i] : []));

  let racha = { largo: 0, desde: '', hasta: '' };
  let regreso: Perfil['regreso'] = null;
  let ini = 0;
  jugadas.forEach((n, k) => {
    const fuera = k ? n - jugadas[k - 1] - 1 : 0;
    if (fuera) ini = k;
    if (fuera >= 4 && fuera > (regreso?.fuera ?? 0)) regreso = { fecha: fechas[n], fuera };
    if (k - ini + 1 > racha.largo) racha = { largo: k - ini + 1, desde: fechas[jugadas[ini]], hasta: fechas[n] };
  });

  const suyos = new Set(lista.map((p) => p.id));
  const porPartido = new Map<string, number>();
  for (const v of votos) if (v.voted_player_id === j.id && suyos.has(v.match_id)) porPartido.set(v.match_id, (porPartido.get(v.match_id) ?? 0) + 1);
  const mvps = new Set(d.mvps.filter((m) => m.player_id === j.id).map((m) => m.match_id));
  let estelar = null as Cronica['estelar'];
  for (const p of lista) {
    const n = porPartido.get(p.id) ?? 0;
    if (n > (estelar?.votos ?? 0) || (n > 0 && n === estelar?.votos && mvps.has(p.id) && !estelar.mvp)) estelar = { fecha: fechaDe.get(p.id)!, votos: n, mvp: mvps.has(p.id) };
  }

  // Un partido puede tener varios armados guardados: vale el último, como en temporada.ts.
  const jugados = new Set(lista.filter((p) => p.jugo).map((p) => p.id));
  const alFrente = new Map<string, number>();
  for (const e of new Map(d.armados.map((a) => [a.match_id, a])).values()) {
    if (!jugados.has(e.match_id)) continue;
    const otros = e.a.includes(j.id) ? e.b : e.b.includes(j.id) ? e.a : [];
    for (const id of otros) alFrente.set(id, (alFrente.get(id) ?? 0) + 1);
  }
  const nombres = new Map(d.jugadores.map((x) => [x.id, nombreCorto(x)]));
  let rival: Cronica['rival'] = null;
  for (const [id, veces] of alFrente) {
    const nombre = nombres.get(id);
    if (nombre && veces >= 3 && id !== r.socio?.id && (!rival || veces > rival.veces || (veces === rival.veces && nombre < rival.nombre))) rival = { id, nombre, veces };
  }

  const cuarto = Math.max(1, Math.round(lista.length / 4));
  const parte = (l: typeof lista) => (l.length ? l.filter((p) => p.jugo).length / l.length : 0);
  const primero = d.partidos.find((p) => new Date(p.date).getFullYear() === anio)?.date ?? '';
  return {
    j, r, corto: nombreCorto(j), linea: lineaDe(j.position), fechas, jugadas, racha, regreso, estelar, rival,
    nuevo: !!j.created_at && !!primero && j.created_at.slice(0, 10) > primero.slice(0, 10),
    votos: [...porPartido.values()].reduce((a, b) => a + b, 0), votosEn: porPartido.size,
    companeros: companerosDelAnio(d, j, anio),
    inicio: parte(lista.slice(0, cuarto)), cierre: parte(lista.slice(-cuarto)),
  };
}

interface Categoria {
  valor: (p: Perfil) => number; // 0 = no califica
  nombre: string;
  titular: (p: Perfil) => string;
  texto: (p: Perfil, primero: boolean) => string;
}

const alguna = (l: Linea, m: Categoria): Categoria => ({ ...m, valor: (p) => (p.linea === l ? p.r.jugados : 0) });
const veces = (n: number) => plural(n, 'vez', 'veces');

// En orden: primero lo más raro de conseguir.
const CATEGORIAS: Categoria[] = [
  { nombre: 'Olfato de gol', valor: (p) => (p.r.goles >= 3 ? p.r.goles : 0), titular: (p) => `${p.corto} gritó ${p.r.goles} goles`,
    texto: (p, si) => `${si ? 'Nadie en el equipo la mandó a guardar más veces que tú.' : `Los ${p.r.goles} se gritaron como una final.`} Cuando la pelota cae en el área, ya sabemos a quién buscar.` },
  { nombre: 'Visión de juego', valor: (p) => (p.r.asistencias >= 3 ? p.r.asistencias : 0), titular: (p) => `${p.corto} vio el pase antes que todos`,
    texto: (p, si) => `${p.r.asistencias} goles ajenos empezaron en tus pies.${si ? ' Nadie en el equipo regaló más.' : ''} El que celebra se lleva el abrazo; el pase fue tuyo.` },
  { nombre: 'Elección del camarín', valor: (p) => (p.votos >= 4 ? p.votos : 0), titular: (p) => `El camarín eligió a ${p.corto}`,
    texto: (p, si) => `${p.votos} votos de tus compañeros.${si ? ' Nadie recibió más en todo el año.' : ''} Ese respeto no se pide: se gana en la cancha.` },
  { nombre: 'Magia al instante', valor: (p) => (p.r.mvps && p.r.jugados <= 5 ? p.r.mvps / p.r.jugados : 0), titular: (p) => `A ${p.corto} le bastó un partido para ser MVP`,
    texto: (p) => `Jugaste ${veces(p.r.jugados)} y saliste MVP. Hay quienes necesitan una temporada completa para eso.` },
  { nombre: 'Presencia infaltable', valor: (p) => (p.r.jugados >= 5 && p.r.asistenciaPct >= 75 ? p.r.jugados : 0), titular: (p) => `Si hay partido, está ${p.corto}`,
    texto: (p, si) => `${p.r.jugados} de ${p.r.partidosEquipo} partidos.${si ? ' Nadie se puso esta camiseta más veces que tú.' : ''} Con frío, con sueño o con pega al otro día: estabas.` },
  { nombre: 'Racha de acero', valor: (p) => (p.racha.largo >= 6 ? p.racha.largo : 0), titular: (p) => `${p.racha.largo} seguidos: nadie sacó a ${p.corto} de la cancha`,
    texto: (p, si) => `Del ${dia(p.racha.desde)} al ${dia(p.racha.hasta)} no te perdiste ni uno.${si ? ' Es la racha más larga del equipo.' : ''} Eso ya no es costumbre, es amor por esto.` },
  { nombre: 'Partido soñado', valor: (p) => (p.estelar && p.estelar.votos >= 3 ? p.estelar.votos : 0), titular: (p) => `El ${dia(p.estelar!.fecha)} fue de ${p.corto}`,
    texto: (p) => `${p.estelar!.votos} compañeros votaron por ti el mismo día${p.estelar!.mvp ? ' y te llevaste el MVP' : ''}. De esos partidos que se siguen contando en el tercer tiempo.` },
  { nombre: 'Revelación del año', valor: (p) => (p.nuevo && p.r.jugados >= 8 ? p.r.jugados : 0), titular: (p) => `${p.corto} llegó y se quedó con un lugar`,
    texto: (p) => `Tu primer partido fue el ${dia(p.fechas[p.jugadas[0]])}. Desde entonces jugaste ${p.r.jugados}. Ya nadie se imagina el equipo sin ti.` },
  { nombre: 'Sangre nueva', valor: (p) => (p.nuevo ? 1 / p.r.jugados : 0), titular: (p) => `Bienvenida para ${p.corto}: esto recién empieza`,
    texto: (p) => `El ${dia(p.fechas[p.jugadas[0]])} te pusiste la camiseta por primera vez. Todas las grandes historias tienen un primer partido, y ese fue el tuyo.` },
  { nombre: 'Siempre en la conversación', valor: (p) => (p.votosEn >= 3 ? p.votosEn : 0), titular: (p) => `En ${p.votosEn} partidos distintos, alguien votó por ${p.corto}`,
    texto: (p) => `Lo tuyo no fue un día de suerte: en ${p.votosEn} partidos distintos alguien terminó pensando que la figura fuiste tú.` },
  { nombre: 'Figura con todas sus letras', valor: (p) => p.r.mvps, titular: (p) => `${p.corto}, MVP`,
    texto: (p) => `${p.r.mvps === 1 ? 'Una vez' : `${p.r.mvps} veces`} el equipo te eligió como lo mejor de la cancha. Eso no te lo quita nadie.` },
  { nombre: 'Pulmón del equipo', valor: (p) => (p.r.jugados >= 10 && p.r.asistenciaPct >= 60 ? p.r.jugados : 0), titular: (p) => `${p.corto} corrió ${p.r.jugados} partidos por todos`,
    texto: (p) => `${p.r.jugados} de ${p.r.partidosEquipo} partidos. Los equipos no se caen gracias a gente que vuelve todas las semanas. Gente como tú.` },
  { nombre: 'Regreso de película', valor: (p) => (p.regreso && p.r.jugados >= 5 ? p.regreso.fuera : 0), titular: (p) => `El día que volvió ${p.corto}`,
    texto: (p) => `El ${dia(p.regreso!.fecha)} volviste a la cancha después de un tiempo fuera. Volver cuesta más que empezar, y tú volviste.` },
  { nombre: 'Cierre a toda máquina', valor: (p) => (p.r.jugados >= 5 && p.cierre >= 0.5 && p.cierre > p.inicio ? p.cierre : 0), titular: (p) => `${p.corto} terminó el año pisando fuerte`,
    texto: () => 'Mientras otros guardaban los botines, tú aceleraste: jugaste más al final del año que al principio. Así se llega con ritmo al próximo.' },
  { nombre: 'Chispa inicial', valor: (p) => (p.r.jugados >= 5 && p.inicio >= 0.7 ? p.inicio : 0), titular: (p) => `${p.corto} encendió el año desde el primer pitazo`,
    texto: () => 'Cuando recién se armaba la temporada, tú ya estabas. Alguien tiene que partir el fuego, y ese lugar fue tuyo.' },
  { nombre: 'Dupla de memoria', valor: (p) => (p.r.socio && p.r.socio.veces >= 4 ? p.r.socio.veces : 0), titular: (p) => `${p.corto} y ${mayuscula(p.r.socio!.nombre)}, de memoria`,
    texto: (p) => `${veces(p.r.socio!.veces)} en el mismo equipo con ${mayuscula(p.r.socio!.nombre)}. A estas alturas ya ni necesitan mirarse.` },
  { nombre: 'Buena junta', valor: (p) => (p.companeros >= 6 ? p.companeros : 0), titular: (p) => `Todos quieren jugar con ${p.corto}`,
    texto: (p) => `Compartiste equipo con ${p.companeros} personas distintas. Te pongan con quien te pongan, haces equipo.` },
  { nombre: 'Racha encendida', valor: (p) => (p.racha.largo >= 4 ? p.racha.largo : 0), titular: (p) => `${p.corto} agarró ritmo y no soltó`,
    texto: (p) => `${p.racha.largo} partidos seguidos, del ${dia(p.racha.desde)} al ${dia(p.racha.hasta)}. Cuando te enchufas, se nota.` },
  { nombre: 'Corazón de equipo', valor: (p) => (p.r.jugados >= 10 ? p.r.jugados : 0), titular: (p) => `${p.r.jugados} veces ${p.corto} dijo “confirmo”`,
    texto: (p) => `${p.r.jugados} veces dejaste todo de lado para jugar con los tuyos. Eso es querer la camiseta.` },
  alguna('arco', { valor: () => 0, nombre: 'Guardia del arco', titular: (p) => `Con ${p.corto} atrás, se juega con calma`, texto: () => 'El puesto más solitario de la cancha necesita a alguien con carácter. Cuando te pusiste los guantes, el equipo respiró.' }),
  alguna('defensa', { valor: () => 0, nombre: 'Muralla propia', titular: (p) => `Por el lado de ${p.corto} no pasan`, texto: () => 'Defender casi nunca sale en la foto, pero sin eso no hay partido. Cuando estuviste, atrás hubo respaldo.' }),
  alguna('banda', { valor: () => 0, nombre: 'Tren por la banda', titular: (p) => `La banda tiene nombre: ${p.corto}`, texto: () => 'Subir, volver y subir de nuevo. La banda se gana con piernas y con corazón, y tú pones las dos.' }),
  alguna('medio', { valor: () => 0, nombre: 'Brújula del mediocampo', titular: (p) => `Cuando ${p.corto} la pide, el equipo se ordena`, texto: () => 'Por el medio pasa todo: el quite, el pase y la pausa. Cuando estuviste ahí, hubo a quién dársela.' }),
  alguna('ataque', { valor: () => 0, nombre: 'Peligro constante', titular: (p) => `Con ${p.corto} arriba, algo va a pasar`, texto: () => 'Los rivales duermen mal cuando saben que juegas. Cada vez que llegaste, el equipo tuvo a quién buscar arriba.' }),
  { nombre: 'Carta bajo la manga', valor: (p) => p.r.jugados, titular: (p) => `${p.corto}, la carta que faltaba`, texto: () => 'Cada vez que llegaste, sumaste. El equipo te quiere ver más seguido.' },
];

const GRACIAS: Record<Linea, string[]> = {
  arco: ['Gracias por ponerte donde nadie quiere, y por levantarte después de cada pelotazo.', 'Gracias por cada mano salvadora, y por gritar desde atrás cuando el equipo se dormía.', 'Gracias por cuidar el arco como si fuera tu casa.'],
  defensa: ['Gracias por cada cierre a tiempo y cada pierna puesta cuando ya no quedaba aire.', 'Gracias por los quites que nadie aplaudió y que igual nos salvaron.', 'Gracias por poner el cuerpo para que otros pudieran atacar.', 'Gracias por no regalar un metro.'],
  banda: ['Gracias por cada subida, y sobre todo por cada vuelta corriendo.', 'Gracias por correr esa banda cuando a todos nos pesaban las piernas.', 'Gracias por aparecer siempre libre, justo cuando faltaba una salida.', 'Gracias por ir y volver las veces que hizo falta.'],
  medio: ['Gracias por pedirla siempre, también cuando el partido quemaba.', 'Gracias por correr para atrás y pensar para adelante.', 'Gracias por juntar al equipo, dentro y fuera de la cancha.', 'Gracias por ponerle pausa al apuro y pase al enredo.'],
  ataque: ['Gracias por ir a todas, hasta a las que parecían perdidas.', 'Gracias por pelear cada pelota arriba, de espaldas y con marca encima.', 'Gracias por encarar cuando otros la habrían pasado para atrás.', 'Gracias por mantener ocupada a la defensa rival, aunque te costara un par de patadas.', 'Gracias por esas corridas que levantan a todos.'],
};

const PARTIDA = [
  { titulo: 'Empieza tu año', texto: 'Tu primer partido de la temporada. Todo lo demás viene después de ese “confirmo”.' },
  { titulo: 'Primer pitazo', texto: 'Te amarraste los botines por primera vez en el año.' },
  { titulo: 'A la cancha', texto: 'Ahí partió tu temporada con el equipo.' },
];
const REGRESO = [
  { titulo: 'El regreso', texto: 'Se te echaba de menos. Volviste y el equipo quedó más completo.' },
  { titulo: 'De vuelta', texto: 'Desempolvaste los botines y retomaste donde habías quedado.' },
  { titulo: 'Otra vez en la cancha', texto: 'Después de un tiempo fuera, volviste a decir “confirmo”.' },
];
const FINAL = [
  { titulo: 'El último del año', texto: 'Cerraste la temporada donde más te gusta.' },
  { titulo: 'Pitazo final', texto: 'Tu último partido del año. Quedaron ganas de más.' },
  { titulo: 'Hasta la próxima', texto: 'Guardaste los botines, por ahora.' },
];

function momentosDe(p: Perfil, n: number): Momento[] {
  if (!p.jugadas.length) return [];
  const fecha = (i: number) => p.fechas[p.jugadas[i]];
  const m: (Momento & { peso: number })[] = [];
  const poner = (iso: string, peso: number, titulo: string, texto: string, cuando = dia(iso)) => {
    if (!m.some((x) => x.iso === iso)) m.push({ iso, peso, fecha: cuando, titulo, texto });
  };
  const e = p.estelar;
  if (e) poner(e.fecha, 9, e.mvp ? 'MVP del partido' : 'Alguien se fijó en ti', e.votos === 1 ? 'Un compañero terminó el partido pensando que la figura fuiste tú.' : `${e.votos} compañeros votaron por ti.`);
  if (p.racha.largo >= 4) poner(p.racha.desde, 7, `${p.racha.largo} partidos sin fallar`, `Una racha que duró hasta el ${dia(p.racha.hasta)}.`, `desde el ${dia(p.racha.desde)}`);
  if (p.regreso && p.regreso.fuera >= 6) poner(p.regreso.fecha, 6, REGRESO[n % 3].titulo, REGRESO[n % 3].texto);
  if (p.nuevo) poner(fecha(0), 8, 'Tu debut', 'La primera vez con esta camiseta.');
  else poner(fecha(0), 4, PARTIDA[n % 3].titulo, PARTIDA[n % 3].texto);
  poner(fecha(p.jugadas.length - 1), 5, FINAL[n % 3].titulo, FINAL[n % 3].texto);
  return m.sort((a, b) => b.peso - a.peso).slice(0, 4).sort((a, b) => a.iso.localeCompare(b.iso)).map(({ iso, fecha: f, titulo, texto }) => ({ iso, fecha: f, titulo, texto }));
}

function calcular(d: DatosTemporada, anio: number, votos: VotoT[]): Map<string, Cronica> {
  const perfiles = [...d.jugadores].sort((a, b) => a.id.localeCompare(b.id)).map((j) => perfilar(d, j, anio, votos));
  const activos = perfiles.filter((p) => p.r.jugados > 0);
  const sellos = new Map<string, { c: Categoria; primero: boolean }>();
  for (const c of CATEGORIAS) {
    const libres = activos.filter((p) => !sellos.has(p.j.id) && c.valor(p) > 0);
    if (!libres.length) continue;
    const mejor = libres.reduce((a, b) => (c.valor(b) > c.valor(a) ? b : a));
    const v = c.valor(mejor);
    sellos.set(mejor.j.id, { c, primero: activos.every((p) => p === mejor || c.valor(p) < v) });
  }

  const salida = new Map<string, Cronica>();
  const enLinea = new Map<Linea, number>();
  let n = 0;
  for (const p of perfiles) {
    const comun = { linea: p.linea, estelar: p.estelar, rival: p.rival };
    if (!p.r.jugados) {
      salida.set(p.j.id, { ...comun, momentos: [], gracias: '', titular: `${p.corto}, tu camiseta te está esperando`,
        sello: { nombre: 'Fichaje pendiente', texto: 'Tu camiseta sigue colgada en el camarín, lista para cuando vuelvas.' } });
      continue;
    }
    // Planteles muy grandes pueden agotar las categorías: la última se repite.
    const { c, primero } = sellos.get(p.j.id) ?? { c: CATEGORIAS[CATEGORIAS.length - 1], primero: false };
    const k = enLinea.get(p.linea) ?? 0;
    enLinea.set(p.linea, k + 1);
    salida.set(p.j.id, { ...comun, sello: { nombre: c.nombre, texto: c.texto(p, primero) }, titular: c.titular(p), momentos: momentosDe(p, n++), gracias: GRACIAS[p.linea][k % GRACIAS[p.linea].length] });
  }
  return salida;
}

// El envío arma el Wrapped de cada jugador con los mismos datos: el reparto se calcula una vez.
const guardado = new WeakMap<DatosTemporada, { anio: number; votos: VotoT[]; todas: Map<string, Cronica> }>();

export function cronicaDe(d: DatosTemporada, jugador: JugadorT, anio: number, votos: VotoT[]): Cronica {
  let g = guardado.get(d);
  if (!g || g.anio !== anio || g.votos !== votos) guardado.set(d, (g = { anio, votos, todas: calcular(d, anio, votos) }));
  return g.todas.get(jugador.id) ?? calcular({ ...d, jugadores: [...d.jugadores, jugador] }, anio, votos).get(jugador.id)!;
}
