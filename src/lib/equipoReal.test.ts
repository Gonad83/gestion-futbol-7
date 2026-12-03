import { describe, expect, it } from 'vitest';
import { equipoEnFichas, nombreCorto, type JugadorReal } from './equipoReal';
import { LECCIONES, sirveEn } from './tactica';

let n = 0;
const j = (position: string, extra: Partial<JugadorReal> = {}): JugadorReal => ({ id: `j${++n}`, name: `Jugador ${n}`, position, rating: 3, ...extra });

const plantel = () => [
  j('Portero', { name: 'Pedro Arco' }),
  j('Defensa Central', { name: 'Carlos' }),
  j('Lateral Izquierdo', { name: 'Iván' }),
  j('Lateral Derecho', { name: 'Diego' }),
  j('Volante Izquierdo', { name: 'Ignacio' }),
  j('Medio Mixto (MC)', { name: 'Mateo' }),
  j('Delantero Centro (9)', { name: 'Nico' }),
];
const quien = (fichas: Record<string, { nombre: string }>) => Object.fromEntries(Object.entries(fichas).map(([f, v]) => [f, v.nombre]));

describe('equipo real en las fichas', () => {
  it('pone a cada uno en su puesto del 1-3-2-1', () => {
    expect(quien(equipoEnFichas(plantel(), '1321'))).toEqual({
      AR: 'Pedro', CT: 'Carlos', LI: 'Iván', LD: 'Diego', MI: 'Ignacio', MD: 'Mateo', DC: 'Nico',
    });
  });

  it('en el 1-2-3-1 usa las mismas fichas que las lecciones', () => {
    const fichas = equipoEnFichas(plantel(), '1231');
    const leccion = LECCIONES.find((l) => sirveEn(l, '1231'))!;
    expect(Object.keys(fichas).sort()).toEqual(Object.keys(leccion.inicio).filter((id) => !id.startsWith('r')).sort());
    expect(fichas.AR.nombre).toBe('Pedro');
    expect(fichas.MC.nombre).toBe('Mateo');
    expect(fichas.DC.nombre).toBe('Nico');
  });

  it('a igual puesto entra el de más estrellas, y quien mira siempre está', () => {
    const titular = j('Delantero Centro (9)', { name: 'Titular', rating: 5 });
    const suplente = j('Delantero Centro (9)', { name: 'Suplente', rating: 2 });
    const equipo = [...plantel().filter((x) => !x.position!.startsWith('Delantero')), suplente, titular];
    expect(equipoEnFichas(equipo, '1321').DC.nombre).toBe('Titular');
    const conmigo = equipoEnFichas(equipo, '1321', suplente.id);
    expect(conmigo.DC).toEqual({ jugadorId: suplente.id, nombre: 'Suplente', yo: true });
    // El titular no se queda afuera: va a otro puesto libre o queda en la banca, pero nadie se repite.
    const ids = Object.values(conmigo).map((v) => v.jugadorId);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('con pocos jugadores llena primero el campo y deja el arco para el final', () => {
    const fichas = equipoEnFichas([j('Delantero Centro (9)'), j('Medio Mixto (MC)'), j('')], '1321');
    expect(Object.keys(fichas)).toHaveLength(3);
    expect(fichas.AR).toBeUndefined();
  });

  it('usa el puesto secundario si el principal no calza', () => {
    const arquero = j('Medio Mixto (MC)', { secondary_position: 'Portero', name: 'Plan B' });
    expect(equipoEnFichas([arquero, ...plantel().slice(1)], '1321').AR.nombre).toBe('Plan');
  });

  it('acorta el nombre para que quepa bajo la ficha', () => {
    expect(nombreCorto({ name: 'Gonzalo Araos', nickname: null })).toBe('Gonzalo');
    expect(nombreCorto({ name: 'Gonzalo Araos', nickname: ' Chalo ' })).toBe('Chalo');
    expect(nombreCorto({ name: 'Maximiliano Pérez' })).toBe('Maximili…');
  });
});
