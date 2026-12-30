import { describe, expect, it } from 'vitest';
import { templateWrapped, type DatosWrapped } from '../../supabase/functions/wrapped-anual/plantilla';

const base: DatosWrapped = {
  teamName: 'Ebolo', anio: 2026, linea: 'medio', titular: 'Bet, tu camiseta te está esperando', sello: 'Fichaje pendiente', texto: '', gracias: '', mensaje: '',
  jugados: 0, votos: 0, goles: 0, mvps: 0, racha: 0, puntos: [false, false], momentos: [], socio: '', socioVeces: 0, rival: '', rivalVeces: 0, semanas: [], semanasLider: false, lesion: null, torneo: null, ficha: [], metas: ['Volver a la cancha'], foto: '',
};

describe('correo del wrapped', () => {
  it('muestra solo lo que tiene y lleva al wrapped de ese año', () => {
    const { subject, html } = templateWrapped({ ...base, titular: 'Si hay partido, está Bet', sello: 'Presencia infaltable', jugados: 20, votos: 1, puntos: [true, false, true], rival: 'Ana', rivalVeces: 4, semanas: [{ fecha: '14 de septiembre', votos: 1 }] });
    expect(html).toContain('14 de septiembre, con 1 voto');
    expect(subject).toBe('Si hay partido, está Bet');
    expect(html).toContain('voto de MVP');
    expect(html).toContain('Tu clásico personal: Ana');
    expect(html).not.toMatch(/goles|<img|Tu dupla|undefined|Fechas para/);
    expect(html).toContain('https://miclubpro.cl/wrapped?anio=2026');
  });
  it('a quien no jugó lo invita a volver, sin cifras', () => {
    const { subject, html } = templateWrapped(base);
    expect(subject).toBe('Bet, tu camiseta te está esperando');
    expect(html).not.toMatch(/Fichaje pendiente|partidos<|Gracias por|Los de color/);
  });
});
