import { Trophy } from 'lucide-react';
import Escudo from './EscudoInterGen';
import { NOSOTROS } from '../lib/programaInterGen';
import { comoSumar, type CaminoCopaOro } from '../lib/caminoCopaOro';

/** Qué necesitamos para clasificar a la Copa Oro, dicho en palabras y al día con los resultados. */

const ORO = '#ffd08b';
const PLATA = '#9acbff';
const VERDE = '#44f3a9';

export default function CaminoOroInterGen({ camino }: { camino: CaminoCopaOro }) {
  const { grupo, puesto, pts, porJugar, maximo, top2, cuarto, puntosParaAsegurar: faltan, terceros, definido } = camino;
  const partidos = (n: number) => (n === 1 ? '1 partido' : `${n} partidos`);

  // Ya resuelto: una frase basta.
  const resuelto =
    definido?.copa === 'oro' ? {
      color: ORO, titulo: 'Estamos en la Copa Oro',
      texto: `Terminamos ${puesto}.º del ${grupo} y entramos ${definido.lugar}.º en el ranking de los 8 clasificados.`,
    } : definido ? {
      color: PLATA, titulo: 'Jugamos la Copa Plata',
      texto: `Terminamos ${puesto}.º del ${grupo}: vamos por la Plata como Plata ${definido.lugar}.`,
    } : top2 === 'asegurado' ? {
      color: ORO, titulo: 'Copa Oro asegurada',
      texto: `Terminamos entre los dos primeros del ${grupo} pase lo que pase.${porJugar ? ' Lo que queda sirve para el ranking: mientras más arriba, mejor cruce en cuartos.' : ''}`,
    } : cuarto === 'asegurado' ? {
      color: PLATA, titulo: 'Vamos a la Copa Plata',
      texto: `Ya no alcanzamos el tercer puesto del ${grupo}.`,
    } : null;

  if (resuelto) {
    return (
      <section className="rounded-3xl p-5 flex items-start gap-3" style={{ background: '#181c22', boxShadow: `inset 3px 0 0 ${resuelto.color}` }}>
        <Trophy size={22} className="shrink-0 mt-0.5" style={{ color: resuelto.color }} />
        <div>
          <h2 className="font-headline font-bold text-lg" style={{ color: resuelto.color }}>{resuelto.titulo}</h2>
          <p className="text-sm text-white/80 mt-1">{resuelto.texto}</p>
        </div>
      </section>
    );
  }

  const hoy = !camino.empezado
    ? `Todavía no jugamos: tenemos ${partidos(porJugar)} de grupo por delante.`
    : `Hoy vamos ${puesto}.º del ${grupo} con ${pts === 1 ? '1 punto' : `${pts} puntos`}${porJugar ? ` y nos ${porJugar === 1 ? 'queda' : 'quedan'} ${partidos(porJugar)}` : ' y ya jugamos todo'}.`;

  const directo =
    top2 === 'imposible' ? 'Ya no alcanzamos los dos primeros puestos del grupo: el camino es terminar terceros.'
    : faltan !== null && faltan === porJugar * 3 ? `Ganando ${porJugar === 1 ? 'el partido que queda' : `los ${porJugar} partidos que quedan`} terminamos entre los dos primeros sin depender de nadie.`
    : faltan !== null ? `Sumando ${faltan === 1 ? '1 punto' : `${faltan} puntos`} más${comoSumar(faltan, porJugar) ? ` (${comoSumar(faltan, porJugar)})` : ''} terminamos entre los dos primeros sin depender de nadie.`
    : porJugar ? `Ganando lo que queda llegamos a ${maximo} puntos, pero terminar entre los dos primeros igual depende de otros resultados o de la diferencia de goles.`
    : 'Terminar entre los dos primeros ya depende de los partidos que faltan en el grupo.';

  return (
    <section className="rounded-3xl overflow-hidden" style={{ background: '#181c22' }}>
      <div className="px-5 py-4" style={{ background: '#0a0e14' }}>
        <h2 className="font-headline font-bold text-lg flex items-center gap-2" style={{ color: ORO }}>
          <Trophy size={18} /> Qué necesitamos para la Copa Oro
        </h2>
        <p className="text-xs text-white/60 mt-1">Entran los 2 primeros de cada grupo y los 2 mejores terceros.</p>
      </div>
      <div className="p-5 space-y-4">
        <p className="text-sm text-white font-semibold">{hoy}</p>

        <Camino numero="1" titulo="Por los dos primeros" color={top2 === 'imposible' ? 'rgba(255,255,255,0.4)' : ORO} texto={directo} />

        <Camino numero="2" titulo="Como mejor tercero" color={VERDE}
          texto="Si terminamos terceros, pasamos si somos uno de los 2 mejores terceros entre los tres grupos: se comparan puntos, diferencia de goles y goles a favor.">
          {terceros.length > 0 && (
            <div className="mt-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-white/50 mb-1.5">Así van hoy los terceros</p>
              <ol className="rounded-2xl overflow-hidden" style={{ background: '#1c2026' }}>
                {terceros.map((f, i) => (
                  <li key={f.equipo} className="flex items-center gap-2.5 px-3 py-2"
                    style={f.equipo === NOSOTROS ? { background: 'rgba(68,243,169,0.12)' } : i % 2 ? { background: 'rgba(255,255,255,0.03)' } : undefined}>
                    <Escudo equipo={f.equipo} size={24} />
                    <span className="flex-1 min-w-0">
                      <span className={`block truncate text-sm ${f.equipo === NOSOTROS ? 'font-bold text-soccer-green' : 'text-white'}`}>{f.equipo}</span>
                      <span className="block text-[10px] text-white/50">Grupo {f.grupo} · {f.pj} PJ · DG {f.dg > 0 ? `+${f.dg}` : f.dg}</span>
                    </span>
                    <span className="font-headline font-black text-white tabular-nums">{f.pts}<span className="text-[10px] font-normal text-white/50"> pts</span></span>
                    {terceros.length === 3 && (
                      <span className="w-12 text-right text-[10px] font-bold uppercase tracking-wider" style={{ color: i < 2 ? ORO : PLATA }}>
                        {i < 2 ? 'Oro' : 'Plata'}
                      </span>
                    )}
                  </li>
                ))}
              </ol>
              {terceros.length < 3 && <p className="text-[11px] text-white/50 mt-1.5">Los otros grupos aparecen cuando todos sus equipos hayan jugado.</p>}
            </div>
          )}
        </Camino>

        <p className="text-[11px] text-white/50">
          Con empate en puntos decide la diferencia de goles y después los goles a favor: cada gol cuenta.
        </p>
      </div>
    </section>
  );
}

function Camino({ numero, titulo, color, texto, children }: {
  numero: string; titulo: string; color: string; texto: string; children?: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="w-7 h-7 rounded-lg flex items-center justify-center font-headline font-black text-sm shrink-0"
        style={{ background: 'rgba(255,255,255,0.06)', color }}>{numero}</span>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-bold uppercase tracking-[0.15em]" style={{ color }}>{titulo}</p>
        <p className="text-sm text-white/80 mt-1">{texto}</p>
        {children}
      </div>
    </div>
  );
}
