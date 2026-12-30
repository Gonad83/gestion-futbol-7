/** Las escenas del video del equipo. Mismas reglas que escenasVideo.ts: 30 segundos y nada en cero. */
import type { Persona, WrappedEquipo } from '../../lib/wrappedEquipo';
import { CIERRE, DURACION, PORTADA, type Escena } from './escenasVideo';

/** Más caras que estas no se alcanzan a reconocer. */
const CARAS = 24;
const cara = (p: Persona) => ({ url: p.foto, nombre: p.nombre });
const unir = (l: string[]) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);

export function escenasEquipo(w: WrappedEquipo, equipo: string): Escena[] {
  const todos = w.plantel.slice(0, CARAS).map(cara);
  const medio: Omit<Escena, 'segundos'>[] = [
    { id: 'partidos', tono: 'noche', trazo: 'corner', numero: w.partidos, titulo: w.partidos === 1 ? 'partido juntos' : 'partidos juntos', puntos: w.partidos },
  ];
  // Con un empate de más de tres no hay podio que quepa: esa escena se salta.
  if (w.presentes.length > 0 && w.presentes.length <= 3) medio.push({ id: 'presentes', tono: 'oro', trazo: 'area', fotos: w.presentes.map(cara), antes: 'Quienes más jugaron', titulo: unir(w.presentes.map((p) => p.nombre)) });
  if (w.goles > 0) medio.push({ id: 'goles', tono: 'verde', trazo: 'area', numero: w.goles, titulo: w.goles === 1 ? 'gol gritado' : 'goles gritados' });
  if (w.figuras && w.figuras.personas.length <= 3) {
    const { personas, veces } = w.figuras;
    medio.push({ id: 'figuras', tono: 'verde', trazo: 'centro', fotos: personas.map(cara), antes: personas.length > 1 ? 'Las figuras del año' : 'La figura del año', titulo: unir(personas.map((p) => p.nombre)), texto: `${veces === 1 ? 'Una vez MVP' : `${veces} veces MVP`}${personas.length > 1 ? ' cada uno' : ''}` });
  }
  if (w.dupla) medio.push({ id: 'dupla', tono: 'azul', trazo: 'centro', fotos: [cara(w.dupla.a), cara(w.dupla.b)], antes: 'La dupla del año', titulo: `${w.dupla.a.nombre} y ${w.dupla.b.nombre}`, texto: `${w.dupla.veces} veces en el mismo equipo` });
  if (w.torneo && w.torneo.convocados > 1) medio.push({ id: 'torneo', tono: 'oro', trazo: 'corner', numero: w.torneo.convocados, titulo: 'fuimos al Inter Generaciones' });

  // El plantel va siempre, justo antes del cierre.
  const orden = [...medio.slice(0, 5), { id: 'plantel', tono: 'noche', trazo: 'centro', titulo: 'Este equipo es su gente', caras: { lista: todos, conNombre: true } } satisfies Omit<Escena, 'segundos'>];
  // El plantel se queda el doble: hay que alcanzar a encontrarse.
  const parte = (DURACION - PORTADA - CIERRE) / (orden.length + 1);

  const cifras = [
    { valor: String(w.partidos), texto: w.partidos === 1 ? 'partido' : 'partidos' },
    { valor: String(w.plantel.length), texto: w.plantel.length === 1 ? 'persona' : 'personas' },
    ...(w.goles ? [{ valor: String(w.goles), texto: w.goles === 1 ? 'gol' : 'goles' }] : []),
    ...(w.votos ? [{ valor: String(w.votos), texto: w.votos === 1 ? 'voto de MVP' : 'votos de MVP' }] : []),
    ...(w.racha ? [{ valor: String(w.racha.largo), texto: 'seguidos' }] : []),
  ].slice(0, 4);

  return [
    { id: 'portada', tono: 'verde', trazo: 'centro', segundos: PORTADA, caras: { lista: todos, conNombre: false }, antes: `El ${w.anio} de`, titulo: equipo },
    ...orden.map((e) => ({ ...e, segundos: e.id === 'plantel' ? parte * 2 : parte })),
    { id: 'cierre', tono: 'verde', trazo: 'area', segundos: CIERRE, antes: `Gracias, ${equipo}`, titulo: `El ${w.anio + 1} lo jugamos juntos`, cifras },
  ];
}
