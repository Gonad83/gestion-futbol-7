import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { CircleHelp, Pause, Play, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from 'lucide-react';
import { duracionPaso, esRival, estadosDe, posBalon, type Leccion, type Pos } from '../lib/tactica';
import { cn } from '../lib/utils';
import VOZ from '../lib/tacticaVoz.json';
import type { NombreFicha } from '../lib/equipoReal';
import { NOMBRE_FICHA, preguntaDe } from '../lib/repaso';

const CLAVE_VOZ = 'tactica-voz';
const VELOCIDADES = [1, 1.5, 0.5];

const NUESTRO = '#44f3a9';
const RIVAL = '#f87171';
const DORADO = '#ffd08b';

const suave = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mezcla = (a: Pos, b: Pos, t: number): Pos => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** De coordenadas de cancha (0–100) al dibujo, que deja un margen para las líneas. */
const sx = (x: number) => 2 + x * 0.71;
const sy = (y: number) => 2 + y * 0.96;

/** Segmento que termina antes de llegar al destino, para que se vea la punta de la flecha. */
function recorte(desde: Pos, hasta: Pos, margen: number) {
  const x1 = sx(desde[0]), y1 = sy(desde[1]), x2 = sx(hasta[0]), y2 = sy(hasta[1]);
  const largo = Math.hypot(x2 - x1, y2 - y1);
  if (largo <= margen + 1) return null;
  const k = (largo - margen) / largo;
  return { x1, y1, x2: x1 + (x2 - x1) * k, y2: y1 + (y2 - y1) * k };
}

interface Reloj { paso: number; ms: number }

/**
 * Pizarra táctica que se reproduce como un video: las fichas y el balón se
 * mueven paso a paso mientras el texto explica cada movimiento.
 * Se monta con `key={leccion.id}` para que cada lección parta de cero.
 */
export function PizarraAnimada({ leccion, nombres, final, children }: {
  leccion: Leccion;
  /** Jugadores reales del equipo en cada ficha propia, para que se reconozcan en la cancha. */
  nombres?: Record<string, NombreFicha>;
  /** Lo que aparece sobre la cancha al terminar, junto a «Ver de nuevo». */
  final?: ReactNode;
  children?: ReactNode;
}) {
  const uid = useId().replace(/:/g, '');
  const estados = useMemo(() => estadosDe(leccion), [leccion]);
  // Duración en ms de la narración de cada paso, si la lección ya tiene voz.
  const voz = (VOZ as Record<string, number[]>)[leccion.id];
  const [conVoz, setConVoz] = useState(() => {
    try { return localStorage.getItem(CLAVE_VOZ) !== 'no'; } catch { return true; }
  });
  const hablando = Boolean(voz) && conVoz;
  // Con voz, cada paso dura lo que dura su narración.
  const duraciones = useMemo(
    () => leccion.pasos.map((p, i) => duracionPaso(p, hablando ? voz[i] : undefined)),
    [leccion, hablando, voz],
  );
  const ultimo = leccion.pasos.length - 1;

  const sinAnimacion = useMemo(
    () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
    [],
  );
  const [reloj, setReloj] = useState<Reloj>({ paso: 0, ms: sinAnimacion ? duraciones[0].mov : 0 });
  const [reproduciendo, setReproduciendo] = useState(!sinAnimacion);
  const [velocidad, setVelocidad] = useState(1);
  const velocidadRef = useRef(velocidad);
  useEffect(() => { velocidadRef.current = velocidad; }, [velocidad]);

  const [vuelta, setVuelta] = useState(0);

  // Pregunta de repaso: se congela la jugada y se elige a dónde va la ficha.
  const pregunta = useMemo(() => preguntaDe(leccion), [leccion]);
  const [repaso, setRepaso] = useState<{ elegida: number | null } | null>(null);
  const [revela, setRevela] = useState(0);
  const elegida = repaso?.elegida ?? null;
  useEffect(() => {
    if (elegida === null || sinAnimacion) return;
    let cuadro = 0;
    const inicio = performance.now();
    const mover = (ahora: number) => {
      const k = Math.min(1, (ahora - inicio) / 1300);
      setRevela(k);
      if (k < 1) cuadro = requestAnimationFrame(mover);
    };
    cuadro = requestAnimationFrame(mover);
    return () => cancelAnimationFrame(cuadro);
  }, [elegida, sinAnimacion]);
  const empezarRepaso = () => {
    setRevela(0);
    setRepaso({ elegida: null });
  };
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const terminado = reloj.paso === ultimo && reloj.ms >= duraciones[ultimo].total;

  // Al llegar al final el reloj se detiene solo, sin tocar el botón.
  const corriendo = reproduciendo && !terminado;

  useEffect(() => {
    if (!corriendo) return;
    let cuadro = 0;
    let antes = performance.now();
    const avanzar = (ahora: number) => {
      // Se avanza el tiempo real transcurrido, así en un teléfono lento dura lo
      // mismo. Un salto de más de un segundo es volver de otra pestaña: no cuenta.
      const real = ahora - antes;
      const dt = (real > 1000 ? 16 : real) * velocidadRef.current;
      antes = ahora;
      // Mientras suena la narración, manda ella: la pizarra nunca queda atrás de la voz.
      const audio = audioRef.current;
      const sonando = audio && !audio.paused && !audio.ended ? audio.currentTime * 1000 : 0;
      setReloj((r) => {
        const total = duraciones[r.paso].total;
        const ms = Math.max(r.ms + dt, sonando);
        if (ms < total) return { paso: r.paso, ms };
        if (r.paso === ultimo) return r.ms === total ? r : { paso: r.paso, ms: total };
        return { paso: r.paso + 1, ms: 0 };
      });
      cuadro = requestAnimationFrame(avanzar);
    };
    cuadro = requestAnimationFrame(avanzar);
    return () => cancelAnimationFrame(cuadro);
  }, [corriendo, duraciones, ultimo]);

  // La narración del paso: se crea al entrar al paso (o al repetirlo) y suena
  // solo mientras la pizarra avanza.
  useEffect(() => {
    if (!hablando) return;
    const audio = new Audio(`/audio/tactica/${leccion.id}-${reloj.paso + 1}.mp3`);
    audio.playbackRate = velocidadRef.current;
    audioRef.current = audio;
    return () => {
      audio.pause();
      audioRef.current = null;
    };
  }, [hablando, leccion.id, reloj.paso, vuelta]);
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.playbackRate = velocidad;
    // El navegador puede negarse a sonar antes del primer toque: se sigue sin voz.
    if (corriendo && !audio.ended) audio.play().catch(() => {});
    else audio.pause();
  }, [corriendo, velocidad, hablando, reloj.paso, vuelta]);

  const alternarVoz = () => {
    setConVoz((v) => {
      try { localStorage.setItem(CLAVE_VOZ, v ? 'no' : 'si'); } catch { /* sin almacenamiento, vale solo esta visita */ }
      return !v;
    });
  };

  const irA = (paso: number) => {
    const destino = Math.max(0, Math.min(ultimo, paso));
    // En pausa se muestra el paso ya resuelto; reproduciendo, se ve el movimiento.
    setRepaso(null);
    setReloj({ paso: destino, ms: reproduciendo ? 0 : duraciones[destino].mov });
    setVuelta((v) => v + 1);
  };
  const reiniciar = () => {
    setRepaso(null);
    setReloj({ paso: 0, ms: 0 });
    setReproduciendo(true);
    setVuelta((v) => v + 1);
  };
  const alternar = () => (terminado ? reiniciar() : setReproduciendo((v) => !v));

  const enRepaso = repaso !== null && pregunta !== null;
  const respondida = enRepaso && elegida !== null;
  const iEstado = enRepaso ? pregunta.paso : reloj.paso;
  // «Dónde se para» muestra la cancha al terminar el paso anterior: sus zonas y líneas son las de ese paso.
  const iPaso = enRepaso && pregunta.tipo === 'ubica' ? Math.max(0, iEstado - 1) : iEstado;
  const paso = leccion.pasos[iPaso];
  const antes = estados[iEstado];
  const despues = enRepaso && pregunta.tipo === 'ubica' ? antes : estados[iEstado + 1];
  const { mov, total } = duraciones[reloj.paso];
  const t = enRepaso
    ? (respondida ? (sinAnimacion ? 1 : revela) : 0)
    : mov ? Math.min(1, reloj.ms / mov) : 1;
  // Antes de responder no se ve nada que delate la respuesta.
  const verPaso = !enRepaso || respondida;
  const resaltadas = enRepaso && !respondida ? [pregunta.ficha] : paso.resalta;
  const avance = suave(t);
  // El pase llega antes que las carreras: el balón corre más que los jugadores.
  const balon = mezcla(posBalon(antes), posBalon(despues), suave(Math.min(1, t / 0.7)));

  const oculta = enRepaso && pregunta.tipo === 'ubica' && !respondida ? pregunta.ficha : null;
  const fichas = Object.keys(leccion.inicio).filter((id) => id !== oculta);
  const posicion = (id: string) => mezcla(antes.pos[id], despues.pos[id], avance);
  const carreras = fichas.filter((id) => antes.pos[id][0] !== despues.pos[id][0] || antes.pos[id][1] !== despues.pos[id][1]);
  const hayPase = verPaso && JSON.stringify(antes.balon) !== JSON.stringify(despues.balon);
  const pase = hayPase ? recorte(posBalon(antes), posBalon(despues), 1.6) : null;

  return (
    // Como un video: la cancha arriba y el texto debajo, como subtítulo. En
    // pantallas anchas la cancha queda a la izquierda.
    <div className="grid gap-3 xl:gap-x-6 xl:grid-cols-[auto_minmax(0,1fr)] xl:grid-rows-[auto_auto_1fr]">
      <div className="relative mx-auto w-full max-w-[calc(46dvh*0.75)] md:max-w-[calc(54dvh*0.75)] xl:max-w-none xl:w-[calc(74dvh*0.75)] xl:col-start-1 xl:row-start-1 xl:row-span-3">
        <svg
          viewBox="0 0 75 100"
          role="img"
          aria-label={`Pizarra táctica: ${leccion.titulo}`}
          className="block w-full h-auto rounded-2xl shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)]"
        >
          <defs>
            <linearGradient id={`${uid}-pasto`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#0b5a40" />
              <stop offset="1" stopColor="#064632" />
            </linearGradient>
            {[['n', NUESTRO], ['r', RIVAL], ['b', '#ffffff']].map(([clave, color]) => (
              <marker key={clave} id={`${uid}-punta-${clave}`} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="2.6" markerHeight="2.6" markerUnits="userSpaceOnUse" orient="auto">
                <path d="M0 1 L9 5 L0 9 z" fill={color} />
              </marker>
            ))}
          </defs>

          {/* Cancha */}
          <rect width="75" height="100" fill={`url(#${uid}-pasto)`} />
          {[0, 2, 4, 6].map((i) => (
            <rect key={i} x="2" y={2 + i * 12} width="71" height="12" fill="#fff" opacity="0.035" />
          ))}
          <g fill="none" stroke="#fff" strokeOpacity="0.34" strokeWidth="0.35">
            <rect x="2" y="2" width="71" height="96" rx="0.6" />
            <line x1="2" y1="50" x2="73" y2="50" />
            <circle cx="37.5" cy="50" r="8" />
            <rect x="20" y="2" width="35" height="14" />
            <rect x="29.5" y="2" width="16" height="5" />
            <rect x="20" y="84" width="35" height="14" />
            <rect x="29.5" y="93" width="16" height="5" />
          </g>
          <g fill="#fff" fillOpacity="0.4">
            <circle cx="37.5" cy="50" r="0.5" />
            <circle cx="37.5" cy="12" r="0.45" />
            <circle cx="37.5" cy="88" r="0.45" />
          </g>
          <g fill="none" stroke="#fff" strokeOpacity="0.6" strokeWidth="0.5">
            <path d="M32.5 2 v-1.4 h10 v1.4" />
            <path d="M32.5 98 v1.4 h10 v-1.4" />
          </g>

          {/* Zonas, líneas entre fichas y recorridos del paso */}
          {verPaso && paso.zonas?.map(([x, y, w, h], i) => (
            <rect key={i} x={sx(x)} y={sy(y)} width={w * 0.71} height={h * 0.96} rx="1.2"
              fill={DORADO} fillOpacity="0.13" stroke={DORADO} strokeOpacity="0.6" strokeWidth="0.3" strokeDasharray="1.4 1" />
          ))}
          {verPaso && paso.lineas?.map(([a, b]) => {
            const pa = posicion(a), pb = posicion(b);
            return <line key={`${a}-${b}`} x1={sx(pa[0])} y1={sy(pa[1])} x2={sx(pb[0])} y2={sy(pb[1])} stroke={DORADO} strokeOpacity="0.75" strokeWidth="0.4" />;
          })}
          {verPaso && carreras.map((id) => {
            const linea = recorte(antes.pos[id], despues.pos[id], 4.4);
            if (!linea) return null;
            const rival = esRival(id);
            return <line key={id} {...linea} stroke={rival ? RIVAL : NUESTRO} strokeOpacity="0.7" strokeWidth="0.45" strokeDasharray="1.3 1.1" markerEnd={`url(#${uid}-punta-${rival ? 'r' : 'n'})`} />;
          })}
          {pase && <line {...pase} stroke="#fff" strokeOpacity="0.85" strokeWidth="0.4" markerEnd={`url(#${uid}-punta-b)`} />}

          {/* Fichas */}
          {fichas.map((id) => {
            const [x, y] = posicion(id);
            const rival = esRival(id);
            return (
              <g key={id} transform={`translate(${sx(x)} ${sy(y)})`}>
                {resaltadas?.includes(id) && (
                  <circle r="5" fill="none" stroke={DORADO} strokeWidth="0.55">
                    {!sinAnimacion && <animate attributeName="r" values="4.6;5.8;4.6" dur="1.4s" repeatCount="indefinite" />}
                    {!sinAnimacion && <animate attributeName="stroke-opacity" values="1;0.35;1" dur="1.4s" repeatCount="indefinite" />}
                  </circle>
                )}
                <circle r="3.6" fill={rival ? RIVAL : NUESTRO} stroke={rival ? '#7f1d1d' : '#003822'} strokeWidth="0.45" />
                <text y="1.05" textAnchor="middle" fontSize="2.9" fontWeight="800" fontFamily="Lexend, system-ui, sans-serif" fill={rival ? '#fff' : '#003822'}>
                  {rival ? id.slice(1) : id}
                </text>
              </g>
            );
          })}

          {/* Nombres del equipo real bajo cada ficha, encima de todo para que se lean. */}
          {nombres && (
            <g fontFamily="Manrope, system-ui, sans-serif" fontWeight="800" fontSize="2.5" textAnchor="middle" pointerEvents="none">
              {fichas.filter((id) => nombres[id]).map((id) => {
                const [x, y] = posicion(id);
                const { nombre, yo } = nombres[id];
                // Cerca del borde de abajo el nombre va arriba de la ficha.
                const dy = sy(y) > 92 ? -4.7 : 6.3;
                return (
                  <g key={id} transform={`translate(${sx(x)} ${sy(y)})`}>
                    <text y={dy} fill={yo ? DORADO : '#fff'} stroke="#06261b" strokeWidth="0.7" strokeLinejoin="round" paintOrder="stroke">
                      {yo ? 'Tú' : nombre}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Balón */}
          <g transform={`translate(${sx(balon[0])} ${sy(balon[1])})`}>
            <circle r="1.55" fill="#fff" stroke="#10141a" strokeWidth="0.45" />
            <circle r="0.5" fill="#10141a" />
          </g>

          {/* Las tres opciones de la pregunta de repaso. */}
          {enRepaso && pregunta.opciones.map(({ pos: [x, y] }, i) => {
            const correcta = i === pregunta.correcta;
            const color = !respondida ? DORADO : correcta ? NUESTRO : i === elegida ? RIVAL : '#ffffff';
            const apagada = respondida && !correcta && i !== elegida;
            return (
              <g
                key={i}
                transform={`translate(${sx(x)} ${sy(y)})`}
                onClick={respondida ? undefined : () => setRepaso({ elegida: i })}
                onKeyDown={respondida ? undefined : (e) => {
                  if (e.key !== 'Enter' && e.key !== ' ') return;
                  e.preventDefault();
                  setRepaso({ elegida: i });
                }}
                tabIndex={respondida ? undefined : 0}
                role={respondida ? undefined : 'button'}
                aria-label={respondida ? undefined : `Opción ${'ABC'[i]}`}
                className={respondida ? undefined : 'cursor-pointer'}
                opacity={apagada ? 0.3 : 1}
              >
                <circle r="5.5" fill="transparent" />
                <circle r="3.9" fill={color} fillOpacity="0.18" stroke={color} strokeWidth="0.5" strokeDasharray={respondida ? undefined : '1.2 0.8'}>
                  {!respondida && !sinAnimacion && <animate attributeName="r" values="3.6;4.3;3.6" dur="1.6s" repeatCount="indefinite" />}
                </circle>
                {/* Al responder, la ficha llega a la correcta: ahí queda solo el círculo, para no taparla. */}
                {!(respondida && correcta) && (
                  <text y="1.05" textAnchor="middle" fontSize="3" fontWeight="900" fontFamily="Lexend, system-ui, sans-serif" fill={color}>
                    {'ABC'[i]}
                  </text>
                )}
              </g>
            );
          })}
        </svg>

        {/* Tocar la cancha pausa o sigue, como en cualquier video. */}
        {!terminado && (
          <button
            type="button"
            onClick={alternar}
            aria-label={reproduciendo ? 'Pausar' : 'Reproducir'}
            className="absolute inset-0 rounded-2xl flex items-center justify-center"
          >
            {!reproduciendo && (
              <span className="w-16 h-16 rounded-full bg-black/60 backdrop-blur flex items-center justify-center text-white">
                <Play size={28} fill="currentColor" className="ml-1" />
              </span>
            )}
          </button>
        )}

        {terminado && !enRepaso && (
          <div className="absolute inset-0 rounded-2xl bg-[#10141a]/90 backdrop-blur-sm p-4 flex flex-col justify-center gap-3 overflow-y-auto">
            {final}
            {pregunta && (
              <button
                type="button"
                onClick={empezarRepaso}
                className="flex items-center justify-center gap-2 h-11 rounded-xl text-sm font-bold bg-neon-gold/15 text-[#ffd08b] hover:bg-neon-gold/25 transition-colors"
              >
                <CircleHelp size={16} />
                Pregunta de repaso
              </button>
            )}
            <button
              type="button"
              onClick={reiniciar}
              className="flex items-center justify-center gap-2 h-11 rounded-xl text-sm font-bold bg-white/10 text-white/80 hover:bg-white/15 hover:text-white transition-colors"
            >
              <RotateCcw size={16} />
              Ver de nuevo
            </button>
          </div>
        )}
      </div>

      <div
        className="rounded-2xl bg-surface-low px-4 py-3 min-h-[5.75rem] font-body text-[15px] md:text-base leading-relaxed text-white/90 xl:col-start-2 xl:row-start-1"
        aria-live="polite"
      >
        {!enRepaso && <p>{paso.texto}</p>}
        {enRepaso && !respondida && (
          <>
            <p className="text-white/75">{pregunta.situacion}</p>
            <p className="font-headline font-bold text-white mt-1">{textoPregunta(pregunta.tipo, pregunta.ficha, nombres)}</p>
            <p className="text-sm text-white/55 mt-1">Toca A, B o C en la cancha.</p>
          </>
        )}
        {respondida && (
          <>
            <p className={cn('font-headline font-bold', elegida === pregunta.correcta ? 'text-soccer-green' : 'text-[#f87171]')}>
              {elegida === pregunta.correcta ? '¡Bien!' : `No, era la ${'ABC'[pregunta.correcta]}`}
            </p>
            {elegida !== pregunta.correcta && (
              <p className="mt-1 text-white/75"><b className="text-[#f87171]">{'ABC'[elegida]}:</b> {pregunta.opciones[elegida].porque}</p>
            )}
            <p className="mt-1"><b className="text-soccer-green">{'ABC'[pregunta.correcta]}:</b> {pregunta.opciones[pregunta.correcta].porque}</p>
            <div className="flex gap-2 mt-3">
              <button type="button" onClick={empezarRepaso} className="flex-1 h-10 rounded-xl text-sm font-bold bg-white/5 text-white/75 hover:bg-white/10 hover:text-white transition-colors">
                Otra vez
              </button>
              <button type="button" onClick={() => setRepaso(null)} className="flex-1 h-10 rounded-xl text-sm font-bold bg-soccer-green text-[#003822] hover:brightness-110 transition">
                Listo
              </button>
            </div>
          </>
        )}
      </div>

      <div className="min-w-0 xl:col-start-2">
          <div className="flex gap-1.5 mb-3">
            {leccion.pasos.map((_, i) => {
              const lleno = i < reloj.paso ? 1 : i === reloj.paso ? Math.min(1, reloj.ms / total) : 0;
              return (
                <button key={i} type="button" onClick={() => irA(i)} aria-label={`Ir al paso ${i + 1}`} aria-current={i === reloj.paso ? 'step' : undefined} className="flex-1 py-2 group">
                  <span className="block h-1.5 rounded-full bg-white/10 overflow-hidden group-hover:bg-white/20 transition-colors">
                    <span className="block h-full rounded-full bg-soccer-green" style={{ width: `${lleno * 100}%` }} />
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-center gap-2">
            <BotonControl onClick={reiniciar} etiqueta="Ver desde el principio"><RotateCcw size={18} /></BotonControl>
            <BotonControl onClick={() => irA(reloj.paso - 1)} etiqueta="Paso anterior" deshabilitado={reloj.paso === 0}><SkipBack size={18} /></BotonControl>
            <button
              type="button"
              onClick={alternar}
              aria-label={terminado ? 'Ver de nuevo' : reproduciendo ? 'Pausar' : 'Reproducir'}
              className="w-14 h-14 rounded-full flex items-center justify-center bg-gradient-to-br from-soccer-green to-[#00d68f] text-[#003822] transition active:scale-95 hover:brightness-110"
            >
              {terminado ? <RotateCcw size={22} /> : reproduciendo ? <Pause size={22} fill="currentColor" /> : <Play size={22} fill="currentColor" className="ml-0.5" />}
            </button>
            <BotonControl onClick={() => irA(reloj.paso + 1)} etiqueta="Paso siguiente" deshabilitado={reloj.paso === ultimo}><SkipForward size={18} /></BotonControl>
            <button
              type="button"
              onClick={() => setVelocidad((v) => VELOCIDADES[(VELOCIDADES.indexOf(v) + 1) % VELOCIDADES.length])}
              aria-label={`Velocidad ${velocidad}×. Cambiar`}
              className="w-11 h-11 rounded-full text-xs font-black tabular-nums text-white/70 hover:text-white bg-white/5 hover:bg-white/10 transition-colors"
            >
              {String(velocidad).replace('.', ',')}×
            </button>
            {voz && (
              <BotonControl onClick={alternarVoz} etiqueta={conVoz ? 'Quitar la voz' : 'Escuchar la explicación'}>
                {conVoz ? <Volume2 size={18} /> : <VolumeX size={18} />}
              </BotonControl>
            )}
          </div>

          <div className="flex justify-center gap-4 mt-3 text-[11px] font-semibold text-white/45">
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: NUESTRO }} />Nosotros</span>
            <span className="flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full" style={{ background: RIVAL }} />Rival</span>
            <span className="flex items-center gap-1.5"><span className="w-4 border-t border-dashed border-white/60" />Carrera</span>
            <span className="flex items-center gap-1.5"><span className="w-4 border-t border-white/80" />Pase</span>
          </div>
      </div>

      <div className="min-w-0 space-y-3 xl:col-start-2">{children}</div>
    </div>
  );
}

/** La pregunta con el nombre del jugador real si se conoce, o el del puesto. */
function textoPregunta(tipo: 'mueve' | 'ubica', ficha: string, nombres?: Record<string, NombreFicha>) {
  const real = nombres?.[ficha];
  const puesto = NOMBRE_FICHA[ficha];
  if (real?.yo) return tipo === 'mueve' ? '¿A dónde tienes que ir tú?' : '¿Dónde te paras tú?';
  const quien = real ? `${real.nombre} (${puesto})` : puesto;
  return tipo === 'mueve' ? `¿A dónde tiene que ir ${quien}?` : `¿Dónde se para ${quien}?`;
}

function BotonControl({ onClick, etiqueta, deshabilitado, children }: { onClick: () => void; etiqueta: string; deshabilitado?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={deshabilitado}
      aria-label={etiqueta}
      title={etiqueta}
      className="w-11 h-11 rounded-full flex items-center justify-center text-white/70 hover:text-white bg-white/5 hover:bg-white/10 transition-colors disabled:opacity-30 disabled:pointer-events-none"
    >
      {children}
    </button>
  );
}
