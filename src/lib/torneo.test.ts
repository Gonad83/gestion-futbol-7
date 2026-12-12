import { describe, expect, it } from 'vitest';
import {
  MAX_EQUIPOS, MIN_EQUIPOS, aMinutos, armarPartidos, azarCon, calcular, choques, crearSlug, formatoPara, ganadorDe, programar,
  siembra, simular, sortearGrupos, textoGrupos, type EquipoTorneo, type Fila, type OpcionesTorneo, type PartidoTorneo,
} from './torneo';

const FINDE: OpcionesTorneo = {
  dias: [{ fecha: '2027-01-16', desde: '09:00', hasta: '21:00' }, { fecha: '2027-01-17', desde: '09:00', hasta: '21:00' }],
  canchas: 2, minutos: 45, copa_plata: true, tercer_lugar: true,
};
const equipos = (n: number, s = 1): EquipoTorneo[] =>
  sortearGrupos(Array.from({ length: n }, (_, i) => ({ id: `e${i + 1}`, nombre: `Equipo ${i + 1}` })), azarCon(s));
const armar = (n: number, op = FINDE, s = 1) => {
  const eq = equipos(n, s);
  const h = programar(armarPartidos(eq, op), op);
  if (!h.ok) throw new Error(`no cabe con ${n}`);
  return { eq, ...h };
};
const TODOS = Array.from({ length: MAX_EQUIPOS - MIN_EQUIPOS + 1 }, (_, i) => MIN_EQUIPOS + i);

describe('formato', () => {
  it('reparte como se juega normalmente', () => {
    expect(formatoPara(8)).toEqual({ grupos: [4, 4], oro: 4, plata: 4 });
    expect(formatoPara(12)).toEqual({ grupos: [4, 4, 4], oro: 8, plata: 4 });
    expect(formatoPara(14)).toEqual({ grupos: [4, 4, 3, 3], oro: 8, plata: 4 });
    expect(formatoPara(16)).toEqual({ grupos: [4, 4, 4, 4], oro: 8, plata: 8 });
    expect(textoGrupos([4, 4, 3, 3])).toBe('2 grupos de 4 y 2 de 3');
  });
  it('sin Copa Plata no hay partidos de Plata', () => {
    expect(armarPartidos(equipos(12), { copa_plata: false, tercer_lugar: false }).some(p => p.fase === 'plata')).toBe(false);
  });
});

describe.each(TODOS)('fixture con %i equipos', n => {
  const { eq, partidos } = armar(n);
  const deGrupo = partidos.filter(p => p.fase === 'grupo');

  it('todos juegan contra todos en su grupo, una vez', () => {
    for (const g of new Set(eq.map(e => e.grupo))) {
      const ids = eq.filter(e => e.grupo === g).map(e => e.id);
      const pares = deGrupo.filter(p => p.grupo === g).map(p => [p.local_id, p.visita_id].sort().join('|'));
      expect(pares.length).toBe((ids.length * (ids.length - 1)) / 2);
      expect(new Set(pares).size).toBe(pares.length);
    }
    expect(new Set(partidos.map(p => p.codigo)).size).toBe(partidos.length);
  });

  it('nadie choca, todos descansan y las copas van en orden', () => {
    const usados = partidos.map(p => `${p.fecha} ${p.hora} ${p.cancha}`);
    expect(new Set(usados).size).toBe(usados.length);
    const t = (p: PartidoTorneo) => `${p.fecha} ${p.hora}`;
    for (const e of eq) {
      const suyos = deGrupo.filter(p => p.local_id === e.id || p.visita_id === e.id);
      for (const a of suyos) for (const b of suyos) {
        if (a !== b && a.fecha === b.fecha) expect(Math.abs(aMinutos(a.hora!) - aMinutos(b.hora!))).toBeGreaterThanOrEqual(90);
      }
    }
    const finGrupos = deGrupo.map(t).sort().at(-1)!;
    for (const p of partidos.filter(x => x.fase !== 'grupo')) {
      expect(t(p) > finGrupos).toBe(true);
      for (const o of [p.origen_local!, p.origen_visita!]) {
        const [tipo, codigo] = o.split(':');
        if (tipo === 'gana' || tipo === 'pierde') expect(t(partidos.find(x => x.codigo === codigo)!) < t(p)).toBe(true);
      }
    }
    expect(partidos.at(-1)!.codigo).toBe('OF');
  });

  it('jugado entero llega a un campeón, con cada equipo en una sola copa', () => {
    for (let s = 1; s <= 25; s++) {
      const azar = azarCon(s * 77);
      let ps = partidos;
      for (const p of partidos) {
        const gl = Math.floor(azar() * 5), gv = Math.floor(azar() * 5);
        const cruce = calcular(eq, ps).cruces.get(p.codigo)!;
        expect(cruce.local).toBeTruthy();
        expect(cruce.visita).toBeTruthy();
        expect(cruce.local).not.toBe(cruce.visita);
        ps = ps.map(x => (x === p ? { ...p, goles_local: gl, goles_visita: gv, penales: p.fase !== 'grupo' && gl === gv ? 'local' as const : null } : x));
      }
      const fin = calcular(eq, ps);
      expect(fin.campeon).toBeTruthy();
      expect(fin.subcampeon).not.toBe(fin.campeon);
      const primera = ps.filter(p => (p.fase === 'oro' || p.fase === 'plata') && !p.origen_local!.startsWith('gana'));
      const ids = primera.flatMap(p => [fin.cruces.get(p.codigo)!.local, fin.cruces.get(p.codigo)!.visita]);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});

describe('horarios', () => {
  it('con dos días deja las copas para el segundo', () => {
    for (const n of [8, 12, 14, 16]) {
      const { partidos } = armar(n);
      expect(partidos.filter(p => p.fase !== 'grupo').every(p => p.fecha === '2027-01-17')).toBe(true);
    }
  });
  it('avisa cuando no caben', () => {
    const r = simular(16, { ...FINDE, dias: [{ fecha: '2027-01-16', desde: '09:00', hasta: '13:00' }], canchas: 1 });
    expect(r.horario).toEqual({ ok: false, total: 39, caben: 5 });
  });
  it('8 equipos caben en un solo día', () => {
    const r = simular(8, { ...FINDE, dias: [{ fecha: '2027-01-16', desde: '09:00', hasta: '18:00' }], tercer_lugar: false });
    expect(r.horario.ok).toBe(true);
  });
  it('sin días no se cae', () => expect(simular(8, { ...FINDE, dias: [] }).horario.ok).toBe(false));
  it('avisa si se mueve un partido a una cancha ocupada o con un equipo ya jugando', () => {
    const { eq, partidos } = armar(8);
    const estado = calcular(eq, partidos);
    const [a, b] = partidos;
    expect(choques({ ...b, cancha: a.cancha, hora: a.hora }, partidos, estado, 45)).toBe('cancha');
    const otro = partidos.find(p => p !== a && p.fase === 'grupo' && [p.local_id, p.visita_id].includes(a.local_id))!;
    expect(choques({ ...otro, fecha: a.fecha, hora: a.hora, cancha: 9 }, partidos, estado, 45)).toBe('equipo');
    expect(choques(a, partidos, estado, 45)).toBeNull();
  });
});

describe('tabla', () => {
  const eq: EquipoTorneo[] = ['a', 'b', 'c', 'd'].map((id, i) => ({ id, nombre: id, grupo: 'A', orden: i + 1 }));
  const jugar = (marcadores: Record<string, [number, number]>) => calcular(eq, armarPartidos(eq, { copa_plata: false, tercer_lugar: true }).map((p, i) => {
    const m = marcadores[`${p.local_id}${p.visita_id}`] ?? marcadores[`${p.visita_id}${p.local_id}`]?.slice().reverse();
    return { ...p, codigo: p.codigo || `G${i}`, goles_local: m?.[0] ?? null, goles_visita: m?.[1] ?? null };
  }));

  it('dos empatados en todo: manda el partido directo', () => {
    // b le gana a a; los dos terminan con 6 puntos, +1 y 3 goles.
    const r = jugar({ ab: [0, 1], ac: [2, 1], ad: [1, 0], bc: [0, 1], bd: [2, 1], cd: [0, 1] });
    const [p, s] = r.tablas[0].filas;
    expect([p.pts, p.dg, p.gf]).toEqual([s.pts, s.dg, s.gf]);
    expect([p.id, s.id]).toEqual(['b', 'a']);
  });
  it('no adelanta cruces hasta que el grupo termina', () => {
    const r = jugar({ ab: [3, 0] });
    expect(r.tablas[0].filas[0].id).toBe('a');
    expect(r.cruces.get('OF')).toEqual({ local: undefined, visita: undefined });
  });
  it('un empate en copa sin penales no tiene ganador', () => {
    const p = { ...armarPartidos(eq, { copa_plata: false, tercer_lugar: false }).at(-1)!, goles_local: 1, goles_visita: 1 };
    expect(ganadorDe(p, { local: 'a', visita: 'b' })).toBeUndefined();
    expect(ganadorDe({ ...p, penales: 'visita' }, { local: 'a', visita: 'b' })).toBe('b');
  });
});

it('la siembra evita repetir rivales del mismo grupo', () => {
  const f = (id: string, grupo: string) => ({ id, grupo }) as Fila;
  const s = siembra([f('1', 'A'), f('2', 'B'), f('3', 'C'), f('4', 'A'), f('5', 'B'), f('6', 'C'), f('7', 'B'), f('8', 'A')]);
  for (let i = 0; i < 4; i++) expect(s[i].grupo).not.toBe(s[7 - i].grupo);
});

it('el enlace sale limpio', () => {
  expect(crearSlug('Copa Ñuñoa ¡Verano 2027!', () => 0)).toBe('copa-nunoa-verano-2027-aaaa');
  expect(crearSlug('⚽', () => 0)).toBe('torneo-aaaa');
});
