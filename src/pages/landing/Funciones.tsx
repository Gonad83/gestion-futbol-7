import { useState, type CSSProperties } from 'react';
import Peto from './Peto';

const CUOTA = 5000;
const ABONO = 2000;
const PLANTEL = 14;
const pesos = (n: number) => `$${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

/** Caja de ejemplo: se puede registrar la cuota completa o un abono, igual que en la app. */
export function Caja() {
  const [pagado, setPagado] = useState<Record<string, number>>({ 'Marco Fuentes': 0, 'Pablo Lagos': 0 });
  const deudores = Object.entries(pagado);
  const alDia = PLANTEL - deudores.filter(([, p]) => p < CUOTA).length;
  const total = (PLANTEL - deudores.length) * CUOTA + deudores.reduce((t, [, p]) => t + p, 0);
  const recibir = (n: string, monto: number) => setPagado(p => ({ ...p, [n]: Math.min(CUOTA, p[n] + monto) }));
  const avance = (i: number) => (i < PLANTEL - deudores.length ? 1 : deudores[i - (PLANTEL - deudores.length)][1] / CUOTA);

  return (
    <article className="f-caja">
      <div className="caja-txt">
        <h3>Caja clara y morosos a la vista</h3>
        <p>Registras cuotas, ingresos y gastos. Ves quién está al día y quién debe, y si alguien no puede pagar todo, abona.</p>
      </div>
      <div className="caja-demo" aria-label="Ejemplo interactivo de caja">
        <p className="caja-rot">Cuota de noviembre</p>
        <p className="caja-total" aria-live="polite"><strong key={total}>{pesos(total)}</strong><span>de {pesos(PLANTEL * CUOTA)}</span></p>
        <div className="caja-petos" aria-hidden="true">
          {Array.from({ length: PLANTEL }, (_, i) => <span style={{ '--lleno': avance(i) } as CSSProperties} key={i}><Peto /><Peto /></span>)}
        </div>
        <ul>
          {deudores.map(([n, p]) => (
            <li key={n}>
              <span className="nom">{n}<small>{p >= CUOTA ? 'Al día' : p > 0 ? `Abonó ${pesos(p)}, debe ${pesos(CUOTA - p)}` : `Debe ${pesos(CUOTA)}`}</small></span>
              {p < CUOTA && <span className="caja-btns">
                {p === 0 && <button type="button" onClick={() => recibir(n, ABONO)}>Abonó {pesos(ABONO)}</button>}
                <button type="button" onClick={() => recibir(n, CUOTA)}>{p ? 'Pagó el resto' : 'Pagó todo'}</button>
              </span>}
            </li>
          ))}
        </ul>
        <p className="caja-pie">{alDia} de {PLANTEL} al día</p>
      </div>
    </article>
  );
}

const CANDIDATOS = [{ n: 'Rodrigo Vera', v: 4 }, { n: 'Diego García', v: 3 }, { n: 'Marco Fuentes', v: 2 }];

/** Votación de ejemplo: un voto por persona, que se puede cambiar. */
export function Mvp({ foto }: { foto: string }) {
  const [voto, setVoto] = useState<string | null>(null);
  const votos = CANDIDATOS.map(c => ({ ...c, v: c.v + (c.n === voto ? 1 : 0) }));
  const total = votos.reduce((t, c) => t + c.v, 0);
  return (
    <article className="f-mvp">
      <div className="foto" data-avance>
        <img src={foto} alt="Jugador amateur rematando de volea en una cancha sintética" width={1500} height={1000} loading="lazy" />
      </div>
      <div className="mvp-panel">
        <h3>El mejor lo elige el equipo</h3>
        <p>Después de cada partido todos votan al MVP. El ranking queda guardado toda la temporada.</p>
        <ul aria-label="Ejemplo interactivo de votación">
          {votos.map(c => (
            <li key={c.n}>
              <button type="button" aria-pressed={voto === c.n} onClick={() => setVoto(c.n)} style={{ '--parte': c.v / total } as CSSProperties}>
                <span>{c.n}</span><b>{c.v}</b>
              </button>
            </li>
          ))}
        </ul>
        <p className="mvp-nota" aria-live="polite">{voto ? `Votaste por ${voto}` : 'Toca un nombre para votar'}</p>
      </div>
    </article>
  );
}
