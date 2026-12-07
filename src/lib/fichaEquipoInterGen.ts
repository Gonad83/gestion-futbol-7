/** Ficha de un equipo del Inter Generaciones: cómo viene y cuándo juega, para conocer al rival. */

import { NOSOTROS, ganadorDe, type Cruce, type FilaTabla, type Programa, type Resultado, type Torneo } from './programaInterGen';

export type PartidoDeEquipo = {
  codigo: string;
  /** 'Viernes 4 de diciembre'. */
  dia: string;
  /** Hora de inicio: '19:45'. */
  hora: string;
  cancha: number;
  /** El otro equipo; en copas puede no conocerse todavía. */
  rival?: string;
  /** En copas, quién ocupa el otro lado mientras no se conoce: 'Ganador Q2'. */
  rivalPendiente?: string;
  copa?: 'oro' | 'plata';
  /** Nombre de la llave en copas: 'Q1', 'Final Copa Oro'. */
  llave?: string;
  /** Marcador visto desde el equipo de la ficha. */
  favor?: number;
  contra?: number;
  estado?: 'G' | 'E' | 'P';
  /** Empate de copa que se definió por penales. */
  penales: boolean;
  /** El partido no se disputó. */
  noJugado: boolean;
  conNosotros: boolean;
};

export type FichaEquipo = {
  equipo: string;
  grupo: string;
  fila: FilaTabla;
  partidos: PartidoDeEquipo[];
  /** Años entre su generación y la nuestra: positivo si egresaron después. */
  aniosDespues: number | null;
};

export function fichaDeEquipo(
  programa: Programa, torneo: Torneo, resultados: Map<string, Resultado>, equipo: string,
): FichaEquipo | null {
  const tabla = torneo.tablas.find(t => t.filas.some(f => f.equipo === equipo));
  const fila = tabla?.filas.find(f => f.equipo === equipo);
  if (!tabla || !fila) return null;

  const partidos: PartidoDeEquipo[] = [];
  for (const dia of programa.dias) {
    for (const b of dia.bloques) {
      if ('pausa' in b) continue;
      for (const [p, cancha] of [[b.cancha1, 1], [b.cancha2, 2]] as const) {
        if (!p) continue;
        const e: Cruce = p.local ? { local: p.local, visita: p.visita } : torneo.cruces[p.codigo] ?? {};
        if (e.local !== equipo && e.visita !== equipo) continue;
        const esLocal = e.local === equipo;
        const rival = esLocal ? e.visita : e.local;
        const r = resultados.get(p.codigo);
        const ganador = ganadorDe(e, r);
        partidos.push({
          codigo: p.codigo, dia: dia.titulo, hora: b.hora.split('–')[0], cancha,
          rival,
          rivalPendiente: rival ? undefined : p.pendiente?.[esLocal ? 1 : 0],
          copa: p.copa,
          llave: p.copa ? (p.codigo.startsWith('F') ? p.texto : p.codigo) : undefined,
          favor: r ? (esLocal ? r.home_goals : r.away_goals) : undefined,
          contra: r ? (esLocal ? r.away_goals : r.home_goals) : undefined,
          estado: !r ? undefined : ganador === equipo ? 'G' : ganador ? 'P' : 'E',
          penales: !!r && !!p.copa && r.home_goals === r.away_goals && !!r.penalty_winner,
          noJugado: !r && !!e.noJugado,
          conNosotros: equipo !== NOSOTROS && rival === NOSOTROS,
        });
      }
    }
  }

  const nuestra = programa.grupos.flatMap(g => g.equipos).find(e => e.nombre === NOSOTROS)?.generacion;
  return {
    equipo, grupo: tabla.nombre, fila, partidos,
    aniosDespues: nuestra === undefined || equipo === NOSOTROS ? null : fila.generacion - nuestra,
  };
}
