import { useState, type CSSProperties } from 'react';
import Peto from './Peto';
import { JUGADORES, POSICIONES, apellido, armarEquipos, iniciales, suma, type Jugador, type Posicion } from './equipos';

const NOMBRE_POS: Record<Posicion, string> = { ARQ: 'Arqueros', DEF: 'Defensas', MED: 'Medios', DEL: 'Delanteros' };

// Lugar de cada jugador en la cancha, en % del largo (x) y del ancho (y). En el celular
// la cancha va parada y el CSS cruza los ejes, así que aquí hay un solo juego de números.
const FILA: Record<Posicion, number> = { ARQ: 11, DEF: 35, MED: 65, DEL: 89 };
const PUESTO: Record<Posicion, number> = { ARQ: 6.5, DEF: 18.5, MED: 31, DEL: 43 };
const reparto = (i: number, total: number) => ((i + 1) / (total + 1)) * 100;

function lugar(j: Jugador, equipos: [Jugador[], Jugador[]] | null) {
  if (!equipos) {
    const grupo = JUGADORES.filter(k => k.p === j.p);
    // Los cuatro por puesto van a 20 % entre sí; los dos arqueros quedan al centro de su fila.
    return { x: FILA[j.p], y: 50 + (grupo.indexOf(j) - (grupo.length - 1) / 2) * 21.5, lado: '' };
  }
  const enA = equipos[0].includes(j);
  const linea = (enA ? equipos[0] : equipos[1]).filter(k => k.p === j.p);
  const x = PUESTO[j.p];
  return { x: enA ? x : 100 - x, y: reparto(linea.indexOf(j), linea.length), lado: enA ? ' de-a' : ' de-b' };
}

/** Demo del armado: los 14 parten agrupados por puesto y corren a su lado al tocar el botón. */
export default function Armado({ avisar }: { avisar: (texto: string) => void }) {
  const [equipos, setEquipos] = useState<[Jugador[], Jugador[]] | null>(null);
  const niveles = equipos && [suma(equipos[0]), suma(equipos[1])];
  const diferencia = niveles ? Math.abs(niveles[0] - niveles[1]) : 0;
  const mezclar = () => setEquipos(armarEquipos());

  const copiar = async () => {
    if (!equipos) return;
    const bloque = (nombre: string, eq: Jugador[]) => `*${nombre}*\n${eq.map(j => `• ${j.n} (${j.p})`).join('\n')}`;
    try {
      await navigator.clipboard.writeText(`⚽ Viernes 21:00 · Cancha Norte\n\n${bloque('Equipo A', equipos[0])}\n\n${bloque('Equipo B', equipos[1])}`);
      avisar('Lista copiada: pégala en el grupo');
    } catch {
      avisar('No se pudo copiar desde este navegador');
    }
  };

  return (
    <section className="pasto" id="armado" data-noche>
      <div className="pasto-in">
        <div className="arm-cab">
          <h2 data-rev><span>Catorce jugadores, un clic.</span></h2>
          <p className="cab-p">Son de ejemplo, pero el reparto es de verdad: por nivel y por puesto, con un arquero por lado.</p>
        </div>

        <div className="marcador" aria-live="polite">
          <p className="mar-a"><span>Equipo A</span><strong key={`a${niveles?.[0]}`}>{niveles ? niveles[0] : '?'}</strong></p>
          <p className="mar-nota">{!niveles ? 'Nivel total de cada equipo' : diferencia === 0 ? 'Mismo nivel total' : `${diferencia} punto${diferencia === 1 ? '' : 's'} de diferencia`}</p>
          <p className="mar-b"><strong key={`b${niveles?.[1]}`}>{niveles ? niveles[1] : '?'}</strong><span>Equipo B</span></p>
        </div>

        <div className="cancha-marco" data-avance>
          <div className={`cancha${equipos ? ' armada' : ''}`}>
            <i className="area area-a" /><i className="area area-b" />
            {POSICIONES.map(p => <span className="puesto" style={{ '--x': FILA[p] } as CSSProperties} key={p}>{NOMBRE_POS[p]}</span>)}
            <ul>
              {JUGADORES.map((j, i) => {
                const { x, y, lado } = lugar(j, equipos);
                return (
                  <li className={`ficha${lado}`} style={{ '--x': x, '--y': y, '--i': i } as CSSProperties} key={j.n}>
                    <Peto texto={iniciales(j.n)} />
                    <span className="fn">{apellido(j.n)}</span>
                    <span className="fniv">{equipos ? `${j.p} ` : ''}★{j.r}</span>
                  </li>
                );
              })}
            </ul>
            {!equipos && <button className="saque" type="button" onClick={mezclar}>Armar equipos</button>}
          </div>
        </div>

        <div className="arm-barra" hidden={!equipos}>
          <button className="btn btn-claro" type="button" onClick={copiar}>Copiar para WhatsApp</button>
          <button className="btn btn-linea-claro" type="button" onClick={mezclar}>Mezclar de nuevo</button>
        </div>
      </div>
    </section>
  );
}
