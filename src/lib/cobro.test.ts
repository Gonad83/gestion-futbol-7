import { describe, expect, it } from 'vitest';
import { modoCobroDe, pagaCuota, pagaPorPartido, resumenCobro, saldoDe } from './cobro';
import { canchasDeCaja } from './api/finanzas';

describe('a quién le toca cada cobro', () => {
  it('cuota mensual: todos pagan cuota y nadie por partido', () => {
    expect(pagaCuota('mensual', false)).toBe(true);
    expect(pagaPorPartido('mensual', false)).toBe(false);
  });
  it('por partido: nadie paga cuota', () => {
    expect(pagaCuota('partido', true)).toBe(false);
    expect(pagaPorPartido('partido', true)).toBe(true);
  });
  it('mixto: depende del jugador', () => {
    expect(pagaCuota('mixto', true)).toBe(true);
    expect(pagaCuota('mixto', null)).toBe(true);
    expect(pagaCuota('mixto', false)).toBe(false);
    expect(pagaPorPartido('mixto', false)).toBe(true);
  });
  it('un valor desconocido cuenta como mensual', () => {
    expect(modoCobroDe(null)).toBe('mensual');
    expect(modoCobroDe('otro')).toBe('mensual');
    expect(modoCobroDe('mixto')).toBe('mixto');
  });
});

describe('saldo y resumen de un partido', () => {
  const filas = [
    { monto: 3000, pagado: 3000, estado: 'Pagado' as const },
    { monto: 3000, pagado: 1000, estado: 'Pendiente' as const },
    { monto: 3000, pagado: 0, estado: 'Pendiente' as const },
    { monto: 3000, pagado: 0, estado: 'Exento' as const },
  ];
  it('el exento no debe nada', () => {
    expect(saldoDe(filas[3])).toBe(0);
    expect(saldoDe(filas[1])).toBe(2000);
  });
  it('suma recaudado, por cobrar y cuántos deben', () => {
    const r = resumenCobro(filas);
    expect(r).toMatchObject({ recaudado: 4000, porCobrar: 5000, pagados: 1, exentos: 1, deben: 2, meta: 9000 });
  });
  it('con costo de cancha, la meta es la cancha', () => {
    expect(resumenCobro(filas, 42000)).toMatchObject({ meta: 42000, faltaCancha: 38000 });
  });
});

describe('canchas en Caja', () => {
  const partido = (date: string) => ({ date, location: 'Cancha 3', costo_cancha: null });
  const filas = [
    { id: 'a', match_id: 'p1', player_id: 'j1', monto: 3000, pagado: 3000, estado: 'Pagado' as const, matches: partido('2026-12-05T23:00:00Z'), players: { name: 'Ana', nickname: null } },
    { id: 'b', match_id: 'p1', player_id: 'j2', monto: 3000, pagado: 0, estado: 'Pendiente' as const, matches: partido('2026-12-05T23:00:00Z'), players: { name: 'Beto', nickname: null } },
    { id: 'c', match_id: 'p2', player_id: 'j2', monto: 3000, pagado: 1000, estado: 'Pendiente' as const, matches: partido('2026-11-28T23:00:00Z'), players: { name: 'Beto', nickname: null } },
  ];

  it('agrupa por partido y por deudor', () => {
    const c = canchasDeCaja(filas, 12, 2026);
    expect(c.recaudado).toBe(4000);
    expect(c.recaudadoMes).toBe(3000);
    expect(c.partidos.map((p) => p.match_id)).toEqual(['p1', 'p2']);
    expect(c.partidos[0]).toMatchObject({ recaudado: 3000, porCobrar: 3000, pagados: 1, deben: 1, total: 2 });
    expect(c.deudores).toHaveLength(1);
    expect(c.deudores[0]).toMatchObject({ id: 'j2', total: 5000 });
    expect(c.deudores[0].partidos.map((p) => p.match_id)).toEqual(['p2', 'p1']);
  });
});
