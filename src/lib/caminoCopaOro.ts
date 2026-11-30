/**
 * Qué necesita un equipo para clasificar a Copa Oro en el Inter Generaciones.
 *
 * Entran los 2 primeros de cada grupo y los 2 mejores terceros. Para los dos
 * primeros puestos se prueban todos los resultados posibles (gana, empata,
 * pierde) de los partidos que faltan en el grupo. Solo se mira puntos: un
 * empate en puntos se cuenta en contra al decir "asegurado" y a favor al decir
 * "posible", porque la diferencia de goles no se puede anticipar.
 */

import { NOSOTROS, calcularTorneo, partidosDe, type FilaTabla, type Partido, type Programa, type Resultado } from './programaInterGen';

type Alcance = 'asegurado' | 'posible' | 'imposible';

export type CaminoCopaOro = {
  grupo: string;
  /** Puesto y puntos de hoy en el grupo. */
  puesto: number;
  pts: number;
  /** Si el grupo ya tiene algún resultado (antes, el puesto es solo el orden del sorteo). */
  empezado: boolean;
  /** Partidos de grupo que nos faltan. */
  porJugar: number;
  /** Puntos con los que terminamos si ganamos todo lo que falta. */
  maximo: number;
  /** Terminar entre los dos primeros del grupo: clasificación directa. */
  top2: Alcance;
  /** Terminar últimos del grupo: Copa Plata. */
  cuarto: Alcance;
  /**
   * Puntos que hay que sumar para quedar entre los dos primeros pase lo que
   * pase en los otros partidos y sin depender de desempates. 0 = ya está;
   * null = ni ganando todo queda asegurado.
   */
  puntosParaAsegurar: number | null;
  /** El tercero de cada grupo donde ya jugaron todos, del mejor al peor: con los tres, clasifican los dos primeros. */
  terceros: FilaTabla[];
  /** Con la fase de grupos cerrada: a qué copa vamos y en qué lugar del ranking. */
  definido: { copa: 'oro' | 'plata'; lugar: number } | null;
};

/** Todas las formas de repartir puntos en una lista de partidos: 3 por partido. */
function repartos(partidos: Partido[]): Map<string, number>[] {
  let lista: Map<string, number>[] = [new Map()];
  for (const p of partidos) {
    const sigue: Map<string, number>[] = [];
    for (const m of lista) {
      for (const [l, v] of [[3, 0], [1, 1], [0, 3]] as const) {
        const n = new Map(m);
        n.set(p.local!, (n.get(p.local!) ?? 0) + l);
        n.set(p.visita!, (n.get(p.visita!) ?? 0) + v);
        sigue.push(n);
      }
    }
    lista = sigue;
  }
  return lista;
}

export function caminoACopaOro(programa: Programa, resultados: Map<string, Resultado>, equipo = NOSOTROS): CaminoCopaOro | null {
  const torneo = calcularTorneo(programa, resultados);
  const tabla = torneo.tablas.find(t => t.filas.some(f => f.equipo === equipo));
  const fila = tabla?.filas.find(f => f.equipo === equipo);
  if (!tabla || !fila) return null;

  const delGrupo = new Set(tabla.filas.map(f => f.equipo));
  const pendientes = partidosDe(programa).filter(p => p.local && p.visita && delGrupo.has(p.local) && !resultados.has(p.codigo));
  const mios = pendientes.filter(p => p.local === equipo || p.visita === equipo);
  const ajenos = pendientes.filter(p => !mios.includes(p));
  const rivales = tabla.filas.filter(f => f.equipo !== equipo);

  let top2: Alcance;
  let cuarto: Alcance;
  let puntosParaAsegurar: number | null;

  if (pendientes.length === 0) {
    // Grupo cerrado: el puesto ya incluye los desempates.
    top2 = fila.puesto <= 2 ? 'asegurado' : 'imposible';
    cuarto = fila.puesto === tabla.filas.length ? 'asegurado' : 'imposible';
    puntosParaAsegurar = fila.puesto <= 2 ? 0 : null;
  } else {
    let top2Siempre = true, top2Alguna = false, cuartoSiempre = true, cuartoAlguna = false;
    /** Por puntos sumados en nuestros partidos: si todas esas combinaciones aseguran los dos primeros. */
    const asegura = new Map<number, boolean>();
    const otros = repartos(ajenos);
    for (const propio of repartos(mios)) {
      const sumados = propio.get(equipo) ?? 0;
      let firme = true;
      for (const ajeno of otros) {
        const final = (e: string, base: number) => base + (propio.get(e) ?? 0) + (ajeno.get(e) ?? 0);
        const yo = fila.pts + sumados;
        const arriba = rivales.filter(r => final(r.equipo, r.pts) > yo).length;
        const arribaOIgual = rivales.filter(r => final(r.equipo, r.pts) >= yo).length;
        if (arribaOIgual > 1) { top2Siempre = false; firme = false; }
        if (arriba <= 1) top2Alguna = true;
        if (arriba < rivales.length) cuartoSiempre = false;
        if (arribaOIgual === rivales.length) cuartoAlguna = true;
      }
      asegura.set(sumados, (asegura.get(sumados) ?? true) && firme);
    }
    top2 = top2Siempre ? 'asegurado' : top2Alguna ? 'posible' : 'imposible';
    cuarto = cuartoSiempre ? 'asegurado' : cuartoAlguna ? 'posible' : 'imposible';
    // El menor puntaje desde el cual todo lo que sea igual o mejor deja asegurado.
    puntosParaAsegurar = null;
    for (const p of [...asegura.keys()].sort((a, b) => b - a)) {
      if (!asegura.get(p)) break;
      puntosParaAsegurar = p;
    }
  }

  const empezado = tabla.filas.some(f => f.pj > 0);
  // Solo los grupos donde ya jugaron todos: antes, el tercero es el orden del sorteo.
  const terceros = torneo.tablas
    .filter(t => t.filas.every(f => f.pj > 0))
    .map(t => t.filas[2]).filter(Boolean)
    .sort((a, b) => b.pts - a.pts || b.dg - a.dg || b.gf - a.gf || a.amarillas - b.amarillas);

  const enOro = torneo.rankingOro.findIndex(f => f.equipo === equipo);
  const enPlata = torneo.rankingPlata.findIndex(f => f.equipo === equipo);

  return {
    grupo: tabla.nombre, puesto: fila.puesto, pts: fila.pts, empezado,
    porJugar: mios.length, maximo: fila.pts + mios.length * 3,
    top2, cuarto, puntosParaAsegurar, terceros,
    definido: enOro >= 0 ? { copa: 'oro', lugar: enOro + 1 } : enPlata >= 0 ? { copa: 'plata', lugar: enPlata + 1 } : null,
  };
}

/** Puntos dichos como resultados: 7 → "dos victorias y un empate". Vacío si no calza con los partidos que quedan. */
export function comoSumar(puntos: number, partidos: number): string {
  for (let v = Math.floor(puntos / 3); v >= 0; v--) {
    const e = puntos - v * 3;
    if (v + e > partidos) continue;
    const numero = ['', 'una', 'dos', 'tres'];
    const partes = [
      v ? `${numero[v] ?? v} ${v === 1 ? 'victoria' : 'victorias'}` : '',
      e ? `${e === 1 ? 'un' : numero[e] ?? e} ${e === 1 ? 'empate' : 'empates'}` : '',
    ].filter(Boolean);
    return partes.join(' y ');
  }
  return '';
}
