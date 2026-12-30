import { describe, expect, it } from 'vitest';
import { templateWrapped } from '../../supabase/functions/wrapped-anual/plantilla';

const base = { corto: 'Bet', teamName: 'Ebolo', anio: 2026, jugados: 0, votos: 0, goles: 0, mvps: 0, racha: 0, sello: 'Motor constante', foto: '' };

describe('correo del wrapped', () => {
  it('muestra solo lo que tiene y lleva al wrapped de ese año', () => {
    const { subject, html } = templateWrapped({ ...base, jugados: 20, votos: 1 });
    expect(subject).toBe('Bet, tu 2026 en la cancha está listo');
    expect(html).toContain('voto de MVP');
    expect(html).not.toMatch(/goles|<img/);
    expect(html).toContain('https://miclubpro.cl/wrapped?anio=2026');
  });
  it('a quien no jugó lo invita a volver, sin cifras', () => {
    const { subject, html } = templateWrapped(base);
    expect(subject).toBe('Bet, tu equipo te espera el 2027');
    expect(html).not.toMatch(/Motor constante|partidos<|Gracias por/);
  });
});
