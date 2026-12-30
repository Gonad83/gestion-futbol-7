/**
 * El Wrapped del año: toma los números de temporada.ts y decide qué contar de
 * cada jugador. Regla de tono: se destaca lo que hizo, nunca lo que le faltó;
 * lo que está en cero no aparece, y todo termina mirando al próximo año.
 */
import { companerosDelAnio, mejorPartido, partidosDelAnio, resumenTemporada, type DatosTemporada, type JugadorT, type MejorPartido, type ResumenTemporada } from './temporada.ts';

export interface VotoT { match_id: string; voted_player_id: string | null }

export interface Wrapped {
  resumen: ResumenTemporada;
  partidos: { id: string; mes: number; jugo: boolean }[];
  porMes: number[];                 // partidos jugados, de enero a diciembre
  puestoGoles: number | null;       // 1, 2 o 3 en el equipo; si no, null
  puestoAsistencias: number | null;
  puestoJugados: number | null;
  votos: { total: number; partidos: number }; // votos MVP recibidos, y en cuántos partidos
  mejor: MejorPartido | null;
  companeros: number;               // compañeros distintos con los que jugó
  foto: string | null;
  fotoSocio: string | null;
  sello: { nombre: string; texto: string };
  metas: string[];                  // para el año siguiente
  mensaje: string;
}

/** En diciembre se cuenta el año en curso; el resto del tiempo, el último que terminó. */
export function anioWrapped(hoy = new Date()): number {
  return hoy.getMonth() === 11 ? hoy.getFullYear() : hoy.getFullYear() - 1;
}

/** El aviso en el inicio se muestra en diciembre y enero. */
export function enTemporadaDeWrapped(hoy = new Date()): boolean {
  return hoy.getMonth() === 11 || hoy.getMonth() === 0;
}

function podio(valor: number, todos: number[]): number | null {
  if (valor <= 0) return null;
  const puesto = 1 + todos.filter((v) => v > valor).length;
  return puesto <= 3 ? puesto : null;
}

function elegirSello(r: ResumenTemporada, puestoGoles: number | null, puestoAsistencias: number | null, puestoMvp: number | null, votos: number): Wrapped['sello'] {
  const conResultado = r.ganados + r.empatados + r.perdidos;
  if (r.jugados === 0) return { nombre: 'Fichaje pendiente', texto: 'Tu camiseta sigue colgada en el camarín, lista para cuando vuelvas.' };
  if (puestoMvp === 1 && r.mvps >= 2) return { nombre: 'Alma de figura', texto: 'Cuando el partido pedía a alguien, apareciste tú. Y tus compañeros lo votaron.' };
  if (puestoGoles === 1 && r.goles >= 3) return { nombre: 'Olfato de gol', texto: 'Nadie en el equipo la mandó a guardar más veces que tú.' };
  if (puestoAsistencias === 1 && r.asistencias >= 3) return { nombre: 'Visión de juego', texto: 'Ves el pase antes que el resto. Muchos goles del año empezaron en tus pies.' };
  if (r.asistenciaPct >= 85 && r.jugados >= 5) return { nombre: 'Presencia infaltable', texto: 'Con frío, con lluvia o con sueño: si había partido, estabas.' };
  if (conResultado >= 5 && r.ganados / conResultado >= 0.6) return { nombre: 'Amuleto del equipo', texto: 'Tenerte en la cancha se nota: tu equipo gana mucho más de lo que pierde.' };
  if (votos >= 2) return { nombre: 'Elección del camarín', texto: 'Tus compañeros te dieron su voto más de una vez. Ese respeto se gana en la cancha.' };
  if (r.asistenciaPct >= 50) return { nombre: 'Motor constante', texto: 'Los equipos se sostienen con gente que vuelve semana a semana. Como tú.' };
  if (r.mejorRacha >= 5) return { nombre: 'Racha encendida', texto: `Jugaste ${r.mejorRacha} partidos seguidos. Cuando agarras ritmo, no te para nadie.` };
  if (r.jugados >= 10) return { nombre: 'Corazón de equipo', texto: `${r.jugados} veces dejaste todo de lado para jugar con los tuyos. Eso es querer la camiseta.` };
  return { nombre: 'Carta bajo la manga', texto: 'Cada vez que llegaste, sumaste. El equipo te quiere ver más seguido.' };
}

function elegirMetas(r: ResumenTemporada, d: DatosTemporada, jugador: JugadorT): string[] {
  if (r.jugados === 0) return ['Volver a la cancha', 'Jugar tres partidos seguidos', 'Celebrar un triunfo con el equipo'];
  const arquero = jugador.position === 'Portero';
  const metas = [r.jugados === 1 ? 'Ir por tu segundo partido, y por muchos más' : `Superar tus ${r.jugados} partidos`];
  if (r.goles > 0) metas.push(`Llegar a los ${r.goles + Math.max(1, Math.ceil(r.goles * 0.25))} goles`);
  else if (r.asistencias > 0) metas.push(`Llegar a las ${r.asistencias + Math.max(1, Math.ceil(r.asistencias * 0.25))} asistencias de gol`);
  // Solo si el equipo anota goles: si no, el cero no dice nada del jugador.
  else if (!arquero && d.stats.some((s) => s.goles > 0)) metas.push('Gritar tu primer gol del año');
  if (d.mvps.length > 0) metas.push(r.mvps > 0 ? 'Volver a ser MVP' : 'Ganarte tu primer MVP');
  metas.push(`Jugar ${r.mejorRacha + 1} partidos seguidos`);
  return metas.slice(0, 3);
}

function elegirMensaje(r: ResumenTemporada): string {
  if (r.jugados === 0) return 'Todo gran regreso parte con un “confirmo”. Te esperamos.';
  if (r.perdidos > r.ganados) return 'Los años difíciles forman a los equipos que después ganan. Lo que viene es nuestro.';
  if (r.asistenciaPct >= 75) return 'Ya demostraste el compromiso. Ahora vamos por más, y vamos juntos.';
  return 'Lo mejor de tu fútbol todavía no se juega. Nos vemos en la cancha.';
}

export function armarWrapped(d: DatosTemporada, jugador: JugadorT, anio: number, votos: VotoT[] = []): Wrapped {
  const resumen = resumenTemporada(d, jugador, anio);
  const partidos = partidosDelAnio(d, jugador, anio);
  const porMes = new Array(12).fill(0) as number[];
  for (const p of partidos) if (p.jugo) porMes[p.mes]++;
  const delAnio = new Set(partidos.map((p) => p.id));
  const recibidos = votos.filter((v) => v.voted_player_id === jugador.id && delAnio.has(v.match_id));
  const equipo = d.jugadores.map((j) => resumenTemporada(d, j, anio));
  const puestoGoles = podio(resumen.goles, equipo.map((e) => e.goles));
  const puestoAsistencias = podio(resumen.asistencias, equipo.map((e) => e.asistencias));
  return {
    resumen, partidos, porMes, puestoGoles, puestoAsistencias,
    puestoJugados: podio(resumen.jugados, equipo.map((e) => e.jugados)),
    votos: { total: recibidos.length, partidos: new Set(recibidos.map((v) => v.match_id)).size },
    mejor: mejorPartido(d, jugador, anio),
    companeros: companerosDelAnio(d, jugador, anio),
    foto: jugador.photo_url || null,
    fotoSocio: d.jugadores.find((j) => j.id === resumen.socio?.id)?.photo_url || null,
    sello: elegirSello(resumen, puestoGoles, puestoAsistencias, podio(resumen.mvps, equipo.map((e) => e.mvps)), recibidos.length),
    metas: elegirMetas(resumen, d, jugador),
    mensaje: elegirMensaje(resumen),
  };
}
