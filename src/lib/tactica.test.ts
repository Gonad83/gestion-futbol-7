import { describe, expect, it } from 'vitest';
import {
  BIBLIOGRAFIA, FASES, FASE_LECCION, FORMACIONES, LECCIONES, NIVELES, PUESTOS,
  estadosDe, faseDe, leccionesDe, leccionesPara, modoDe, posBalon, puestoDe, sirveEn,
} from './tactica';

describe('lecciones de táctica', () => {
  it('tienen identificadores únicos y hay lecciones en todos los niveles', () => {
    const ids = LECCIONES.map(l => l.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const nivel of NIVELES) expect(LECCIONES.some(l => l.nivel === nivel.id)).toBe(true);
  });

  it.each(LECCIONES.map(l => [l.id, l] as const))('%s solo usa fichas que están en la cancha', (_id, leccion) => {
    const fichas = Object.keys(leccion.inicio);
    const enCancha = (id: string) => expect(fichas, `ficha ${id}`).toContain(id);
    const dentro = ([x, y]: [number, number]) => {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThanOrEqual(100);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(y).toBeLessThanOrEqual(100);
    };

    Object.values(leccion.inicio).forEach(dentro);
    if (typeof leccion.balon === 'string') enCancha(leccion.balon);
    expect(leccion.pasos.length).toBeGreaterThan(2);

    for (const paso of leccion.pasos) {
      expect(paso.texto.length).toBeGreaterThan(10);
      Object.keys(paso.mueve ?? {}).forEach(enCancha);
      Object.values(paso.mueve ?? {}).forEach(dentro);
      if (typeof paso.balon === 'string') enCancha(paso.balon);
      (paso.resalta ?? []).forEach(enCancha);
      (paso.lineas ?? []).flat().forEach(enCancha);
    }
    leccion.fuentes.forEach(f => expect(BIBLIOGRAFIA[f], `fuente ${f}`).toBeDefined());
  });

  it('nunca deja dos fichas una encima de otra', () => {
    const encimadas: string[] = [];
    for (const leccion of LECCIONES) {
      for (const [i, estado] of estadosDe(leccion).entries()) {
        const fichas = Object.entries(estado.pos);
        for (let a = 0; a < fichas.length; a++) {
          for (let b = a + 1; b < fichas.length; b++) {
            const [ax, ay] = fichas[a][1];
            const [bx, by] = fichas[b][1];
            // En pantalla la cancha es más alta que ancha: x pesa 0,74 de y.
            const distancia = Math.hypot((ax - bx) * 0.74, ay - by);
            if (distancia <= 4.6) encimadas.push(`${leccion.id} paso ${i}: ${fichas[a][0]} y ${fichas[b][0]}`);
          }
        }
      }
    }
    expect(encimadas).toEqual([]);
  });

  it('tienen su video para compartir (se generan con npm run videos:tactica)', () => {
    const videos = Object.keys(import.meta.glob('../../public/videos/tactica/*.mp4'));
    const sinVideo = LECCIONES.filter(l => !videos.some(v => v.endsWith(`/${l.id}.mp4`))).map(l => l.id);
    expect(sinVideo).toEqual([]);
  });

  it('reconoce el puesto de la ficha y le recomienda primero sus lecciones', () => {
    expect(puestoDe('Lateral Derecho')).toBe('lateral');
    expect(puestoDe('Defensa Central')).toBe('defensa');
    expect(puestoDe('Medio Defensivo (MCD)')).toBe('medio');
    expect(puestoDe('Extremo Izquierdo')).toBe('banda');
    expect(puestoDe('Delantero Centro (9)')).toBe('delantero');
    expect(puestoDe('Arquero')).toBe('arquero');
    expect(puestoDe(null)).toBeNull();
    for (const { id } of PUESTOS) {
      const lista = leccionesPara(id);
      expect(lista.length).toBeGreaterThan(4);
      expect(lista[0].puestos?.[0]).toBe(id);
    }
    expect(leccionesPara('lateral')[0].id).toBe('lat-segundo-palo');
  });

  it('separa las lecciones por formación y la nuestra, el 1-3-2-1, va primero', () => {
    expect(FORMACIONES[0].id).toBe('1321');
    const de = (f: '1321' | '1231') => LECCIONES.filter(l => sirveEn(l, f)).map(l => l.id);
    expect(de('1321')).toContain('1321-sistema');
    expect(de('1321')).toContain('pared-1321');
    expect(de('1321')).not.toContain('pared');
    expect(de('1231')).toContain('pared');
    expect(de('1231')).not.toContain('1321-sistema');
    // En 1-3-2-1 siempre se ve al equipo completo: arquero, tres, dos y uno.
    for (const l of LECCIONES.filter(x => sirveEn(x, '1321'))) {
      expect(Object.keys(l.inicio).filter(id => !id.startsWith('r')).sort(), l.id).toEqual(['AR', 'CT', 'DC', 'LD', 'LI', 'MD', 'MI']);
    }
    // Ninguna lección queda fuera de las dos formaciones.
    expect(LECCIONES.filter(l => sirveEn(l, '1321') === sirveEn(l, '1231'))).toEqual([]);
    // En cada formación, cada puesto tiene lecciones propias.
    for (const f of FORMACIONES) for (const p of PUESTOS) expect(leccionesPara(p.id, f.id).length, `${p.id} en ${f.id}`).toBeGreaterThan(3);
  });

  it('separa equipo y puesto, y atacar, defender y lo básico', () => {
    // Cada lección tiene su fase escrita, no por descarte.
    for (const l of LECCIONES) expect(FASE_LECCION[l.id.replace(/-1321$/, '')], l.id).toBeDefined();
    for (const f of FORMACIONES) {
      // Cada lección aparece en exactamente una fase del equipo o, si es de puesto, en la de sus puestos.
      const equipo = FASES.flatMap(fa => leccionesDe(f.id, 'equipo', fa.id));
      expect(equipo.length + FASES.flatMap(fa => LECCIONES.filter(l => sirveEn(l, f.id) && modoDe(l) === 'puesto' && faseDe(l) === fa.id)).length)
        .toBe(LECCIONES.filter(l => sirveEn(l, f.id)).length);
      expect(leccionesDe(f.id, 'equipo', 'atacar').length, f.id).toBeGreaterThan(5);
      expect(leccionesDe(f.id, 'equipo', 'defender').length, f.id).toBeGreaterThan(3);
      // Cada puesto tiene algo propio en cada formación.
      for (const p of PUESTOS) expect(FASES.flatMap(fa => leccionesDe(f.id, 'puesto', fa.id, p.id)).length, `${p.id} en ${f.id}`).toBeGreaterThan(0);
      // Sin puesto elegido no hay lista de puesto.
      expect(leccionesDe(f.id, 'puesto', 'atacar', null)).toEqual([]);
    }
    expect(faseDe(LECCIONES.find(l => l.id === 'cobertura-1321')!)).toBe('defender');
    expect(leccionesDe('1231', 'puesto', 'defender', 'lateral')[0].id).toBe('def-uno-contra-uno');
  });

  it('acumula los movimientos y deja el balón con quien lo recibe', () => {
    const pared = LECCIONES.find(l => l.id === 'pared')!;
    const estados = estadosDe(pared);
    expect(estados).toHaveLength(pared.pasos.length + 1);
    expect(estados[2].balon).toBe('DC');
    expect(estados[2].pos.DC).toEqual([66, 44]);
    expect(estados.at(-1)!.balon).toBe('VD');
    const [x, y] = posBalon(estados.at(-1)!);
    expect(x).toBeGreaterThan(estados.at(-1)!.pos.VD[0]);
    expect(y).toBeLessThan(estados.at(-1)!.pos.VD[1]);
  });
});
