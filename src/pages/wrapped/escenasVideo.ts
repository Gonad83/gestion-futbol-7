/**
 * Qué escenas lleva el video para compartir. Es más corto que la historia: 30 segundos,
 * que es lo que muestra completo un estado de WhatsApp o una historia de Instagram.
 * La portada y el cierre duran siempre lo mismo porque el audio ya viene mezclado.
 */
import { plural } from '../../lib/temporada';
import { diaDe } from '../../lib/extras';
import type { Wrapped } from '../../lib/wrapped';

export type Tono = 'noche' | 'verde' | 'azul' | 'oro';
export type Trazo = 'centro' | 'area' | 'corner';
export interface Escena {
  id: string;
  tono: Tono;
  trazo: Trazo;
  segundos: number;
  fotos?: { url: string | null; nombre: string }[];
  fotoGrande?: boolean;
  caras?: { lista: { url: string | null; nombre: string }[]; conNombre: boolean }; // todo el plantel, en cuadrícula
  numero?: number;
  antes?: string;       // línea chica sobre el título
  titulo: string;
  texto?: string;
  puntos?: number;      // un punto por partido jugado (los que no jugó no se muestran)
  barras?: number[];    // partidos por mes
  cifras?: { valor: string; texto: string }[];
}

export const DURACION = 30;
export const PORTADA = 4.5;
export const CIERRE = 5.5;
/** Con más, cada una pasaría demasiado rápido para leerla. */
const MAXIMO = 5;

export function escenasDe(w: Wrapped, nombre: string, equipo: string): Escena[] {
  const r = w.resumen;
  const x = w.extras;
  const yo = { url: w.foto, nombre };
  // De más a menos importante: si no caben todas, quedan fuera las últimas.
  const medio: Omit<Escena, 'segundos'>[] = [];

  if (r.jugados > 0) medio.push({ id: 'partidos', tono: 'noche', trazo: 'corner', numero: r.jugados, titulo: r.jugados === 1 ? 'partido jugado' : 'partidos jugados', puntos: r.jugados });
  if (x.semanas.length > 0) medio.push({ id: 'semana', tono: 'oro', trazo: 'area', fotos: [yo], titulo: `Jugador de la Semana${x.semanas.length > 1 ? `, ${x.semanas.length} veces` : ''}`, texto: x.semanas.map((s) => diaDe(s.semana)).join(' y ') });
  if (r.goles > 0) medio.push({ id: 'goles', tono: 'verde', trazo: 'area', numero: r.goles, titulo: r.goles === 1 ? 'gol' : 'goles', texto: r.asistencias ? `Y ${plural(r.asistencias, 'asistencia', 'asistencias')}` : undefined });
  if (w.votos.total > 0) medio.push({ id: 'votos', tono: 'verde', trazo: 'centro', numero: w.votos.total, titulo: w.votos.total === 1 ? 'voto de mis compañeros' : 'votos de mis compañeros' });
  medio.push({ id: 'sello', tono: 'noche', trazo: 'corner', antes: `Mi ${r.anio} en una frase`, titulo: w.sello.nombre });
  if (x.torneo) medio.push({ id: 'torneo', tono: 'azul', trazo: 'corner', numero: x.torneo.partidos, titulo: `${x.torneo.partidos === 1 ? 'partido' : 'partidos'} en el Inter Generaciones` });
  if (r.socio) medio.push({ id: 'socio', tono: 'azul', trazo: 'centro', fotos: [yo, { url: w.fotoSocio, nombre: r.socio.nombre }], antes: 'Mi dupla del año', titulo: r.socio.nombre, texto: `${r.socio.veces} partidos en el mismo equipo` });
  if (r.jugados >= 6) medio.push({ id: 'mes', tono: 'oro', trazo: 'area', titulo: 'Así se movió mi año', barras: w.porMes, texto: r.mejorRacha > 1 ? `${r.mejorRacha} partidos seguidos sin fallar` : undefined });

  // El sello va siempre, justo antes del cierre.
  const elegidas = medio.slice(0, MAXIMO);
  const sello = medio.find((e) => e.id === 'sello')!;
  const orden = [...elegidas.filter((e) => e !== sello), sello].slice(-MAXIMO);
  const cada = (DURACION - PORTADA - CIERRE) / orden.length;

  const cifras = [
    { valor: String(r.jugados), texto: r.jugados === 1 ? 'partido' : 'partidos' },
    ...(r.goles ? [{ valor: String(r.goles), texto: r.goles === 1 ? 'gol' : 'goles' }] : []),
    ...(r.mvps ? [{ valor: String(r.mvps), texto: r.mvps === 1 ? 'vez MVP' : 'veces MVP' }] : []),
    ...(w.votos.total ? [{ valor: String(w.votos.total), texto: w.votos.total === 1 ? 'voto' : 'votos' }] : []),
    ...(r.mejorRacha > 1 ? [{ valor: String(r.mejorRacha), texto: 'seguidos' }] : []),
    ...(x.torneo ? [{ valor: String(x.torneo.partidos), texto: 'en el torneo' }] : []),
  ].filter((c) => c.valor !== '0').slice(0, 4);

  return [
    { id: 'portada', tono: 'verde', trazo: 'centro', segundos: PORTADA, fotos: [yo], fotoGrande: true, antes: `${equipo}, ${r.anio}`, titulo: w.cronica.titular },
    ...orden.map((e) => ({ ...e, segundos: cada })),
    { id: 'cierre', tono: 'verde', trazo: 'area', segundos: CIERRE, fotos: [yo], antes: nombre, titulo: `El ${r.anio + 1} va a ser mejor`, cifras },
  ];
}
