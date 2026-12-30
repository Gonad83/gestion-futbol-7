/**
 * El Wrapped del año: toma los números de temporada.ts y decide qué contar de
 * cada jugador. Regla de tono: se destaca lo que hizo, nunca lo que le faltó;
 * lo que está en cero no aparece, y todo termina mirando al próximo año.
 */
import { companerosDelAnio, mejorPartido, partidosDelAnio, resumenTemporada, type DatosTemporada, type JugadorT, type MejorPartido, type ResumenTemporada } from './temporada.ts';
import { armarExtras, type Extras, type ExtrasT } from './extras.ts';
import { cronicaDe, mayuscula, nombreCorto, type Cronica } from './cronica.ts';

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
  fotoRival: string | null;
  sello: Cronica['sello'];          // no se repite dentro del equipo
  cronica: Cronica;                 // lo que solo le pasó a este jugador
  extras: Extras;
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

function elegirMetas(r: ResumenTemporada, d: DatosTemporada, jugador: JugadorT, rival: Cronica['rival'], votos: number): string[] {
  if (r.jugados === 0) return ['Volver a la cancha', 'Jugar tres partidos seguidos', 'Celebrar un triunfo con el equipo'];
  const arquero = jugador.position === 'Portero';
  const metas = [r.jugados === 1 ? 'Ir por tu segundo partido, y por muchos más' : `Superar tus ${r.jugados} partidos`];
  if (r.goles > 0) metas.push(`Llegar a los ${r.goles + Math.max(1, Math.ceil(r.goles * 0.25))} goles`);
  else if (r.asistencias > 0) metas.push(`Llegar a las ${r.asistencias + Math.max(1, Math.ceil(r.asistencias * 0.25))} asistencias de gol`);
  // Solo si el equipo anota goles: si no, el cero no dice nada del jugador.
  else if (!arquero && d.stats.some((s) => s.goles > 0)) metas.push('Gritar tu primer gol del año');
  if (d.mvps.length > 0) metas.push(r.mvps > 0 ? 'Volver a ser MVP' : votos > 1 ? `Convertir tus ${votos} votos en un MVP` : 'Ganarte tu primer MVP');
  if (rival) metas.push(`Ganarle el próximo duelo a ${rival.nombre}`);
  else if (r.socio) metas.push(`Volver a hacer dupla con ${r.socio.nombre}`);
  metas.push(`Jugar ${r.mejorRacha + 1} partidos seguidos`);
  return metas.slice(0, 3);
}

const CIERRE: Record<Cronica['linea'], string> = {
  arco: 'Tu mejor atajada todavía no la haces. Los guantes te esperan.',
  defensa: 'El quite que va a definir un partido todavía es tuyo. Nos vemos atrás.',
  banda: 'Queda mucha banda por correr. Nos vemos en la cancha.',
  medio: 'Tu mejor pase todavía no lo das. Nos vemos en la cancha.',
  ataque: 'El gol que vas a contar toda la vida todavía no lo haces. Nos vemos arriba.',
};

function elegirMensaje(r: ResumenTemporada, linea: Cronica['linea']): string {
  if (r.jugados === 0) return 'Todo gran regreso parte con un “confirmo”. Te esperamos.';
  if (r.perdidos > r.ganados) return 'Los años difíciles forman a los equipos que después ganan. Lo que viene es nuestro.';
  if (r.asistenciaPct >= 75) return 'Ya demostraste el compromiso. Ahora vamos por más, y vamos juntos.';
  return CIERRE[linea];
}

const SIN_VOTOS: VotoT[] = [];

export function armarWrapped(d: DatosTemporada, jugador: JugadorT, anio: number, votos: VotoT[] = SIN_VOTOS, mas?: ExtrasT): Wrapped {
  const resumen = resumenTemporada(d, jugador, anio);
  if (resumen.socio) resumen.socio.nombre = mayuscula(resumen.socio.nombre);
  const partidos = partidosDelAnio(d, jugador, anio);
  const porMes = new Array(12).fill(0) as number[];
  for (const p of partidos) if (p.jugo) porMes[p.mes]++;
  const delAnio = new Set(partidos.map((p) => p.id));
  const recibidos = votos.filter((v) => v.voted_player_id === jugador.id && delAnio.has(v.match_id));
  const equipo = d.jugadores.map((j) => resumenTemporada(d, j, anio));
  const puestoGoles = podio(resumen.goles, equipo.map((e) => e.goles));
  const puestoAsistencias = podio(resumen.asistencias, equipo.map((e) => e.asistencias));
  const extras = armarExtras(d, jugador, anio, mas);
  let cronica = cronicaDe(d, jugador, anio, votos);
  // Sin partidos en la semana pero con torneo: su año sí tuvo cancha.
  if (!resumen.jugados && extras.torneo) {
    cronica = { ...cronica, titular: `${nombreCorto(jugador)} se guardó para el torneo`, sello: { nombre: 'Carta de torneo', texto: extras.torneo.texto } };
  }
  // Un momento feliz fechado durante la lesión se contradiría con ella.
  const lesion = extras.lesion;
  if (lesion) cronica = { ...cronica, momentos: cronica.momentos.filter((m) => m.iso.slice(0, 10) < lesion.desde || (!!lesion.hasta && m.iso.slice(0, 10) >= lesion.hasta)) };
  // Volver de una lesión larga es la noticia del año de esa persona.
  if (extras.lesion && extras.lesion.dias >= 60 && resumen.jugados) {
    const corto = nombreCorto(jugador);
    cronica = { ...cronica, titular: extras.lesion.dias >= 180 ? `Casi un año fuera, y ${corto} volvió` : `Nada frenó a ${corto}: se lesionó y volvió`, sello: { nombre: extras.lesion.dias >= 180 ? 'La vuelta más larga' : 'Vuelta a la cancha', texto: 'Volver después de una lesión cuesta más que empezar. Tú lo hiciste, y el equipo volvió a contar contigo.' } };
  }
  const metas = elegirMetas(resumen, d, jugador, cronica.rival, recibidos.length);
  const fotoDe = (id?: string) => d.jugadores.find((j) => j.id === id)?.photo_url || null;
  return {
    resumen, partidos, porMes, puestoGoles, puestoAsistencias,
    puestoJugados: podio(resumen.jugados, equipo.map((e) => e.jugados)),
    votos: { total: recibidos.length, partidos: new Set(recibidos.map((v) => v.match_id)).size },
    mejor: mejorPartido(d, jugador, anio),
    companeros: companerosDelAnio(d, jugador, anio),
    foto: jugador.photo_url || null,
    fotoSocio: fotoDe(resumen.socio?.id),
    fotoRival: fotoDe(cronica.rival?.id),
    sello: cronica.sello,
    cronica,
    extras,
    metas: extras.lesion?.activa ? ['Recuperarte con calma y volver con todo', ...metas].slice(0, 3) : metas,
    mensaje: elegirMensaje(resumen, cronica.linea),
  };
}
