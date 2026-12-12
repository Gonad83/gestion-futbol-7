/**
 * Motor de los torneos cortos (4 a 16 equipos): sorteo de grupos, fixture con
 * horarios y canchas, tablas y llaves. No habla con la base de datos: recibe y
 * devuelve datos, así se puede probar solo y lo usan igual el panel del
 * organizador y la página pública.
 */

export const MIN_EQUIPOS = 4;
export const MAX_EQUIPOS = 16;

export type DiaTorneo = { fecha: string; desde: string; hasta: string };

export type OpcionesTorneo = {
  dias: DiaTorneo[];
  canchas: number;
  /** Largo del bloque completo: tiempo de juego más el cambio de equipos. */
  minutos: number;
  copa_plata: boolean;
  tercer_lugar: boolean;
};

export type EquipoTorneo = { id: string; nombre: string; grupo: string | null; orden: number };

export type Fase = 'grupo' | 'oro' | 'plata' | 'tercero';
export type Lado = 'local' | 'visita';
export type Cruce = { local?: string; visita?: string };

export type PartidoTorneo = {
  codigo: string;
  fase: Fase;
  /** En grupos, la jornada. En copas, cuántos equipos quedan: 8 cuartos, 4 semifinal, 2 final. */
  ronda: number;
  grupo: string | null;
  local_id: string | null;
  visita_id: string | null;
  /** En copas, de dónde sale cada equipo: pos:A:1 · oro:3 · plata:2 · gana:OS1 · pierde:OS1. */
  origen_local: string | null;
  origen_visita: string | null;
  fecha: string | null;
  hora: string | null;
  cancha: number | null;
  goles_local: number | null;
  goles_visita: number | null;
  /** Solo en copas y con empate. */
  penales: Lado | null;
};

// ── Formato según la cantidad de equipos ────────────────────────────────────

export type Formato = { grupos: number[]; oro: number; plata: number };

/** Cuántos grupos y de qué tamaño, y cuántos pasan a cada copa. */
export function formatoPara(n: number, copaPlata = true): Formato {
  const cuantos = n <= 5 ? 1 : n <= 8 || n === 10 ? 2 : n <= 12 ? 3 : 4;
  const base = Math.floor(n / cuantos);
  const grupos = Array.from({ length: cuantos }, (_, i) => base + (i < n % cuantos ? 1 : 0));
  const oro = cuantos === 1 ? 2 : n >= 11 ? 8 : 4;
  const resto = n - oro;
  const plata = !copaPlata || cuantos === 1 ? 0 : resto >= 8 ? 8 : resto >= 4 ? 4 : resto >= 2 ? 2 : 0;
  return { grupos, oro, plata };
}

const LETRAS = 'ABCD';

/** Reparte los equipos al azar en los grupos. `azar` se puede fijar en las pruebas. */
export function sortearGrupos<T extends { id: string }>(equipos: T[], azar: () => number = Math.random): (T & { grupo: string; orden: number })[] {
  const bolillero = [...equipos];
  for (let i = bolillero.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [bolillero[i], bolillero[j]] = [bolillero[j], bolillero[i]];
  }
  const { grupos } = formatoPara(equipos.length);
  let desde = 0;
  return grupos.flatMap((tam, g) => {
    const delGrupo = bolillero.slice(desde, desde + tam);
    desde += tam;
    return delGrupo.map((e, i) => ({ ...e, grupo: LETRAS[g], orden: i + 1 }));
  });
}

/** Todos contra todos por el método del círculo: en cada jornada nadie juega dos veces. */
function jornadas(ids: string[]): [string, string][][] {
  const ronda: (string | null)[] = ids.length % 2 ? [...ids, null] : [...ids];
  const n = ronda.length;
  const fechas: [string, string][][] = [];
  for (let j = 0; j < n - 1; j++) {
    const partidos: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = ronda[i], b = ronda[n - 1 - i];
      if (a && b) partidos.push(j % 2 ? [b, a] : [a, b]);
    }
    fechas.push(partidos);
    ronda.splice(1, 0, ronda.pop()!);
  }
  return fechas;
}

const VACIO = {
  grupo: null, local_id: null, visita_id: null, origen_local: null, origen_visita: null,
  fecha: null, hora: null, cancha: null, goles_local: null, goles_visita: null, penales: null,
};

function partidosDeGrupos(equipos: EquipoTorneo[]): PartidoTorneo[] {
  const letras = [...new Set(equipos.map(e => e.grupo).filter((g): g is string => !!g))].sort();
  const porJornada: PartidoTorneo[][] = [];
  for (const grupo of letras) {
    const ids = equipos.filter(e => e.grupo === grupo).sort((a, b) => a.orden - b.orden).map(e => e.id);
    jornadas(ids).forEach((fecha, j) => {
      (porJornada[j] ??= []).push(...fecha.map(([local_id, visita_id]) => ({
        ...VACIO, codigo: '', fase: 'grupo' as const, ronda: j + 1, grupo, local_id, visita_id,
      })));
    });
  }
  return porJornada.flat();
}

/** Cruces de la primera ronda de una copa, en el orden del cuadro. */
function primerosCruces(copa: 'oro' | 'plata', tam: number, grupos: number): [string, string][] {
  const p = (letra: string, puesto: number) => `pos:${letra}:${puesto}`;
  const alto = copa === 'oro' ? 1 : 3;
  if (grupos === 1) return [[p('A', 1), p('A', 2)]];
  if (grupos === 2 && tam === 4) return [[p('A', alto), p('B', alto + 1)], [p('B', alto), p('A', alto + 1)]];
  if (grupos === 2) return [[p('A', 3), p('B', 3)]];
  if (grupos === 4 && tam === 8) {
    return [['A', 'B'], ['C', 'D'], ['B', 'A'], ['D', 'C']].map(([x, y]) => [p(x, alto), p(y, alto + 1)]);
  }
  if (grupos === 4 && tam === 4) return [[p('A', 3), p('B', 3)], [p('C', 3), p('D', 3)]];
  // Tres grupos: no calzan parejos, así que se ordenan entre todos (ver `siembra`).
  const s = (n: number) => `${copa}:${n}`;
  if (tam === 8) return [[s(1), s(8)], [s(4), s(5)], [s(2), s(7)], [s(3), s(6)]];
  if (tam === 4) return [[s(1), s(4)], [s(2), s(3)]];
  return [[s(1), s(2)]];
}

function partidosDeCopa(copa: 'oro' | 'plata', tam: number, grupos: number): PartidoTorneo[] {
  if (!tam) return [];
  const letra = copa === 'oro' ? 'O' : 'P';
  const codigo = (ronda: number, i: number) => (ronda === 2 ? `${letra}F` : `${letra}${ronda === 8 ? 'Q' : 'S'}${i + 1}`);
  const salida: PartidoTorneo[] = [];
  let cruces = primerosCruces(copa, tam, grupos);
  for (let ronda = tam; ronda >= 2; ronda /= 2) {
    cruces.forEach(([origen_local, origen_visita], i) => {
      salida.push({ ...VACIO, codigo: codigo(ronda, i), fase: copa, ronda, origen_local, origen_visita });
    });
    const ganadores = cruces.map((_, i) => `gana:${codigo(ronda, i)}`);
    cruces = Array.from({ length: Math.floor(ganadores.length / 2) }, (_, i) => [ganadores[i * 2], ganadores[i * 2 + 1]]);
  }
  return salida;
}

/** Todos los partidos del torneo, todavía sin horario. */
export function armarPartidos(equipos: EquipoTorneo[], op: Pick<OpcionesTorneo, 'copa_plata' | 'tercer_lugar'>): PartidoTorneo[] {
  const f = formatoPara(equipos.length, op.copa_plata);
  const copas = [...partidosDeCopa('oro', f.oro, f.grupos.length), ...partidosDeCopa('plata', f.plata, f.grupos.length)];
  if (op.tercer_lugar) {
    const deSemis = f.oro >= 4;
    copas.push({
      ...VACIO, codigo: 'T3', fase: 'tercero', ronda: 2,
      origen_local: deSemis ? 'pierde:OS1' : 'pos:A:3',
      origen_visita: deSemis ? 'pierde:OS2' : 'pos:A:4',
    });
  }
  return [...partidosDeGrupos(equipos), ...copas];
}

// ── Horarios y canchas ──────────────────────────────────────────────────────

export const aMinutos = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};
const aHora = (min: number) => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

type Bloque = { fecha: string; hora: string; dia: number };

function bloquesDe(dias: DiaTorneo[], minutos: number): Bloque[] {
  return [...dias].sort((a, b) => a.fecha.localeCompare(b.fecha)).flatMap((d, dia) => {
    const bloques: Bloque[] = [];
    for (let t = aMinutos(d.desde); t + minutos <= aMinutos(d.hasta); t += minutos) bloques.push({ fecha: d.fecha, hora: aHora(t), dia });
    return bloques;
  });
}

/** Azar repetible: con la misma semilla sale siempre lo mismo. */
export function azarCon(semilla: number) {
  let s = semilla >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Horario =
  | { ok: true; partidos: PartidoTorneo[]; seguidos: number; termina: { fecha: string; hora: string } }
  | { ok: false; total: number; caben: number };

type Puestos = Map<PartidoTorneo, [bloque: number, cancha: number]>;

/**
 * Pone día, hora y cancha a cada partido. Nadie juega dos partidos a la vez y,
 * si el tiempo alcanza, todos descansan al menos un bloque entre partidos. Con
 * más de un día, las copas quedan para el último cuando caben. La final de la
 * Copa Oro va sola al cierre.
 */
export function programar(partidos: PartidoTorneo[], op: OpcionesTorneo): Horario {
  const bloques = bloquesDe(op.dias, op.minutos);
  const deGrupo = partidos.filter(p => p.fase === 'grupo');
  const deCopa = partidos.filter(p => p.fase !== 'grupo');
  const ultimoDia = bloques.at(-1)?.dia ?? 0;
  const inicioUltimo = bloques.findIndex(b => b.dia === ultimoDia);

  // De lo más cómodo a lo más apretado; se usa lo primero que cabe.
  for (const descansar of [true, false]) {
    for (const copasAlFinal of ultimoDia > 0 ? [true, false] : [false]) {
      let mejor: { puestos: Puestos; seguidos: number; fin: number } | null = null;
      for (let semilla = 1; semilla <= 40; semilla++) {
        const g = ubicarGrupos(deGrupo, bloques, copasAlFinal ? inicioUltimo : bloques.length, op.canchas, descansar, azarCon(semilla));
        if (!g) continue;
        const fin = ubicarCopas(deCopa, bloques, g.puestos, Math.max(g.fin, copasAlFinal ? inicioUltimo - 1 : -1), op.canchas, descansar);
        if (fin === null) continue;
        if (!mejor || g.seguidos < mejor.seguidos || (g.seguidos === mejor.seguidos && fin < mejor.fin)) {
          mejor = { puestos: g.puestos, seguidos: g.seguidos, fin };
        }
      }
      if (!mejor) continue;
      const { puestos, seguidos, fin } = mejor;
      const ordenados = partidos
        .map(p => ({ p, puesto: puestos.get(p)! }))
        .sort((a, b) => a.puesto[0] - b.puesto[0] || a.puesto[1] - b.puesto[1]);
      let n = 0;
      return {
        ok: true, seguidos,
        termina: { fecha: bloques[fin].fecha, hora: aHora(aMinutos(bloques[fin].hora) + op.minutos) },
        partidos: ordenados.map(({ p, puesto: [b, c] }) => ({
          ...p, codigo: p.codigo || `G${++n}`, fecha: bloques[b].fecha, hora: bloques[b].hora, cancha: c + 1,
        })),
      };
    }
  }
  return { ok: false, total: partidos.length, caben: bloques.length * op.canchas };
}

function ubicarGrupos(partidos: PartidoTorneo[], bloques: Bloque[], tope: number, canchas: number, descansar: boolean, azar: () => number) {
  const puestos: Puestos = new Map();
  const pendientes = new Set(partidos);
  const jugo = new Map<string, Set<number>>();
  for (const p of partidos) { jugo.set(p.local_id!, new Set()); jugo.set(p.visita_id!, new Set()); }
  let seguidos = 0;
  let fin = -1;
  for (let b = 0; b < tope && pendientes.size; b++) {
    /** ¿Jugó hace `n` bloques, el mismo día? */
    const hace = (id: string, n: number) => b >= n && bloques[b - n].dia === bloques[b].dia && jugo.get(id)!.has(b - n);
    for (let c = 0; c < canchas; c++) {
      let elegido: { p: PartidoTorneo; nota: number; pegados: number } | null = null;
      for (const p of pendientes) {
        const ids = [p.local_id!, p.visita_id!];
        if (ids.some(id => jugo.get(id)!.has(b))) continue;
        const pegados = ids.filter(id => hace(id, 1)).length;
        if (descansar && pegados) continue;
        // Nunca tres partidos al hilo.
        if (ids.some(id => hace(id, 1) && hace(id, 2))) continue;
        const nota = pegados * 1000 + p.ronda * 10 + Math.max(...ids.map(id => jugo.get(id)!.size)) * 8 + azar() * 12;
        if (!elegido || nota < elegido.nota) elegido = { p, nota, pegados };
      }
      if (!elegido) break;
      puestos.set(elegido.p, [b, c]);
      pendientes.delete(elegido.p);
      jugo.get(elegido.p.local_id!)!.add(b);
      jugo.get(elegido.p.visita_id!)!.add(b);
      seguidos += elegido.pegados;
      fin = b;
    }
  }
  return pendientes.size ? null : { puestos, seguidos, fin };
}

/** Ubica las copas después de los grupos; devuelve el último bloque usado, o null si no caben. */
function ubicarCopas(partidos: PartidoTorneo[], bloques: Bloque[], puestos: Puestos, finGrupos: number, canchas: number, descansar: boolean): number | null {
  const bloqueDe = new Map<string, number>();
  const ocupadas = new Map<number, number>();
  /** Primer bloque posible después de `b`, saltando uno si hay que descansar (el cambio de día ya es descanso). */
  const despuesDe = (b: number) => (descansar && b >= 0 && bloques[b + 1]?.dia === bloques[b].dia ? b + 2 : b + 1);
  let fin = finGrupos;
  for (const p of [...partidos].sort((a, b) => prioridad(a) - prioridad(b))) {
    const previos = [p.origen_local!, p.origen_visita!].map(o => {
      const [tipo, codigo] = o.split(':');
      return tipo === 'gana' || tipo === 'pierde' ? bloqueDe.get(codigo)! : finGrupos;
    });
    let b = Math.max(...previos.map(despuesDe));
    if (p.codigo === 'OF') b = Math.max(b, fin + 1);
    while (b < bloques.length && (ocupadas.get(b) ?? 0) >= canchas) b++;
    if (b >= bloques.length) return null;
    const c = ocupadas.get(b) ?? 0;
    ocupadas.set(b, c + 1);
    bloqueDe.set(p.codigo, b);
    puestos.set(p, [b, c]);
    fin = Math.max(fin, b);
  }
  return fin;
}

/** Primero las rondas más grandes; dentro de cada una la Copa Plata; la final de Oro al cierre. */
function prioridad(p: PartidoTorneo) {
  if (p.codigo === 'OF') return 100;
  return (10 - p.ronda) * 3 + (p.fase === 'plata' ? 0 : p.fase === 'tercero' ? 1 : 2);
}

/** Qué saldría con esta cantidad de equipos y estos horarios, antes de tener a los inscritos. */
export function simular(n: number, op: OpcionesTorneo) {
  const equipos = sortearGrupos(Array.from({ length: n }, (_, i) => ({ id: `e${i}`, nombre: '' })), azarCon(1));
  const partidos = armarPartidos(equipos, op);
  return { formato: formatoPara(n, op.copa_plata), total: partidos.length, horario: programar(partidos, op) };
}

// ── Tablas y llaves ─────────────────────────────────────────────────────────

export type Fila = {
  id: string; nombre: string; grupo: string; puesto: number;
  pj: number; g: number; e: number; p: number; gf: number; gc: number; dg: number; pts: number;
};

export type EstadoTorneo = {
  tablas: { grupo: string; filas: Fila[]; cerrado: boolean }[];
  gruposCerrados: boolean;
  /** Equipos de cada partido por código, a medida que se conocen. */
  cruces: Map<string, Cruce>;
  campeon?: string;
  subcampeon?: string;
  campeonPlata?: string;
};

export const jugado = (p: PartidoTorneo) => p.goles_local !== null && p.goles_visita !== null;

/** Id del equipo que ganó, o undefined si no se jugó o falta definir los penales. */
export function ganadorDe(p: PartidoTorneo, cruce?: Cruce): string | undefined {
  if (!jugado(p) || !cruce?.local || !cruce.visita) return undefined;
  if (p.goles_local! !== p.goles_visita!) return p.goles_local! > p.goles_visita! ? cruce.local : cruce.visita;
  return p.penales ? cruce[p.penales] : undefined;
}

/** Puntos, diferencia de goles y goles a favor. */
const porRendimiento = (a: Fila, b: Fila) => b.pts - a.pts || b.dg - a.dg || b.gf - a.gf;

/** Entre grupos de distinto tamaño se compara por partido jugado, para que sea justo. */
const porPromedio = (a: Fila, b: Fila) => {
  const m = (f: Fila, v: number) => v / Math.max(1, f.pj);
  return a.puesto - b.puesto || m(b, b.pts) - m(a, a.pts) || m(b, b.dg) - m(a, a.dg) || m(b, b.gf) - m(a, a.gf) || a.grupo.localeCompare(b.grupo);
};

function ordenarGrupo(filas: Fila[], partidos: PartidoTorneo[]): Fila[] {
  const orden = [...filas].sort(porRendimiento);
  // El partido directo solo decide cuando son exactamente dos los empatados en todo.
  for (let i = 0; i < orden.length;) {
    let j = i + 1;
    while (j < orden.length && porRendimiento(orden[i], orden[j]) === 0) j++;
    if (j - i === 2) {
      const [a, b] = [orden[i], orden[i + 1]];
      const p = partidos.find(x => [x.local_id, x.visita_id].includes(a.id) && [x.local_id, x.visita_id].includes(b.id));
      if (p && ganadorDe(p, { local: p.local_id!, visita: p.visita_id! }) === b.id) [orden[i], orden[i + 1]] = [b, a];
    }
    i = j;
  }
  orden.forEach((f, i) => { f.puesto = i + 1; });
  return orden;
}

/**
 * Ordena a los clasificados de una copa y acomoda a la mitad de abajo para que,
 * si se puede, nadie repita rival de su grupo en el primer cruce. El rival del
 * 1.º queda en el último lugar, el del 2.º en el penúltimo, y así.
 */
export function siembra(clasificados: Fila[]): Fila[] {
  const mitad = clasificados.length / 2;
  const cabezas = clasificados.slice(0, mitad);
  const abajo = clasificados.slice(mitad).reverse();
  const probar = (puestos: Fila[], libres: Fila[]): Fila[] | null => {
    if (!libres.length) return puestos;
    for (const f of libres) {
      if (f.grupo === cabezas[puestos.length].grupo) continue;
      const listo = probar([...puestos, f], libres.filter(x => x !== f));
      if (listo) return listo;
    }
    return null;
  };
  return [...cabezas, ...[...(probar([], abajo) ?? abajo)].reverse()];
}

export function calcular(equipos: EquipoTorneo[], partidos: PartidoTorneo[]): EstadoTorneo {
  const deGrupo = partidos.filter(p => p.fase === 'grupo');
  const letras = [...new Set(deGrupo.map(p => p.grupo!))].sort();
  const filas = new Map<string, Fila>();
  for (const e of [...equipos].sort((a, b) => a.orden - b.orden)) {
    if (e.grupo) filas.set(e.id, { id: e.id, nombre: e.nombre, grupo: e.grupo, puesto: 0, pj: 0, g: 0, e: 0, p: 0, gf: 0, gc: 0, dg: 0, pts: 0 });
  }
  for (const p of deGrupo) {
    const l = filas.get(p.local_id!), v = filas.get(p.visita_id!);
    if (!jugado(p) || !l || !v) continue;
    for (const [f, favor, contra] of [[l, p.goles_local!, p.goles_visita!], [v, p.goles_visita!, p.goles_local!]] as const) {
      f.pj++; f.gf += favor; f.gc += contra; f.dg = f.gf - f.gc;
      if (favor > contra) { f.g++; f.pts += 3; } else if (favor === contra) { f.e++; f.pts++; } else f.p++;
    }
  }
  const tablas = letras.map(grupo => {
    const suyos = deGrupo.filter(p => p.grupo === grupo);
    return { grupo, cerrado: suyos.every(jugado), filas: ordenarGrupo([...filas.values()].filter(f => f.grupo === grupo), suyos) };
  });
  const gruposCerrados = tablas.length > 0 && tablas.every(t => t.cerrado);

  const tam = (fase: Fase) => Math.max(0, ...partidos.filter(p => p.fase === fase).map(p => p.ronda));
  const general = gruposCerrados ? tablas.flatMap(t => t.filas).sort(porPromedio) : [];
  const sembrados = {
    oro: siembra(general.slice(0, tam('oro'))),
    plata: siembra(general.slice(tam('oro'), tam('oro') + tam('plata'))),
  };

  const porCodigo = new Map(partidos.map(p => [p.codigo, p]));
  const cruces: EstadoTorneo['cruces'] = new Map();
  const cruceDe = (codigo: string): Cruce => {
    const listo = cruces.get(codigo);
    if (listo) return listo;
    const p = porCodigo.get(codigo);
    if (!p) return {};
    const cruce = p.fase === 'grupo'
      ? { local: p.local_id ?? undefined, visita: p.visita_id ?? undefined }
      : { local: resolver(p.origen_local), visita: resolver(p.origen_visita) };
    cruces.set(codigo, cruce);
    return cruce;
  };
  const resolver = (origen: string | null): string | undefined => {
    const [tipo, a, b] = (origen ?? '').split(':');
    if (tipo === 'pos') {
      const t = tablas.find(x => x.grupo === a);
      return t?.cerrado ? t.filas[Number(b) - 1]?.id : undefined;
    }
    if (tipo === 'oro' || tipo === 'plata') return sembrados[tipo][Number(a) - 1]?.id;
    const previo = porCodigo.get(a);
    if (!previo) return undefined;
    const cruce = cruceDe(a);
    const gano = ganadorDe(previo, cruce);
    if (!gano) return undefined;
    return tipo === 'gana' ? gano : gano === cruce.local ? cruce.visita : cruce.local;
  };
  partidos.forEach(p => cruceDe(p.codigo));

  const ganaFinal = (codigo: string) => {
    const p = porCodigo.get(codigo);
    return p && ganadorDe(p, cruces.get(codigo));
  };
  const campeon = ganaFinal('OF');
  const final = cruces.get('OF');
  return {
    tablas, gruposCerrados, cruces, campeon,
    subcampeon: campeon ? (campeon === final?.local ? final?.visita : final?.local) : undefined,
    campeonPlata: ganaFinal('PF'),
  };
}

// ── Textos ──────────────────────────────────────────────────────────────────

/** Cómo se nombra a un equipo que todavía no se conoce: «1.º Grupo A», «Ganador semifinal 1». */
export function textoOrigen(origen: string | null): string {
  const [tipo, a, b] = (origen ?? '').split(':');
  if (tipo === 'pos') return `${b}.º Grupo ${a}`;
  if (tipo === 'oro' || tipo === 'plata') return `Clasificado ${a}`;
  if (tipo === 'gana' || tipo === 'pierde') {
    return `${tipo === 'gana' ? 'Ganador' : 'Perdedor'} ${a[1] === 'Q' ? 'cuartos' : 'semifinal'} ${a.slice(2)}`;
  }
  return 'Por definir';
}

/** Nombre del equipo de un lado, o de dónde saldrá si todavía no se sabe. */
export function ladoDe(p: PartidoTorneo, lado: Lado, { equipos, estado }: { equipos: EquipoTorneo[]; estado: EstadoTorneo }) {
  const id = estado.cruces.get(p.codigo)?.[lado];
  const nombre = equipos.find(e => e.id === id)?.nombre;
  return { id, nombre, texto: nombre ?? textoOrigen(lado === 'local' ? p.origen_local : p.origen_visita) };
}

export function nombrePartido(p: PartidoTorneo): string {
  if (p.fase === 'grupo') return `Grupo ${p.grupo}`;
  if (p.fase === 'tercero') return 'Tercer lugar';
  const ronda = p.ronda === 8 ? `Cuartos ${p.codigo.slice(2)}` : p.ronda === 4 ? `Semifinal ${p.codigo.slice(2)}` : 'Final';
  return `${ronda} · Copa ${p.fase === 'oro' ? 'Oro' : 'Plata'}`;
}

/** «3 grupos de 4», «2 grupos de 4 y 2 de 3». */
export function textoGrupos(grupos: number[]): string {
  const cuenta = new Map<number, number>();
  for (const g of grupos) cuenta.set(g, (cuenta.get(g) ?? 0) + 1);
  return [...cuenta].map(([tam, n], i) => (i === 0 ? `${n} ${n === 1 ? 'grupo' : 'grupos'} de ${tam}` : `${n} de ${tam}`)).join(' y ');
}

/** Problemas al mover un partido a mano: cancha ocupada o un equipo en dos partes a la vez. */
export function choques(p: PartidoTorneo, partidos: PartidoTorneo[], estado: EstadoTorneo, minutos: number): 'cancha' | 'equipo' | null {
  if (!p.fecha || !p.hora) return null;
  const cruce = estado.cruces.get(p.codigo);
  const suyos = [cruce?.local, cruce?.visita].filter(Boolean);
  for (const o of partidos) {
    if (o.codigo === p.codigo || o.fecha !== p.fecha || !o.hora) continue;
    if (Math.abs(aMinutos(o.hora) - aMinutos(p.hora)) >= minutos) continue;
    if (o.cancha === p.cancha) return 'cancha';
    const otro = estado.cruces.get(o.codigo);
    if ([otro?.local, otro?.visita].some(id => id && suyos.includes(id))) return 'equipo';
  }
  return null;
}

/** Parte del enlace público: nombre sin tildes más cuatro letras al azar. */
export function crearSlug(nombre: string, azar: () => number = Math.random): string {
  const base = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 40).replace(/^-+|-+$/g, '');
  const letras = 'abcdefghjkmnpqrstuvwxyz23456789';
  const cola = Array.from({ length: 4 }, () => letras[Math.floor(azar() * letras.length)]).join('');
  return `${base || 'torneo'}-${cola}`;
}
