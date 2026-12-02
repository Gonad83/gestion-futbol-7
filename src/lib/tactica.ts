/**
 * Escuela táctica: lecciones animadas de fútbol 7 sobre una pizarra con fichas.
 *
 * Cada lección es una situación inicial y una lista de pasos. Un paso mueve
 * fichas, pasa el balón o resalta algo, y trae el texto que lo explica.
 *
 * Coordenadas: x de 0 (banda izquierda) a 100 (banda derecha); y de 0 (arco
 * rival, arriba) a 100 (arco propio, abajo). Nuestro equipo ataca hacia arriba.
 * Nuestras fichas se llaman por su puesto (AR, DI, DD, VI, MC, VD, DC en el
 * 1-2-3-1; AR, LI, CT, LD, MI, MD, DC en el 1-3-2-1) y las rivales r1…r7.
 */

export type Pos = [number, number];
export type Nivel = 'basico' | 'intermedio' | 'avanzado' | 'posicion' | '1321';

/** Zona de la cancha donde juega alguien; agrupa los puestos de la ficha del jugador. */
export type Puesto = 'arquero' | 'defensa' | 'lateral' | 'medio' | 'banda' | 'delantero';

export interface Paso {
  texto: string;
  /** Fichas que se mueven en este paso y a dónde llegan. */
  mueve?: Record<string, Pos>;
  /** A quién (o a qué punto) va el balón. */
  balon?: string | Pos;
  /** Fichas rodeadas con un anillo. */
  resalta?: string[];
  /** Líneas entre fichas: triángulos, líneas defensivas, opciones de pase. */
  lineas?: [string, string][];
  /** Zonas sombreadas: [x, y, ancho, alto]. */
  zonas?: [number, number, number, number][];
}

export interface Leccion {
  id: string;
  nivel: Nivel;
  titulo: string;
  resumen: string;
  inicio: Record<string, Pos>;
  balon: string | Pos;
  pasos: Paso[];
  claves: string[];
  /** Puestos a los que más les sirve esta lección. Sin lista: es para todo el equipo. */
  puestos?: Puesto[];
  /** Claves de BIBLIOGRAFIA donde se profundiza el tema. */
  fuentes: string[];
}

export interface Estado {
  pos: Record<string, Pos>;
  balon: string | Pos;
}

export const esRival = (id: string) => id.startsWith('r');

/** Estado de la pizarra antes del paso 0 y después de cada paso. */
export function estadosDe(leccion: Leccion): Estado[] {
  const estados: Estado[] = [{ pos: { ...leccion.inicio }, balon: leccion.balon }];
  for (const paso of leccion.pasos) {
    const previo = estados[estados.length - 1];
    estados.push({ pos: { ...previo.pos, ...paso.mueve }, balon: paso.balon ?? previo.balon });
  }
  return estados;
}

/** Dónde se dibuja el balón: en el punto indicado o al pie de quien lo tiene. */
export function posBalon(estado: Estado): Pos {
  if (typeof estado.balon !== 'string') return estado.balon;
  const [x, y] = estado.pos[estado.balon];
  return [Math.min(98, x + 3.4), Math.max(1.5, Math.min(98.5, y + (esRival(estado.balon) ? 2.6 : -2.6)))];
}

/**
 * Cuánto dura un paso: `mov` es el movimiento de las fichas y `total` incluye
 * el tiempo para leer el texto o, si el paso tiene narración, para escucharla.
 */
export function duracionPaso(paso: Paso, vozMs?: number): { mov: number; total: number } {
  const mov = paso.mueve || paso.balon !== undefined ? 1500 : 0;
  const total = vozMs ? Math.max(mov + 1000, vozMs + 700) : mov + 1500 + paso.texto.length * 42;
  return { mov, total };
}

export const NIVELES: { id: Nivel; nombre: string; color: string; bajada: string }[] = [
  { id: 'basico', nombre: 'Básico', color: '#44f3a9', bajada: 'Lo que todo el equipo tiene que saber' },
  { id: 'intermedio', nombre: 'Intermedio', color: '#9acbff', bajada: 'Jugar como equipo con y sin balón' },
  { id: 'avanzado', nombre: 'Avanzado', color: '#ffd08b', bajada: 'Presión, rotaciones y ventajas' },
  { id: 'posicion', nombre: 'Por posición', color: '#c4b5fd', bajada: 'Qué hace cada puesto' },
  { id: '1321', nombre: '1-3-2-1', color: '#f9a8d4', bajada: 'El otro sistema: tres atrás, dos medios y un delantero' },
];

export const PUESTOS: { id: Puesto; nombre: string }[] = [
  { id: 'arquero', nombre: 'Arquero' },
  { id: 'defensa', nombre: 'Defensa central' },
  { id: 'lateral', nombre: 'Lateral' },
  { id: 'medio', nombre: 'Medio centro' },
  { id: 'banda', nombre: 'Volante o extremo' },
  { id: 'delantero', nombre: 'Delantero' },
];

/** Puesto táctico que corresponde a la posición escrita en la ficha del jugador. */
export function puestoDe(posicion: string | null | undefined): Puesto | null {
  const p = (posicion ?? '').toLowerCase();
  if (!p) return null;
  if (p.includes('arquer') || p.includes('porter')) return 'arquero';
  if (p.includes('lateral')) return 'lateral';
  if (p.includes('defens') && !p.includes('medio')) return 'defensa';
  if (p.includes('volante') || p.includes('extremo')) return 'banda';
  if (p.includes('delanter')) return 'delantero';
  if (p.includes('medio') || p.includes('enganche')) return 'medio';
  return null;
}

export type Formacion = '1321' | '1231';
/** La primera es la formación con que juega el equipo: es la que se abre por defecto. */
export const FORMACIONES: { id: Formacion; nombre: string }[] = [
  { id: '1321', nombre: '1-3-2-1' },
  { id: '1231', nombre: '1-2-3-1' },
];

/**
 * Con qué formación se dibuja una lección. Las del 1-3-2-1 son el nivel
 * «1-3-2-1», las de lateral y las que terminan en «-1321»: la versión con tres
 * atrás y dos medios de una lección que también existe en 1-2-3-1.
 */
export function sirveEn(leccion: Leccion, formacion: Formacion): boolean {
  const es1321 = leccion.nivel === '1321' || leccion.id.startsWith('lat-') || leccion.id.endsWith('-1321');
  return es1321 === (formacion === '1321');
}

/** Lecciones que más le sirven a un puesto: primero las propias del puesto, después las de equipo. */
export function leccionesPara(puesto: Puesto, formacion?: Formacion): Leccion[] {
  const utiles = LECCIONES.filter((l) => l.puestos?.includes(puesto) && (!formacion || sirveEn(l, formacion)));
  // 0: escrita para ese puesto; 1: de otro puesto pero también le sirve; 2: de equipo.
  const orden = (l: Leccion) => (l.nivel !== 'posicion' ? 2 : l.puestos?.[0] === puesto ? 0 : 1);
  return [0, 1, 2].flatMap((grupo) => utiles.filter((l) => orden(l) === grupo));
}

/** Lecciones del equipo entero o de un puesto en particular. */
export type Modo = 'equipo' | 'puesto';
export const modoDe = (leccion: Leccion): Modo => (leccion.nivel === 'posicion' ? 'puesto' : 'equipo');

/** Para encontrar rápido una duda: lo básico del sistema, cómo atacar y cómo defender. */
export type Fase = 'basico' | 'atacar' | 'defender';
export const FASES: { id: Fase; nombre: string }[] = [
  { id: 'basico', nombre: 'Lo básico' },
  { id: 'atacar', nombre: 'Atacar' },
  { id: 'defender', nombre: 'Defender' },
];

/** Fase de cada lección, por su id sin el «-1321» de la versión con tres atrás. */
export const FASE_LECCION: Record<string, Fase> = {
  'sistema': 'basico', '1321-sistema': 'basico', '1321-puestos': 'basico', '1321-cambio': 'basico',
  'pos-arquero': 'basico', 'pos-defensas': 'basico', 'pos-bandas': 'basico', 'pos-medio': 'basico', 'pos-delantero': 'basico',

  'amplitud': 'atacar', 'apoyos': 'atacar', 'pared': 'atacar', 'salida': 'atacar', 'tercer-hombre': 'atacar',
  'cambio-orientacion': 'atacar', 'doblar': 'atacar', 'rotaciones': 'atacar', 'atraer': 'atacar',
  'contraataque': 'atacar', 'corner': 'atacar', '1321-salida': 'atacar', '1321-laterales': 'atacar',
  '1321-medios': 'atacar', '1321-contra': 'atacar', 'arq-saque': 'atacar', 'lat-cuando-subir': 'atacar',
  'mc-girar': 'atacar', 'ban-encarar': 'atacar', 'ban-lado-lejano': 'atacar', 'del-area': 'atacar', 'del-pivote': 'atacar',

  'bascular': 'defender', 'cobertura': 'defender', 'relevos': 'defender', 'tras-perdida': 'defender',
  'presion-alta': 'defender', 'inferioridad': 'defender', '1321-defensa': 'defender', '1321-presion': 'defender',
  'arq-mano-a-mano': 'defender', 'def-uno-contra-uno': 'defender', 'def-anticipo': 'defender',
  'lat-segundo-palo': 'defender', 'mc-lineas-pase': 'defender',

  'lat-ofensivo': 'atacar', '1321-perdiendo': 'atacar', '1321-saque-banda': 'atacar',
  'lat-defensivo': 'defender', '1321-ganando': 'defender', '1321-senales-presion': 'defender',
  '1321-corner-contra': 'defender', '1321-repliegue': 'defender', 'del-presion': 'defender',
};
export const faseDe = (leccion: Leccion): Fase => FASE_LECCION[leccion.id.replace(/-1321$/, '')] ?? 'basico';

/**
 * Lecciones de una formación, del equipo o de un puesto, en una fase. En las
 * de un puesto van primero las escritas para él y después las que también le sirven.
 */
export function leccionesDe(formacion: Formacion, modo: Modo, fase: Fase, puesto?: Puesto | null): Leccion[] {
  const lista = LECCIONES.filter((l) => sirveEn(l, formacion) && modoDe(l) === modo && faseDe(l) === fase);
  if (modo === 'equipo') return lista;
  if (!puesto) return [];
  const suyas = lista.filter((l) => l.puestos?.includes(puesto));
  return [...suyas.filter((l) => l.puestos?.[0] === puesto), ...suyas.filter((l) => l.puestos?.[0] !== puesto)];
}

export const BIBLIOGRAFIA: Record<string, { cita: string; aporta: string; url: string }> = {
  wanceulen: {
    cita: 'Wanceulen Moreno, J. F., Wanceulen Moreno, A. y Wanceulen Ferrer, A. (2013). Los sistemas de juego en fútbol 7. Wanceulen Editorial.',
    aporta: 'Los sistemas 1-3-2-1, 1-2-3-1 y 1-3-1-2 y las funciones de cada línea.',
    url: 'https://colectivo.uloyola.es/Record/ELB63357/Description',
  },
  entrenador: {
    cita: 'López Guerrero, J. y Blanco Flores, J. M. (2023). Libro del entrenador de fútbol 7: guía total para empezar desde cero tu táctica.',
    aporta: 'Sistemas de juego y organización del equipo en fútbol 7.',
    url: 'https://www.amazon.es/dp/B0CR8KZDPV',
  },
  arda: {
    cita: 'Ardá, T. y Casal, C. (2003). Metodología de la enseñanza del fútbol. Paidotribo.',
    aporta: 'El 1-2-3-1 como sistema que mejor favorece un juego ofensivo y de toque en fútbol 7.',
    url: 'https://efdeportes.com/efd155/transferencia-del-futbol-7-al-futbol-11.htm',
  },
  futsat: {
    cita: 'Costa, I., Garganta, J., Greco, P. y Mesquita, I. Principios tácticos fundamentales del fútbol (sistema FUT-SAT).',
    aporta: 'Penetración, cobertura ofensiva, movilidad, espacio y unidad; contención, cobertura defensiva, equilibrio y concentración.',
    url: 'https://revistas.udea.edu.co/index.php/educacionfisicaydeporte/article/download/21945/20782967?inline=1',
  },
  ussoccer: {
    cita: 'U.S. Soccer. Player Development Initiatives: formaciones 7v7.',
    aporta: 'El 2-3-1 como forma base y lo que aprende cada puesto.',
    url: 'https://www.ussoccer.com/us-way/player-development/game/formations/u9-u10-7v7',
  },
  coachingmanual: {
    cita: 'The Coaching Manual. Coaching Attacking Principles in a 7v7: Playing Out From The Back.',
    aporta: 'Salida de balón desde el arquero y juego por líneas.',
    url: 'https://aysounited.thecoachingmanual.com/Content/8360',
  },
};

/** 1-2-3-1 en su forma base. */
const BASE: Record<string, Pos> = {
  AR: [50, 93], DI: [32, 78], DD: [68, 78], VI: [14, 58], MC: [50, 62], VD: [86, 58], DC: [50, 34],
};

/** 1-3-2-1 en su forma base: laterales (LI, LD), central (CT) y dos medios (MI, MD). */
const BASE_1321: Record<string, Pos> = {
  AR: [50, 93], LI: [22, 74], CT: [50, 80], LD: [78, 74], MI: [38, 56], MD: [62, 56], DC: [50, 32],
};

/** Las lecciones como se escribieron: solo con las fichas que importan en la jugada. */
const ESCRITAS: Leccion[] = [
  // ───────────────────────────── BÁSICO ─────────────────────────────
  {
    id: 'sistema',
    nivel: 'basico',
    titulo: 'El 1-2-3-1: quién es quién',
    resumen: 'La forma del equipo y los triángulos que la sostienen.',
    inicio: { ...BASE },
    balon: 'AR',
    pasos: [
      { texto: 'Jugamos 1-2-3-1: un arquero, dos defensas, tres volantes y un delantero. Es el sistema más equilibrado del fútbol 7.' },
      { texto: 'Arquero y dos defensas son la base: cuidan el arco y son los primeros en iniciar el juego.', resalta: ['AR', 'DI', 'DD'], lineas: [['AR', 'DI'], ['AR', 'DD'], ['DI', 'DD']] },
      { texto: 'Tres volantes son el motor: el medio centro ordena por dentro y los dos de banda suben y bajan por su carril.', resalta: ['VI', 'MC', 'VD'], lineas: [['VI', 'MC'], ['MC', 'VD']] },
      { texto: 'El delantero es la referencia arriba: fija a los defensas rivales, aguanta el balón y define.', resalta: ['DC'] },
      {
        texto: 'Mira los triángulos: cada jugador tiene siempre dos compañeros cerca. Si mantenemos esta forma, siempre hay un pase fácil.',
        lineas: [['DI', 'VI'], ['VI', 'MC'], ['MC', 'DI'], ['DD', 'VD'], ['VD', 'MC'], ['MC', 'DD'], ['VI', 'DC'], ['DC', 'VD'], ['MC', 'DC']],
      },
    ],
    claves: ['Cada puesto tiene una zona: no vamos todos detrás del balón.', 'La forma del equipo crea triángulos, y los triángulos crean pases.'],
    fuentes: ['wanceulen', 'arda', 'ussoccer'],
  },
  {
    id: 'amplitud',
    nivel: 'basico',
    puestos: ['banda', 'delantero'],
    titulo: 'Amplitud y profundidad',
    resumen: 'Con balón, cancha grande; sin balón, cancha chica.',
    inicio: { AR: [50, 93], DI: [40, 80], DD: [60, 80], VI: [30, 68], MC: [50, 70], VD: [70, 68], DC: [50, 56] },
    balon: 'DI',
    pasos: [
      { texto: 'Recuperamos el balón estando todos juntos. Así de apretados no hay espacio para jugar.' },
      { texto: 'Amplitud: los volantes de banda pisan la raya. Estiran a la defensa rival hacia los costados.', mueve: { VI: [7, 54], VD: [93, 54] }, zonas: [[0, 34, 15, 40], [85, 34, 15, 40]] },
      { texto: 'Profundidad: el delantero se aleja lo más arriba que puede. Ahora el rival tiene que cuidar toda la cancha.', mueve: { DC: [50, 22] }, zonas: [[30, 8, 40, 24]] },
      { texto: 'Los defensas se abren y el medio centro aparece libre por dentro. Cancha grande para atacar.', mueve: { DI: [26, 78], DD: [74, 78], MC: [50, 58] }, lineas: [['DI', 'MC'], ['DD', 'MC'], ['MC', 'VI'], ['MC', 'VD'], ['MC', 'DC']] },
      { texto: 'Regla de oro: con balón, cancha grande. Sin balón, cancha chica.' },
    ],
    claves: ['Los de banda dan el ancho; el delantero da el largo.', 'Abrirse no es alejarse del juego: es crear el espacio para el compañero.'],
    fuentes: ['futsat', 'wanceulen'],
  },
  {
    id: 'apoyos',
    nivel: 'basico',
    puestos: ['medio'],
    titulo: 'Pasar y moverse',
    resumen: 'El que tiene el balón necesita tres opciones de pase.',
    inicio: { ...BASE, VI: [12, 56], VD: [88, 56], r4: [18, 46], r5: [50, 52], r6: [82, 46] },
    balon: 'MC',
    pasos: [
      { texto: 'El medio centro tiene el balón y un rival se le viene encima. Solo, la pierde.', mueve: { r5: [50, 57] }, resalta: ['MC'] },
      { texto: 'Apoyos: un compañero se ofrece por cada lado y otro por detrás. Siempre tres opciones de pase.', mueve: { VI: [26, 62], VD: [74, 62], DI: [38, 75] }, lineas: [['MC', 'VI'], ['MC', 'VD'], ['MC', 'DI']] },
      { texto: 'Pase al libre y a moverse: quien pasa no se queda mirando, busca un espacio nuevo.', balon: 'VD', mueve: { MC: [60, 49] } },
      { texto: 'El balón vuelve a circular y el triángulo se arma otra vez, más arriba.', balon: 'MC', mueve: { VD: [90, 43], DC: [42, 30] }, lineas: [['MC', 'VD'], ['MC', 'DC'], ['VD', 'DC']] },
    ],
    claves: ['Ofrecerse a los lados del rival, nunca escondido detrás de él.', 'Después de pasar, moverse: el pase no termina la jugada.'],
    fuentes: ['futsat', 'entrenador'],
  },
  {
    id: 'pared',
    nivel: 'basico',
    puestos: ['banda', 'delantero'],
    titulo: 'La pared',
    resumen: 'Dos pases para eliminar a un rival.',
    inicio: { ...BASE, VD: [82, 56], DC: [60, 38], MC: [54, 62], r1: [50, 5], r2: [78, 46], r3: [56, 32] },
    balon: 'VD',
    pasos: [
      { texto: 'El volante encara a su marcador. El uno contra uno es difícil: mejor usar a un compañero.' },
      { texto: 'Pase firme al delantero, que se acerca a recibir.', mueve: { DC: [66, 44] }, balon: 'DC' },
      { texto: 'Y sin parar, corre a la espalda del defensa.', mueve: { VD: [89, 38], r2: [76, 44] } },
      { texto: 'El delantero devuelve de primera al espacio. Eso es la pared: dos pases y un rival eliminado.', balon: 'VD', mueve: { VD: [87, 30] } },
      { texto: 'El volante queda de frente al arco para centrar o tirar.', mueve: { VD: [74, 18], DC: [54, 16], r3: [60, 20] } },
    ],
    claves: ['Pasar y correr al espacio en el mismo movimiento.', 'El que hace de pared juega de primera.'],
    fuentes: ['futsat', 'entrenador'],
  },
  {
    id: 'bascular',
    nivel: 'basico',
    puestos: ['defensa', 'lateral', 'medio', 'banda'],
    titulo: 'Defender juntos: bascular',
    resumen: 'El bloque compacto se desliza hacia el lado del balón.',
    inicio: {
      AR: [50, 93], DI: [40, 78], DD: [60, 78], VI: [26, 64], MC: [50, 66], VD: [74, 64], DC: [50, 52],
      r1: [50, 7], r2: [36, 32], r3: [64, 32], r4: [12, 48], r5: [50, 42], r6: [88, 48], r7: [50, 72],
    },
    balon: 'r5',
    pasos: [
      { texto: 'Sin balón nos juntamos: líneas cerca una de otra y sin huecos por dentro. El rival puede tener la pelota lejos del arco.', zonas: [[22, 48, 56, 34]] },
      {
        texto: 'El balón va a una banda y todo el equipo se desliza hacia ese lado, como atados por una cuerda. Eso es bascular.',
        balon: 'r4',
        mueve: { VI: [16, 58], MC: [38, 64], VD: [60, 62], DI: [30, 76], DD: [50, 78], DC: [38, 51], AR: [46, 93] },
      },
      { texto: 'El lado lejano se deja libre a propósito: un pase largo hasta allá nos da tiempo de llegar.', resalta: ['r6'], zonas: [[72, 36, 28, 32]] },
      {
        texto: 'Cambian de lado y volvemos a deslizarnos todos juntos hacia la otra banda.',
        balon: 'r6',
        mueve: { VD: [84, 58], MC: [62, 64], VI: [40, 62], DD: [70, 76], DI: [50, 78], DC: [62, 51], AR: [54, 93] },
      },
      { texto: 'Se mueve el equipo entero, no un jugador solo. Si uno se queda, aparece el hueco.' },
    ],
    claves: ['Cerca del balón apretamos; lejos del balón cerramos hacia adentro.', 'Primero se protege el centro: por ahí están los goles.'],
    fuentes: ['futsat', 'wanceulen'],
  },
  {
    id: 'cobertura',
    nivel: 'basico',
    puestos: ['defensa', 'lateral', 'medio'],
    titulo: 'Presión, cobertura y permuta',
    resumen: 'Uno sale, otro cubre, y si lo pasan se cambian los puestos.',
    inicio: { AR: [48, 93], DI: [32, 76], DD: [56, 78], VI: [24, 62], MC: [44, 64], VD: [70, 62], DC: [50, 48], r4: [20, 50], r7: [48, 70] },
    balon: 'r4',
    pasos: [
      { texto: 'El rival avanza por nuestra banda. ¿Quién sale?', resalta: ['r4'] },
      { texto: 'Presión: el más cercano sale a taparlo, de lado, llevándolo hacia la raya. No se tira al suelo.', mueve: { VI: [22, 56] }, resalta: ['VI'] },
      { texto: 'Cobertura: un compañero se ubica detrás, en diagonal, por si lo pasan.', mueve: { DI: [27, 68] }, lineas: [['VI', 'DI']], resalta: ['DI'] },
      { texto: 'El rival supera al primero…', mueve: { r4: [15, 60] } },
      { texto: '…la cobertura sale a presionar y el superado corre a ocupar su lugar atrás. Eso es la permuta.', mueve: { DI: [19, 65], VI: [30, 74] }, resalta: ['DI', 'VI'] },
      { texto: 'El resto cierra hacia adentro para mantener el equilibrio: nadie queda solo contra dos.', mueve: { DD: [48, 78], MC: [38, 68], VD: [60, 64] } },
    ],
    claves: ['Nunca salen dos al mismo rival.', 'El superado no reclama ni camina: corre a cubrir a quien lo cubrió.'],
    fuentes: ['futsat'],
  },

  // ─────────────────────────── INTERMEDIO ───────────────────────────
  {
    id: 'salida',
    nivel: 'intermedio',
    puestos: ['arquero', 'defensa', 'lateral', 'medio'],
    titulo: 'Salida de balón',
    resumen: 'Salir jugando desde el arquero con superioridad.',
    inicio: {
      AR: [50, 93], DI: [38, 80], DD: [62, 80], VI: [16, 60], MC: [50, 66], VD: [86, 60], DC: [50, 34],
      r1: [50, 5], r2: [38, 28], r3: [62, 28], r4: [22, 54], r5: [50, 56], r6: [70, 54], r7: [50, 76],
    },
    balon: 'AR',
    pasos: [
      { texto: 'Saque de arco. El rival deja un delantero arriba para presionar.', resalta: ['r7'] },
      { texto: 'Los defensas se abren a los costados y el medio centro se muestra por dentro. Con el arquero somos cuatro contra uno.', mueve: { DI: [14, 84], DD: [86, 84], MC: [50, 70] }, lineas: [['AR', 'DI'], ['AR', 'DD'], ['AR', 'MC']] },
      { texto: 'El arquero juega al defensa libre. El delantero rival salta a presionarlo.', balon: 'DI', mueve: { r7: [26, 80] } },
      { texto: 'Detrás del que presiona siempre queda alguien libre: pase por dentro al medio centro.', balon: 'MC', mueve: { MC: [44, 70] } },
      { texto: 'El medio centro gira y abre al volante de la banda contraria, que ya ganó altura. Primera línea superada.', balon: 'VD', mueve: { VD: [88, 48], DC: [54, 28] } },
      { texto: 'Si el rival presiona con muchos, balón largo al delantero y a ganar el rebote. Salir jugando es una opción, no una obligación.' },
    ],
    claves: ['Abrirse antes de que el arquero tenga el balón, no después.', 'Recibir perfilado: de lado, viendo la cancha.', 'Si no hay pase claro, largo y a pelear la segunda pelota.'],
    fuentes: ['coachingmanual', 'ussoccer'],
  },
  {
    id: 'tercer-hombre',
    nivel: 'intermedio',
    puestos: ['medio', 'delantero'],
    titulo: 'El tercer hombre',
    resumen: 'Usar a un compañero para llegar al que está marcado.',
    inicio: {
      AR: [50, 93], DI: [32, 78], DD: [66, 74], VI: [14, 50], MC: [50, 60], VD: [86, 54], DC: [52, 36],
      r1: [50, 5], r2: [30, 30], r3: [54, 30], r4: [20, 44], r5: [50, 55], r6: [80, 48], r7: [44, 70],
    },
    balon: 'DD',
    pasos: [
      { texto: 'El medio centro está marcado de cerca: el pase directo a él es peligroso.', resalta: ['MC', 'r5'] },
      { texto: 'Pase al delantero, que baja a recibir de espaldas y se lleva la atención.', mueve: { DC: [56, 46], r3: [58, 40], r5: [54, 52] }, balon: 'DC' },
      { texto: 'El delantero deja de primera para el medio centro, que llega de frente. Él es el tercer hombre.', mueve: { MC: [42, 54] }, balon: 'MC' },
      { texto: 'De frente y sin marca, filtra al volante que rompe por el hueco que dejó el defensa.', mueve: { VI: [28, 24] }, balon: 'VI' },
      { texto: 'La idea: si no puedes dársela a quien quieres, usa a otro para llegar a él.' },
    ],
    claves: ['El que recibe de espaldas juega fácil y de cara.', 'El tercer hombre se mueve antes del primer pase, no después.'],
    fuentes: ['futsat', 'coachingmanual'],
  },
  {
    id: 'cambio-orientacion',
    nivel: 'intermedio',
    puestos: ['medio', 'banda'],
    titulo: 'Cambio de orientación',
    resumen: 'Atacar por el lado donde hay menos rivales.',
    inicio: {
      AR: [50, 93], DI: [28, 66], DD: [64, 70], VI: [12, 46], MC: [42, 56], VD: [90, 50], DC: [40, 28],
      r1: [50, 5], r2: [24, 34], r3: [46, 26], r4: [14, 40], r5: [32, 48], r6: [58, 44], r7: [46, 72],
    },
    balon: 'VI',
    pasos: [
      { texto: 'Atacamos por la izquierda y el rival junta a casi todos en ese lado.', zonas: [[2, 22, 46, 32]] },
      { texto: 'No hay que forzar: pase atrás de seguridad al defensa.', balon: 'DI' },
      { texto: 'Rápido al medio centro, que se perfila mirando hacia el otro lado.', balon: 'MC', mueve: { MC: [48, 58] } },
      { texto: 'Cambio de orientación: pase largo al volante que esperaba abierto en la banda contraria.', balon: 'VD', mueve: { VD: [90, 40] }, zonas: [[70, 18, 28, 40]] },
      { texto: 'El rival tiene que correr toda la cancha y nosotros atacamos con ventaja. El balón viaja más rápido que cualquier jugador.', mueve: { VD: [84, 24], DC: [54, 18], r6: [74, 34], r3: [58, 24] } },
    ],
    claves: ['El volante del lado contrario se queda abierto aunque no le llegue el balón.', 'Pocos toques: cada toque de más le da tiempo al rival de llegar.'],
    fuentes: ['futsat', 'wanceulen'],
  },
  {
    id: 'doblar',
    nivel: 'intermedio',
    puestos: ['banda', 'lateral'],
    titulo: 'Dos contra uno por banda',
    resumen: 'El defensa dobla por fuera para crear superioridad.',
    inicio: {
      AR: [50, 93], DI: [34, 74], DD: [72, 66], VI: [16, 46], MC: [54, 56], VD: [80, 50], DC: [52, 28],
      r1: [50, 5], r2: [40, 24], r3: [56, 22], r5: [46, 46], r6: [80, 40],
    },
    balon: 'VD',
    pasos: [
      { texto: 'Volante contra su marcador: uno contra uno.' },
      { texto: 'El defensa pasa por fuera a toda velocidad: eso es doblar. Ahora somos dos contra uno.', mueve: { DD: [93, 46] }, resalta: ['DD'] },
      { texto: 'El volante conduce hacia adentro y se lleva al defensor con él.', mueve: { VD: [72, 44], r6: [77, 39] } },
      { texto: 'Pase al que dobló, libre por la banda.', mueve: { DD: [93, 30] }, balon: 'DD' },
      { texto: 'Llega al fondo mientras el delantero y el volante entran al área.', mueve: { DD: [88, 14], DC: [56, 12], VD: [64, 22], r3: [61, 8] } },
      { texto: 'Pase atrás para el que llega de frente. Y ojo: el medio centro se quedó cubriendo el hueco del defensa que subió.', balon: 'VD', mueve: { MC: [66, 60] }, resalta: ['MC'] },
    ],
    claves: ['El que conduce elige: si el rival lo sigue, pasa; si se va con el otro, encara.', 'Cuando un defensa sube, alguien se queda.'],
    fuentes: ['futsat', 'entrenador'],
  },
  {
    id: 'relevos',
    nivel: 'intermedio',
    puestos: ['defensa', 'lateral', 'medio'],
    titulo: 'Relevos y vigilancias',
    resumen: 'Si uno sube, otro ocupa su lugar.',
    inicio: {
      AR: [50, 93], DI: [32, 70], DD: [70, 66], VI: [12, 48], MC: [50, 54], VD: [88, 46], DC: [50, 26],
      r4: [26, 42], r5: [56, 42], r7: [44, 62],
    },
    balon: 'DD',
    pasos: [
      { texto: 'El defensa derecho tiene espacio por delante para subir con el balón.' },
      { texto: 'Sube al ataque. Detrás suyo queda un hueco.', mueve: { DD: [78, 44], VD: [88, 30] }, zonas: [[56, 58, 38, 24]] },
      { texto: 'Relevo: el medio centro baja a ocupar ese puesto. Nadie tiene que avisar: si uno sube, otro baja.', mueve: { MC: [64, 66] }, resalta: ['MC'] },
      { texto: 'El volante del lado contrario cierra hacia adentro para tapar el medio.', mueve: { VI: [36, 52] }, resalta: ['VI'] },
      { texto: 'Vigilancia: el otro defensa y el que relevó marcan de cerca al delantero rival aunque estemos atacando. Si perdemos el balón, ya estamos ordenados.', mueve: { DI: [40, 67] }, lineas: [['DI', 'MC']], resalta: ['r7'] },
      { texto: 'Cuando la jugada termina, cada uno vuelve a su puesto.' },
    ],
    claves: ['El relevo lo hace el más cercano al hueco, sin esperar orden.', 'Atacamos con cinco, pero siempre quedan dos mirando al delantero rival.'],
    fuentes: ['futsat', 'wanceulen'],
  },
  {
    id: 'tras-perdida',
    nivel: 'intermedio',
    puestos: ['medio', 'delantero', 'banda'],
    titulo: 'Tras la pérdida: 5 segundos',
    resumen: 'Presionar de inmediato o replegar todos juntos.',
    inicio: {
      AR: [50, 86], DI: [38, 64], DD: [68, 58], VI: [24, 36], MC: [56, 44], VD: [78, 32], DC: [54, 22],
      r1: [50, 5], r2: [73, 27], r3: [52, 16], r4: [16, 30], r5: [46, 36], r6: [86, 46], r7: [50, 54],
    },
    balon: 'VD',
    pasos: [
      { texto: 'Perdemos el balón arriba. Los próximos segundos deciden todo.', balon: 'r2' },
      { texto: 'Regla de los 5 segundos: los tres más cercanos presionan de inmediato. El rival recién la recuperó y todavía está desordenado.', mueve: { VD: [77, 31], DC: [65, 22], MC: [63, 34] }, lineas: [['VD', 'DC'], ['DC', 'MC'], ['MC', 'VD']] },
      { texto: 'Los de atrás achican hacia adelante y se pegan a los que pueden recibir.', mueve: { DD: [80, 49], DI: [46, 58], VI: [38, 36] } },
      { texto: 'Si el rival logra salir de la presión, no seguimos corriendo detrás del balón…', balon: 'r4' },
      {
        texto: '…repliegue: todos corren hacia el propio arco y por dentro. Primero se cierra el centro, y otra vez bloque compacto.',
        mueve: { VI: [24, 62], MC: [50, 66], VD: [74, 62], DC: [50, 48], DI: [40, 78], DD: [60, 78], AR: [50, 93], r4: [16, 44] },
      },
    ],
    claves: ['Presiona el que la perdió y los dos más cercanos; el resto se ordena.', 'Se repliega corriendo, no trotando: el que llega tarde deja al equipo con uno menos.'],
    fuentes: ['futsat'],
  },

  // ──────────────────────────── AVANZADO ────────────────────────────
  {
    id: 'presion-alta',
    nivel: 'avanzado',
    puestos: ['delantero', 'banda', 'medio'],
    titulo: 'Presión alta al saque de arco',
    resumen: 'Dejar un pase libre a propósito y saltar todos a la vez.',
    inicio: {
      AR: [50, 88], DI: [40, 64], DD: [60, 64], VI: [24, 40], MC: [50, 44], VD: [76, 40], DC: [50, 24],
      r1: [50, 6], r2: [22, 14], r3: [78, 14], r4: [10, 36], r5: [50, 30], r6: [90, 36], r7: [50, 58],
    },
    balon: 'r1',
    pasos: [
      { texto: 'Saque de arco rival. Los esperamos armados y dejamos libre a un defensa a propósito: es la trampa.', resalta: ['r2'] },
      { texto: 'Gatillo: apenas el arquero pasa, salimos. El delantero corre en curva tapando la vuelta hacia el otro lado.', balon: 'r2', mueve: { DC: [36, 13] } },
      { texto: 'El volante de ese lado salta a su marca y el medio centro se pega al medio rival. Todas las salidas cortas quedan tapadas.', mueve: { VI: [15, 31], MC: [45, 34] } },
      { texto: 'El equipo entero acompaña: defensas a mitad de cancha y arquero adelantado. Si uno no sube, la presión se rompe.', mueve: { VD: [64, 36], DI: [32, 52], DD: [54, 54], AR: [50, 76] } },
      { texto: 'Al rival le queda la raya o reventarla. Otros gatillos para saltar: pase atrás, mal control, jugador de espaldas.', zonas: [[2, 4, 34, 38]] },
      { texto: 'Pase forzado y robo. Recuperar cerca del arco rival es la mejor jugada de ataque que existe.', balon: 'VI' },
    ],
    claves: ['Se presiona en equipo o no se presiona.', 'El delantero no corre al balón: corre a cerrar un lado.', 'Presión alta cuesta piernas: se hace por momentos, no todo el partido.'],
    fuentes: ['futsat', 'coachingmanual'],
  },
  {
    id: 'rotaciones',
    nivel: 'avanzado',
    puestos: ['banda', 'delantero'],
    titulo: 'Rotaciones: uno sale, otro entra',
    resumen: 'El delantero arrastra a su marca y un volante ataca el hueco.',
    inicio: {
      AR: [50, 93], DI: [32, 76], DD: [68, 76], VI: [14, 48], MC: [50, 58], VD: [86, 48], DC: [54, 30],
      r1: [50, 5], r2: [36, 24], r3: [56, 25], r4: [20, 42], r5: [42, 50], r6: [80, 42],
    },
    balon: 'MC',
    pasos: [
      { texto: 'El delantero tiene a un defensa encima. Si se queda quieto, no la toca.', resalta: ['DC', 'r3'] },
      { texto: 'Baja a pedirla al pie y arrastra a su marcador. Deja un hueco a su espalda.', mueve: { DC: [53, 44], r3: [55, 38] }, zonas: [[44, 10, 32, 20]] },
      { texto: 'El volante derecho ataca ese hueco en diagonal, a la espalda de todos.', mueve: { VD: [66, 24] } },
      { texto: 'Pase filtrado del medio centro al espacio.', balon: 'VD', mueve: { VD: [60, 15] } },
      { texto: 'Y la rotación se completa: el delantero ocupa la banda que quedó vacía. Cambian los puestos, pero la forma del equipo se mantiene.', mueve: { DC: [88, 47] } },
    ],
    claves: ['Un movimiento es para recibir; el otro es para que reciba un compañero.', 'Todo puesto que queda vacío lo ocupa alguien.'],
    fuentes: ['futsat', 'wanceulen'],
  },
  {
    id: 'atraer',
    nivel: 'avanzado',
    puestos: ['defensa'],
    titulo: 'Atraer para liberar',
    resumen: 'Juntar rivales por dentro para salir por fuera.',
    inicio: {
      AR: [50, 93], DI: [30, 72], DD: [70, 72], VI: [10, 50], MC: [50, 60], VD: [90, 50], DC: [50, 30],
      r1: [50, 5], r2: [38, 24], r3: [60, 24], r4: [24, 50], r5: [50, 48], r6: [76, 50], r7: [56, 70],
    },
    balon: 'DI',
    pasos: [
      { texto: 'El rival nos espera ordenado en bloque. Así no hay huecos: hay que moverlo.' },
      { texto: 'Pase corto por dentro al medio centro y el rival se cierra sobre él.', balon: 'MC', mueve: { r4: [36, 54], r6: [64, 54], r5: [50, 54] } },
      { texto: 'Devuelve de cara. No fue un pase inútil: ya juntamos rivales en el centro.', balon: 'DD' },
      { texto: 'Y ahora sí, afuera: el volante quedó solo en la banda.', balon: 'VD', mueve: { VD: [90, 42] } },
      { texto: 'Atraer para liberar: llevar el balón a un lado para atacar por el otro. Paciencia con el balón, velocidad al encontrar el hueco.', mueve: { VD: [84, 26], DC: [54, 18], r6: [76, 40] } },
    ],
    claves: ['Un pase atrás o al medio también hace avanzar al equipo.', 'Ocupar los tres carriles a distintas alturas: nadie en la misma línea de pase.'],
    fuentes: ['arda', 'futsat'],
  },
  {
    id: 'contraataque',
    nivel: 'avanzado',
    puestos: ['delantero', 'banda'],
    titulo: 'Contraataque',
    resumen: 'Robar y llegar al arco en pocos pases.',
    inicio: {
      AR: [50, 93], DI: [40, 80], DD: [60, 80], VI: [26, 68], MC: [46, 70], VD: [74, 68], DC: [50, 52],
      r1: [50, 8], r2: [36, 42], r3: [62, 42], r4: [14, 58], r5: [52, 62], r6: [84, 58], r7: [52, 76],
    },
    balon: 'r4',
    pasos: [
      { texto: 'El rival ataca con casi todos. Detrás de ellos hay mucho espacio.', zonas: [[10, 12, 80, 28]] },
      { texto: 'El medio centro corta el pase hacia adentro.', balon: 'MC', mueve: { MC: [38, 64] } },
      { texto: 'El primer pase siempre es hacia adelante: al delantero, que la aguanta de espaldas.', balon: 'DC', mueve: { VI: [18, 53], VD: [84, 52] } },
      { texto: 'Los volantes salen disparados por las bandas y el delantero descarga hacia el que va lanzado.', balon: 'VD', mueve: { VD: [84, 32], VI: [18, 34], DC: [52, 40] } },
      { texto: 'Tres contra dos: conducir hacia un defensa y obligarlo a decidir.', mueve: { VD: [72, 20], r3: [68, 24], DC: [50, 20], VI: [30, 18], r2: [44, 22] } },
      { texto: 'Pase al libre y definición. Menos de diez segundos, pocos toques. Los defensas no subieron: se quedaron vigilando.', balon: 'VI', resalta: ['DI', 'DD'] },
    ],
    claves: ['El primer pase tras recuperar va hacia adelante.', 'Se corre por carriles distintos: uno por cada banda y uno por el medio.'],
    fuentes: ['futsat', 'entrenador'],
  },
  {
    id: 'inferioridad',
    nivel: 'avanzado',
    puestos: ['arquero', 'defensa', 'lateral'],
    titulo: 'Defender con uno menos',
    resumen: 'Temporizar hasta que lleguen los compañeros.',
    inicio: {
      AR: [50, 93], DI: [40, 68], DD: [60, 68], MC: [52, 34], VI: [20, 30], VD: [80, 30], DC: [50, 16],
      r4: [24, 46], r5: [50, 50], r6: [76, 46],
    },
    balon: 'r5',
    pasos: [
      { texto: 'Nos pillan mal parados: tres rivales contra nuestros dos defensas.' },
      { texto: 'No salir a quitar: retroceder juntos y por dentro, protegiendo el centro. Eso es temporizar.', mueve: { r5: [50, 60], r4: [22, 56], r6: [78, 56], DI: [42, 77], DD: [58, 77] }, lineas: [['DI', 'DD']] },
      { texto: 'Cada segundo que ganamos, los compañeros vuelven corriendo.', mueve: { MC: [50, 52], VI: [26, 50], VD: [76, 48] } },
      { texto: 'Les regalamos el pase a la banda: desde ahí el ángulo de tiro es peor.', balon: 'r6', mueve: { r6: [84, 66], DD: [72, 76], DI: [52, 79], AR: [55, 92] } },
      { texto: 'Llegó la ayuda: volvemos a ser más, y recién ahora se presiona.', mueve: { VD: [82, 60], MC: [56, 68], VI: [38, 66] } },
    ],
    claves: ['Con uno menos no se va al balón: se gana tiempo.', 'El que temporiza retrocede de lado, nunca de espaldas ni parado de frente.'],
    fuentes: ['futsat'],
  },
  {
    id: 'corner',
    nivel: 'avanzado',
    puestos: ['delantero', 'defensa'],
    titulo: 'Córner a favor',
    resumen: 'Cada uno con su zona y un movimiento para soltarse.',
    inicio: {
      AR: [50, 86], DI: [50, 54], DD: [64, 28], VI: [36, 17], MC: [48, 24], DC: [58, 12], VD: [94, 5],
      r1: [50, 4], r2: [46, 9], r3: [59, 7], r4: [41, 13], r5: [50, 18], r6: [66, 16], r7: [50, 40],
    },
    balon: 'VD',
    pasos: [
      { texto: 'Córner a favor. Cada uno sabe su zona antes de que salga el centro.' },
      { texto: 'Movimientos cruzados para soltarse de la marca: uno al primer palo, otro al segundo y otro al punto penal.', mueve: { DC: [64, 7], VI: [40, 6], MC: [51, 13], r3: [59, 4], r4: [36, 10] } },
      { texto: 'Uno queda en la frontal para el rebote y otro atrás, vigilando al delantero rival.', resalta: ['DD', 'DI'], lineas: [['DI', 'r7']] },
      { texto: 'Centro al punto penal, al que llega en carrera.', balon: 'MC' },
      { texto: 'En contra es lo mismo al revés: cada uno con su marca, uno en el primer palo y el delantero arriba para la contra.' },
    ],
    claves: ['Se ataca el balón en carrera, no esperándolo parado.', 'Nunca todos al área: uno al rebote y uno de seguro atrás.'],
    fuentes: ['entrenador'],
  },

  // ────────────────────────── POR POSICIÓN ──────────────────────────
  {
    id: 'pos-arquero',
    nivel: 'posicion',
    puestos: ['arquero'],
    titulo: 'Arquero',
    resumen: 'El primero que ataca y el último que defiende.',
    inicio: { ...BASE, r4: [14, 34], r7: [50, 48] },
    balon: 'MC',
    pasos: [
      { texto: 'Arquero: eres el primero que ataca y el último que defiende.', resalta: ['AR'] },
      {
        texto: 'Cuando el equipo sube, tú también: adelantado, al borde del área, listo para cortar las pelotas largas.',
        mueve: { DI: [32, 60], DD: [68, 60], MC: [50, 44], VI: [14, 40], VD: [86, 40], DC: [50, 22], AR: [50, 80], r7: [50, 54], r4: [16, 48] },
        resalta: ['AR'],
      },
      {
        texto: 'Balón en una banda: te mueves hacia ese palo, siempre en la línea entre el balón y el centro del arco.',
        balon: 'r4',
        mueve: { r4: [12, 70], DI: [24, 76], DD: [52, 80], MC: [38, 68], VI: [20, 62], VD: [66, 64], DC: [46, 48], AR: [43, 92], r7: [46, 74] },
      },
      {
        texto: 'Con el balón en tus pies eres un jugador más: te ofreces detrás de los defensas para que siempre tengan un pase atrás.',
        balon: 'DI',
        mueve: { DI: [16, 82], DD: [82, 82], AR: [50, 90], r4: [14, 60], r7: [36, 74] },
        lineas: [['DI', 'AR'], ['AR', 'DD']],
      },
      { texto: 'Y habla: tú ves toda la cancha. «Solo», «te vienen», «salimos». Un arquero callado es medio arquero.' },
    ],
    claves: ['Posición según el balón: ni clavado en la línea ni regalado.', 'Saque rápido al compañero libre cuando el rival está desordenado.'],
    fuentes: ['coachingmanual', 'ussoccer'],
  },
  {
    id: 'pos-defensas',
    nivel: 'posicion',
    puestos: ['defensa', 'lateral'],
    titulo: 'Defensas',
    resumen: 'Trabajan en pareja: uno sale y el otro cubre.',
    inicio: { ...BASE, DI: [40, 74], DD: [60, 74], r5: [50, 46], r7: [44, 65] },
    balon: 'r5',
    pasos: [
      { texto: 'Defensas: son dos, así que trabajan en pareja.', resalta: ['DI', 'DD'], lineas: [['DI', 'DD']] },
      { texto: 'Uno sale al delantero y el otro queda un paso atrás, cubriendo. Nunca los dos en línea contra un solo rival.', balon: 'r7', mueve: { DI: [45, 70], DD: [56, 78] }, lineas: [['DI', 'DD']] },
      { texto: 'El que marca se pone de lado, entre el rival y el arco, mirando balón y marca a la vez. Aguanta: no se tira.', resalta: ['DI'] },
      { texto: 'Con balón se abren a los costados para iniciar el juego. El pase seguro es al arquero o al medio centro.', balon: 'DI', mueve: { DI: [18, 80], DD: [82, 80], r7: [48, 68] }, lineas: [['DI', 'AR'], ['DI', 'MC']] },
      {
        texto: 'Cuando el equipo avanza, los defensas suben hasta mitad de cancha para que el equipo quede corto. Y si uno se suma al ataque, el otro se queda.',
        mueve: { DI: [30, 56], DD: [66, 58], AR: [50, 82], MC: [50, 44], VI: [14, 38], VD: [86, 38], DC: [50, 20], r7: [48, 52], r5: [46, 34] },
      },
    ],
    claves: ['Primero cuidar el centro; a la banda se sale después.', 'Ante la duda, juega simple: un defensa no regatea en su área.'],
    fuentes: ['wanceulen', 'ussoccer'],
  },
  {
    id: 'pos-bandas',
    nivel: 'posicion',
    puestos: ['banda'],
    titulo: 'Volantes de banda',
    resumen: 'Extremos al atacar, laterales al defender.',
    inicio: { ...BASE, r4: [18, 46], r6: [80, 48] },
    balon: 'MC',
    pasos: [
      { texto: 'Volantes de banda: el puesto que más corre. Extremos cuando atacamos, laterales cuando defendemos.', resalta: ['VI', 'VD'] },
      { texto: 'Con balón del equipo: pegado a la raya y arriba, para dar amplitud.', mueve: { VI: [6, 42], VD: [94, 42] } },
      { texto: 'Balón en la banda contraria: cierras hacia adentro y llegas al segundo palo.', balon: 'VD', mueve: { VD: [90, 24], VI: [38, 18], DC: [56, 16] }, resalta: ['VI'] },
      {
        texto: 'Perdemos el balón: vuelves hasta quedar en línea con los defensas. Formamos línea de cuatro atrás.',
        balon: 'r6',
        mueve: { VI: [12, 72], VD: [88, 72], DI: [38, 78], DD: [62, 78], MC: [50, 66], DC: [50, 50], r6: [80, 54], r4: [18, 56] },
        lineas: [['VI', 'DI'], ['DI', 'DD'], ['DD', 'VD']],
      },
      { texto: 'Dosifica: si subió el de la otra banda, tú guardas un poco. Y pide el cambio cuando ya no puedas volver.' },
    ],
    claves: ['Recibir abierto y perfilado hacia el arco rival.', 'La vuelta es parte del puesto: banda que no vuelve, banda por donde nos atacan.'],
    fuentes: ['wanceulen', 'ussoccer'],
  },
  {
    id: 'pos-medio',
    nivel: 'posicion',
    puestos: ['medio'],
    titulo: 'Medio centro',
    resumen: 'El que ordena: siempre ofrecido y siempre equilibrando.',
    inicio: { ...BASE, r5: [50, 50], r6: [80, 48] },
    balon: 'DI',
    pasos: [
      { texto: 'Medio centro: el cerebro del equipo. Casi todos los balones pasan por ti.', resalta: ['MC'] },
      { texto: 'Te ofreces siempre cerca del balón, en un lugar donde te puedan ver y pasar.', mueve: { MC: [38, 67] }, lineas: [['DI', 'MC']] },
      { texto: 'Antes de recibir, mira por encima del hombro. Recibe de lado para poder jugar hacia los dos costados.', balon: 'MC' },
      { texto: 'Juega simple, a dos toques, y cambia el juego hacia el lado con menos rivales. Después acompaña la jugada.', balon: 'VD', mueve: { MC: [58, 58] } },
      { texto: 'Sin balón eres el escudo de los defensas: no te vas detrás de la pelota, cuidas el centro. Y eres el primero en hacer los relevos.', balon: 'r6', mueve: { MC: [52, 68] }, zonas: [[34, 58, 34, 20]] },
    ],
    claves: ['Mirar antes de recibir.', 'Si el medio centro se va de su zona, el equipo se parte en dos.'],
    fuentes: ['arda', 'wanceulen'],
  },
  {
    id: 'pos-delantero',
    nivel: 'posicion',
    puestos: ['delantero'],
    titulo: 'Delantero',
    resumen: 'Tus movimientos abren espacios para todos.',
    inicio: { ...BASE, DC: [50, 30], r1: [50, 5], r2: [40, 24], r3: [60, 24] },
    balon: 'MC',
    pasos: [
      { texto: 'Delantero: juegas solo arriba, así que cada movimiento tuyo abre espacios para los demás.', resalta: ['DC'] },
      { texto: 'Desmarque de apoyo: bajas a recibir al pie, de espaldas, protegiendo el balón con el cuerpo.', mueve: { DC: [50, 44], r2: [46, 38] }, balon: 'DC' },
      { texto: 'Devuelves de cara y vuelves a pararte entre los dos defensas. Eso es fijar: ninguno puede salir a ayudar a otro lado.', balon: 'MC', mueve: { DC: [50, 27], r2: [42, 24] }, lineas: [['r2', 'r3']] },
      { texto: 'Desmarque de ruptura: amagas a bajar y picas a la espalda del defensa para recibir de frente al arco.', mueve: { DC: [58, 13] }, balon: 'DC' },
      { texto: 'Sin balón eres el primer defensor: no persigues a todos, orientas la salida rival hacia un solo lado.' },
    ],
    claves: ['Alternar apoyo y ruptura: si siempre haces lo mismo, te leen.', 'De espaldas, juega fácil; de frente, encara.'],
    fuentes: ['wanceulen', 'futsat'],
  },
  {
    id: 'arq-mano-a-mano',
    nivel: 'posicion',
    puestos: ['arquero'],
    titulo: 'Arquero: el mano a mano',
    resumen: 'Achicar, frenar y aguantar parado.',
    inicio: { AR: [50, 93], DI: [34, 74], DD: [64, 72], r5: [50, 40], r7: [56, 56] },
    balon: 'r5',
    pasos: [
      { texto: 'Pase a la espalda de los defensas: el delantero rival se va solo contra ti.', balon: 'r7', mueve: { r7: [54, 70], DI: [40, 76], DD: [62, 74] }, resalta: ['r7'] },
      { texto: 'No esperes en la línea. Sal a achicar: cada paso que avanzas le tapa más arco.', mueve: { AR: [51, 84], r7: [53, 74] }, resalta: ['AR'] },
      { texto: 'Frena cuando él va a patear: quieto, en puntas de pie, brazos abiertos y el cuerpo grande.', resalta: ['AR'] },
      { texto: 'No te tires primero. Aguanta parado y oblígalo a decidir: el que duda es él.', mueve: { r7: [47, 76], AR: [49, 84] } },
      { texto: 'Así los defensas alcanzan a volver y entre todos cierran el tiro.', mueve: { DI: [39, 81], DD: [58, 82] }, resalta: ['DI', 'DD'] },
    ],
    claves: ['Achicar rápido y frenar antes del remate.', 'Parado y grande: el arquero que se tira primero, pierde.'],
    fuentes: ['coachingmanual', 'entrenador'],
  },
  {
    id: 'arq-saque',
    nivel: 'posicion',
    puestos: ['arquero'],
    titulo: 'Arquero: el saque rápido',
    resumen: 'Mirar, sacar al libre y volver a ofrecerse.',
    inicio: { ...BASE, r4: [20, 50], r6: [80, 50], r7: [50, 72] },
    balon: 'AR',
    pasos: [
      { texto: 'Atrapaste el balón. Lo primero no es patear: es mirar. ¿Quién está libre?', resalta: ['AR'] },
      { texto: 'El rival está desordenado: saque rápido con la mano al volante que se abre. Rasante, al pie y hacia adelante.', mueve: { VD: [93, 50] }, balon: 'VD' },
      { texto: 'Después del saque no te quedas en el arco: sales al borde del área para ser el pase de vuelta.', mueve: { AR: [50, 84], DD: [78, 80], DI: [22, 80] }, lineas: [['AR', 'DD'], ['AR', 'DI']] },
      { texto: 'Si lo presionan, te la devuelven. Recibe perfilado hacia el lado libre, nunca de frente a tu arco.', balon: 'AR', mueve: { r6: [86, 56], r7: [62, 76] } },
      { texto: 'Y sales por el otro lado, donde no hay rivales. Con el arquero jugando somos uno más que ellos.', balon: 'DI' },
    ],
    claves: ['Mirar antes de sacar: rápido si están desordenados, corto si están armados.', 'Después de sacar, ofrécete: no vuelvas a esconderte en el arco.'],
    fuentes: ['coachingmanual', 'ussoccer'],
  },
  {
    id: 'def-uno-contra-uno',
    nivel: 'posicion',
    puestos: ['defensa', 'lateral'],
    titulo: 'Defensa: el uno contra uno',
    resumen: 'Aguantar, perfilarse y llevarlo hacia afuera.',
    inicio: { AR: [50, 93], DI: [38, 76], DD: [62, 76], MC: [52, 62], r7: [40, 56] },
    balon: 'r7',
    pasos: [
      { texto: 'El delantero rival te encara con el balón. La regla número uno: no te tires.', resalta: ['DI'] },
      { texto: 'Acércate rápido y frena a un metro y medio. Si llegas pasado, te elimina con un toque.', mueve: { DI: [39, 66], r7: [40, 58] } },
      { texto: 'Ponte de lado, con un pie adelante, y enséñale la banda: lejos del arco y hacia su pierna mala.', mueve: { r7: [32, 62], DI: [35, 70] }, zonas: [[0, 50, 26, 40]] },
      { texto: 'Retrocede con él sin cruzar los pies. Estás ganando tiempo para que vuelvan tus compañeros.', mueve: { r7: [24, 69], DI: [30, 78], DD: [50, 78], MC: [42, 70] } },
      { texto: 'Recién cuando adelanta mucho el balón o llega la ayuda, metes el pie. Quite seguro y a jugar.', balon: 'DI', resalta: ['DI'] },
    ],
    claves: ['Aguantar es defender: el apurado es el delantero.', 'Siempre entre el rival y el arco, llevándolo hacia afuera.'],
    fuentes: ['futsat', 'entrenador'],
  },
  {
    id: 'def-anticipo',
    nivel: 'posicion',
    puestos: ['defensa'],
    titulo: 'Defensa: marcar al nueve',
    resumen: 'Cuándo aguantar detrás y cuándo anticipar.',
    inicio: { AR: [50, 93], DI: [42, 74], DD: [60, 76], MC: [62, 56], r5: [50, 46], r7: [44, 68] },
    balon: 'r5',
    pasos: [
      { texto: 'Marcas al delantero rival. Nunca pegado a su espalda: de lado, viendo al mismo tiempo el balón y a él.', resalta: ['DI'] },
      { texto: 'El pase viene fuerte y a su pie: no salgas. Aguanta detrás y no lo dejes girar.', balon: 'r7', mueve: { r7: [45, 66], DI: [44, 72] } },
      { texto: 'Lo obligas a devolver. Mientras el balón viaja, das un paso adelante: la línea sube con cada pase atrás.', balon: 'r5', mueve: { DI: [43, 70], DD: [60, 72], r7: [45, 64] } },
      { texto: 'Ahora el pase viene flojo. Esa es la tuya: anticipa por delante y roba antes de que controle.', balon: 'DI', mueve: { DI: [51, 58] }, resalta: ['DI'] },
      { texto: 'Tu compañero ya estaba un paso atrás por si fallabas. Uno anticipa, el otro cubre.', mueve: { DD: [54, 72] }, resalta: ['DD'], lineas: [['DI', 'DD']] },
    ],
    claves: ['Pase fuerte al pie: aguanto. Pase flojo o largo: anticipo.', 'Ver siempre balón y marca; nunca solo uno de los dos.'],
    fuentes: ['futsat', 'wanceulen'],
  },
  {
    id: 'lat-segundo-palo',
    nivel: 'posicion',
    puestos: ['lateral', 'defensa', 'banda'],
    titulo: 'Lateral: cerrar el segundo palo',
    resumen: 'Qué hacer cuando el balón está en la otra banda.',
    inicio: { AR: [50, 93], LI: [24, 74], CT: [48, 80], LD: [76, 74], MI: [40, 62], MD: [60, 60], DC: [50, 40], r4: [10, 52], r6: [86, 56], r7: [54, 72] },
    balon: 'r4',
    pasos: [
      { texto: 'El balón está en la otra banda. Tú eres el lateral del lado lejano: ¿qué haces?', resalta: ['LD'] },
      { texto: 'No te quedas con tu marca en la raya. Cierras hacia adentro, hasta la altura del segundo palo.', mueve: { LD: [62, 79] }, zonas: [[54, 70, 22, 22]] },
      { texto: 'Cuerpo abierto: tienes que ver el balón y al rival que entra por tu espalda. Si solo miras el balón, te ganan.', mueve: { r6: [80, 64] }, lineas: [['LD', 'r6'], ['LD', 'r4']] },
      { texto: 'Viene el centro al segundo palo. Como ya estabas adentro, llegas primero y despejas hacia afuera.', balon: 'LD', mueve: { r4: [9, 62], LI: [15, 68], r6: [72, 76], LD: [62, 81] } },
      { texto: 'Regla: si tu compañero de la otra banda sale, tú cierras. Lateral que se queda abierto, gol en el segundo palo.' },
    ],
    claves: ['Balón lejos: cierro hacia el arco. Balón cerca: salgo a mi marca.', 'Perfil abierto para ver balón y rival.'],
    fuentes: ['wanceulen', 'futsat'],
  },
  {
    id: 'lat-cuando-subir',
    nivel: 'posicion',
    puestos: ['lateral', 'banda'],
    titulo: 'Lateral: cuándo subir y cuándo no',
    resumen: 'Tres señales para decidir sin dejar un hueco atrás.',
    inicio: { AR: [50, 93], LI: [22, 74], CT: [50, 80], LD: [78, 74], MI: [38, 58], MD: [60, 54], DC: [50, 32], r4: [16, 52], r6: [84, 58] },
    balon: 'MD',
    pasos: [
      { texto: 'Lateral: la pregunta de todo el partido es ¿subo o me quedo? Hay tres señales.', resalta: ['LD'] },
      { texto: 'Uno: el balón está en tu lado y tu compañero lo tiene de frente, sin presión.', mueve: { MD: [64, 52] }, resalta: ['MD'] },
      { texto: 'Dos: hay espacio libre delante de ti. Tres: el central y el otro lateral se quedan. Si se cumplen las tres, anda.', mueve: { r6: [76, 57] }, resalta: ['LI', 'CT'], zonas: [[78, 24, 22, 34]] },
      { texto: 'Sube pasando por fuera, a toda velocidad, y pide el balón adelante, no al pie.', mueve: { LD: [92, 40] }, balon: 'LD' },
      { texto: 'Terminó la jugada: vuelves rápido y por dentro, que es el camino más corto a tu puesto.', balon: [56, 3], mueve: { LD: [80, 66] } },
      { texto: 'Si falta una señal, te quedas y das el pase de apoyo por atrás. Quedarse también es jugar bien.' },
    ],
    claves: ['Balón de frente, espacio adelante y cobertura atrás: subo.', 'Lateral que sube, lateral que vuelve.'],
    fuentes: ['wanceulen', 'entrenador'],
  },
  {
    id: 'mc-lineas-pase',
    nivel: 'posicion',
    puestos: ['medio'],
    titulo: 'Medio centro: tapar líneas de pase',
    resumen: 'Defender sin correr detrás del balón.',
    inicio: { AR: [50, 93], DI: [34, 78], DD: [66, 78], MC: [50, 62], DC: [50, 36], r5: [40, 48], r6: [80, 54], r7: [56, 70] },
    balon: 'r5',
    pasos: [
      { texto: 'Sin balón, el medio centro no persigue la pelota. Su trabajo es tapar el pase al delantero rival.', resalta: ['MC'], lineas: [['r5', 'r7']] },
      { texto: 'Te paras en la línea entre el balón y el nueve. Si no lo pueden encontrar, tienen que jugar por fuera.', mueve: { MC: [48, 60] }, lineas: [['r5', 'r7']] },
      { texto: 'El balón se mueve y tú te mueves con él, siempre tapando esa línea. Son pasos cortos, no carreras.', balon: 'r6', mueve: { MC: [66, 62] }, lineas: [['r6', 'r7']] },
      { texto: 'Si igual le llega, no estás solo: tú aprietas por delante y el defensa por detrás.', balon: 'r7', mueve: { MC: [58, 63], DD: [60, 77] }, resalta: ['MC', 'DD'] },
      { texto: 'Robamos. Y como estabas en el centro, quedas perfilado para dar el primer pase del contraataque.', balon: 'MC', lineas: [['MC', 'DC']] },
    ],
    claves: ['Sin balón miro dos cosas: la pelota y al nueve rival.', 'Tapar un pase vale tanto como hacer un quite.'],
    fuentes: ['futsat', 'arda'],
  },
  {
    id: 'mc-girar',
    nivel: 'posicion',
    puestos: ['medio'],
    titulo: 'Medio: girar o jugar de cara',
    resumen: 'Mirar antes de recibir decide la jugada.',
    inicio: { AR: [50, 93], DI: [30, 78], DD: [70, 78], MC: [50, 64], VI: [14, 54], VD: [86, 54], DC: [50, 34], r5: [50, 50] },
    balon: 'DI',
    pasos: [
      { texto: 'Vas a recibir de espaldas al arco rival. Antes de que llegue el balón, mira por encima del hombro: ¿vienen o no?', mueve: { MC: [42, 66] }, resalta: ['MC'], lineas: [['DI', 'MC']] },
      { texto: 'Caso uno: te vienen encima. No gires: juega de cara, a un toque.', balon: 'MC', mueve: { r5: [44, 60] } },
      { texto: 'Devuelves a un defensa y te mueves al otro lado. El rival que te siguió dejó un hueco a su espalda.', balon: 'DD', mueve: { MC: [56, 60] } },
      { texto: 'Caso dos: ahora nadie te aprieta. Recibe con la pierna lejana y gira en el mismo control.', balon: 'MC', mueve: { r5: [48, 54] } },
      { texto: 'De frente ves todo: pase al delantero entre líneas o a la banda libre. Un medio que gira hace avanzar a todo el equipo.', balon: 'DC', mueve: { DC: [54, 40] }, lineas: [['MC', 'VD']] },
    ],
    claves: ['Mirar antes de recibir decide todo.', 'Con presión, de cara; sin presión, giro.'],
    fuentes: ['arda', 'futsat'],
  },
  {
    id: 'ban-encarar',
    nivel: 'posicion',
    puestos: ['banda'],
    titulo: 'Banda: encarar y centrar atrás',
    resumen: 'El uno contra uno en la raya y el pase que más duele.',
    inicio: { AR: [50, 93], MC: [50, 56], VI: [20, 44], VD: [86, 48], DC: [52, 26], r1: [50, 5], r2: [48, 18], r3: [84, 34] },
    balon: 'VD',
    pasos: [
      { texto: 'Recibes abierto, pegado a la raya, con tu marcador de frente. Tienes el uno contra uno.', resalta: ['VD'] },
      { texto: 'Encara: conduce hacia él a velocidad. Si te quedas parado, él gana tiempo y llega la ayuda.', mueve: { VD: [86, 42] } },
      { texto: 'Amaga hacia adentro y sal por fuera con un toque largo. El cambio de ritmo vale más que diez bicicletas.', mueve: { VD: [91, 28], r3: [82, 32] } },
      { texto: 'Llegas al fondo. Levanta la cabeza antes de centrar: el delantero va al primer palo y el otro volante al segundo.', mueve: { VD: [90, 14], DC: [57, 10], VI: [38, 14], r2: [48, 13], r3: [86, 23] } },
      { texto: 'Pase atrás, rasante, al punto penal: es el más difícil de defender. Llega el medio centro de frente.', balon: 'MC', mueve: { MC: [50, 23] } },
    ],
    claves: ['Encarar con velocidad y decidir tarde.', 'Desde el fondo, pase atrás: no centro a la olla.'],
    fuentes: ['wanceulen', 'entrenador'],
  },
  {
    id: 'ban-lado-lejano',
    nivel: 'posicion',
    puestos: ['banda'],
    titulo: 'Banda: balón al otro lado',
    resumen: 'Primero abierto, después diagonal al segundo palo.',
    inicio: { AR: [50, 93], DI: [32, 76], DD: [66, 76], MC: [46, 56], VI: [10, 44], VD: [88, 48], DC: [44, 28], r3: [80, 40] },
    balon: 'VI',
    pasos: [
      { texto: 'El ataque va por la otra banda. Tú no eres espectador: eres el que termina la jugada.', resalta: ['VD'] },
      { texto: 'Primero, ancho: abierto en tu raya. Estiras a la defensa y eres la salida si cambian de frente.', mueve: { VD: [93, 44] }, zonas: [[84, 30, 16, 30]] },
      { texto: 'Cuando tu compañero llega al fondo, cierras en diagonal al segundo palo. Llegas corriendo, no esperando.', mueve: { VI: [10, 18], VD: [66, 16], DC: [44, 12], r3: [72, 24] } },
      { texto: 'El centro pasa de largo y ahí estás tú, solo, para empujarla.', balon: 'VD', mueve: { VD: [62, 10] } },
      { texto: 'Gol. Y si no llega el centro, vuelves cerrando por dentro, junto al medio centro: el lado lejano es el primero en replegar.', balon: [56, 2], mueve: { VD: [62, 54] }, lineas: [['VD', 'MC']] },
    ],
    claves: ['Balón lejos: primero abierto, después diagonal al segundo palo.', 'El gol del volante se hace en el palo lejano.'],
    fuentes: ['wanceulen', 'ussoccer'],
  },
  {
    id: 'del-area',
    nivel: 'posicion',
    puestos: ['delantero'],
    titulo: 'Delantero: moverse en el área',
    resumen: 'Alejarse para llegar: el desmarque antes del centro.',
    inicio: { AR: [50, 93], MC: [50, 50], VI: [24, 34], VD: [88, 30], DC: [50, 24], r1: [50, 5], r2: [44, 17], r3: [58, 18] },
    balon: 'VD',
    pasos: [
      { texto: 'El balón va por la banda y viene el centro. Si esperas parado en el área, el defensa te tiene controlado.', resalta: ['DC'] },
      { texto: 'Primero aléjate: un par de pasos hacia el segundo palo, fuera de la vista de tu marcador.', mueve: { DC: [40, 25], VD: [90, 18] } },
      { texto: 'Cuando el volante levanta la cabeza, pica al primer palo por delante del defensa. Ese cambio de dirección es el desmarque.', mueve: { DC: [57, 10], r3: [64, 17] } },
      { texto: 'Llega el pase y defines de primera. En el área no hay tiempo para controlar.', balon: 'DC' },
      { texto: 'Tu carrera además arrastra a los defensas: el segundo palo y el punto penal quedan libres para los que llegan.', mueve: { VI: [36, 13], MC: [50, 27], r2: [49, 16] }, zonas: [[28, 6, 14, 14], [43, 20, 14, 13]] },
    ],
    claves: ['Alejarse para llegar: nunca esperar el centro parado.', 'Primer palo por delante del defensa, y de primera.'],
    fuentes: ['wanceulen', 'futsat'],
  },
  {
    id: 'del-pivote',
    nivel: 'posicion',
    puestos: ['delantero'],
    titulo: 'Delantero: aguantar y descargar',
    resumen: 'Ser la salida del equipo cuando nos presionan.',
    inicio: { AR: [50, 93], DD: [66, 76], MC: [50, 60], VI: [16, 50], VD: [84, 50], DC: [50, 34], r2: [50, 26], r5: [42, 46] },
    balon: 'DD',
    pasos: [
      { texto: 'Nos presionan y el defensa no tiene pase corto. La salida eres tú: balón largo al delantero.', resalta: ['DC'], lineas: [['DD', 'DC']] },
      { texto: 'Antes de que llegue, busca el contacto: apoya el cuerpo en el defensa y ponte de lado, con el balón en la pierna lejana.', balon: 'DC', mueve: { DC: [52, 38], r2: [51, 31] } },
      { texto: 'No intentes girar con el defensa encima. Aguanta dos segundos: es lo que necesita el equipo para subir.', mueve: { VI: [18, 40], VD: [82, 40], MC: [50, 50] } },
      { texto: 'Descarga de cara al que llega de frente y gira hacia el arco. Tocar y moverse también es para el nueve.', balon: 'MC', mueve: { DC: [60, 24], r2: [52, 30] } },
      { texto: 'El medio centro abre a la banda y tú ya vas al área. De un pelotazo sacamos un ataque.', balon: 'VD', mueve: { VD: [86, 28], DC: [58, 14] } },
    ],
    claves: ['De espaldas: cuerpo, aguante y pase fácil.', 'Descargar y atacar el área: no quedarse mirando.'],
    fuentes: ['wanceulen', 'entrenador'],
  },
  // ───────────────────────────── 1-3-2-1 ─────────────────────────────
  {
    id: '1321-sistema',
    nivel: '1321',
    titulo: 'El 1-3-2-1: quién es quién',
    resumen: 'Tres atrás, dos medios y un delantero: el sistema más seguro.',
    inicio: { ...BASE_1321 },
    balon: 'AR',
    pasos: [
      { texto: 'Este es el 1-3-2-1: un arquero, tres defensas, dos medios y un delantero. Es el sistema más seguro atrás del fútbol 7.' },
      { texto: 'Línea de tres: un central que manda y dos laterales. Con tres atrás casi nunca nos pillan mal parados.', resalta: ['LI', 'CT', 'LD'], lineas: [['LI', 'CT'], ['CT', 'LD']] },
      { texto: 'Dos medios por dentro: juegan cerca uno del otro, uno un poco más adelantado. Son el enlace entre defensa y ataque.', resalta: ['MI', 'MD'], lineas: [['MI', 'MD']] },
      { texto: 'Un delantero arriba: aguanta el balón y espera a los medios, que llegan desde atrás.', resalta: ['DC'] },
      { texto: 'Ojo: no hay volantes de banda. El ancho lo dan los laterales cuando suben, y eso hay que entrenarlo.', mueve: { LI: [10, 56], LD: [90, 56] }, zonas: [[0, 34, 15, 40], [85, 34, 15, 40]] },
    ],
    claves: ['Tres atrás dan seguridad; los laterales dan el ancho al atacar.', 'Frente al 1-2-3-1: ganamos un defensa y perdemos un volante de banda.'],
    fuentes: ['wanceulen', 'entrenador'],
  },
  {
    id: '1321-salida',
    nivel: '1321',
    puestos: ['arquero', 'defensa', 'lateral', 'medio'],
    titulo: 'Salir jugando con tres atrás',
    resumen: 'El arquero siempre tiene tres pases y uno queda libre.',
    inicio: { ...BASE_1321, r5: [36, 46], r6: [64, 46], r7: [50, 62] },
    balon: 'AR',
    pasos: [
      { texto: 'Saque de arco. Los laterales se abren hasta la raya y el central se queda frente al arquero: tres opciones de pase.', mueve: { LI: [8, 72], LD: [92, 72], CT: [50, 82] }, lineas: [['AR', 'LI'], ['AR', 'CT'], ['AR', 'LD']] },
      { texto: 'El delantero rival tapa al central. No importa: con tres atrás siempre queda uno libre.', mueve: { r7: [50, 74] }, resalta: ['LD'] },
      { texto: 'Pase al lateral libre, que recibe perfilado hacia adelante.', balon: 'LD' },
      { texto: 'Un medio baja a ofrecerse en diagonal y el otro se aleja para arrastrar a su marca. Uno cerca, uno lejos.', mueve: { MD: [72, 60], MI: [44, 44], r6: [68, 50] }, lineas: [['LD', 'MD']] },
      { texto: 'Pase al medio, que recibe de lado y ve la cancha de frente.', balon: 'MD' },
      { texto: 'Y de ahí al otro medio o al delantero. En tres pases superamos su presión sin reventarla.', balon: 'MI' },
    ],
    claves: ['Laterales abiertos y central de seguro: el arquero siempre tiene tres pases.', 'Los dos medios nunca piden en la misma línea: uno cerca y otro lejos.'],
    fuentes: ['coachingmanual', 'wanceulen'],
  },
  {
    id: '1321-laterales',
    nivel: '1321',
    puestos: ['lateral', 'banda'],
    titulo: 'Atacar con los laterales',
    resumen: 'Sin volantes de banda, el ancho llega desde atrás.',
    inicio: { AR: [50, 93], LI: [20, 70], CT: [50, 76], LD: [80, 70], MI: [40, 54], MD: [60, 52], DC: [50, 30], r3: [58, 24], r4: [84, 50] },
    balon: 'MD',
    pasos: [
      { texto: 'Tenemos el balón en el medio. Sin volantes de banda, ¿quién da el ancho? El lateral.', resalta: ['LD'] },
      { texto: 'El lateral sube por fuera a toda velocidad mientras el medio conduce hacia adentro y atrae al rival.', mueve: { LD: [92, 44], MD: [62, 46], r4: [75, 49] } },
      { texto: 'Pase al espacio: el lateral recibe en carrera, con toda la banda libre.', balon: 'LD', mueve: { LD: [92, 32] } },
      { texto: 'Mientras tanto, equilibrio: el central y el otro lateral se cierran y un medio se queda. Siempre tres detrás del balón.', mueve: { CT: [56, 66], LI: [36, 66], MI: [44, 56] }, resalta: ['CT', 'LI', 'MI'], lineas: [['LI', 'CT'], ['CT', 'MI'], ['MI', 'LI']] },
      { texto: 'Centro atrás: llegan el delantero al primer palo y el medio desde la segunda línea.', balon: 'MD', mueve: { DC: [56, 14], MD: [60, 26], r3: [50, 10] } },
      { texto: 'Regla: sube un lateral a la vez. Si suben los dos, el central queda solo.' },
    ],
    claves: ['El lateral que sube da el ancho; el del otro lado se cierra.', 'Nunca los dos laterales arriba al mismo tiempo.'],
    fuentes: ['wanceulen', 'entrenador'],
  },
  {
    id: '1321-medios',
    nivel: '1321',
    puestos: ['medio'],
    titulo: 'Dos medios: uno va, otro queda',
    resumen: 'Escalonados, nunca en la misma línea.',
    inicio: { ...BASE_1321, MI: [40, 58], MD: [60, 58], r5: [42, 46], r6: [58, 46] },
    balon: 'CT',
    pasos: [
      { texto: 'Los dos medios son el corazón del 1-3-2-1. Si se paran en la misma línea, un solo pase rival los supera a los dos.', lineas: [['MI', 'MD']] },
      { texto: 'Por eso se escalonan: uno baja a recibir y el otro se adelanta entre líneas.', mueve: { MI: [42, 66], MD: [66, 40] }, lineas: [['CT', 'MI'], ['MI', 'MD']] },
      { texto: 'El que bajó recibe del central y gira.', balon: 'MI' },
      { texto: 'Pase al medio adelantado, que ya está a la espalda de los rivales.', balon: 'MD' },
      { texto: 'Ahora el otro acompaña, pero sin pasar la línea del balón: uno ataca y el otro vigila la contra.', mueve: { MD: [64, 30], DC: [44, 20], MI: [48, 52] }, resalta: ['MI'], zonas: [[32, 44, 36, 18]] },
      { texto: 'Se turnan: la próxima vez sube el otro. Lo que nunca pasa es que suban los dos.' },
    ],
    claves: ['Escalonados, nunca en línea.', 'Uno ataca y el otro equilibra: se avisan hablando.'],
    fuentes: ['wanceulen', 'futsat'],
  },
  {
    id: '1321-defensa',
    nivel: '1321',
    puestos: ['defensa', 'lateral', 'medio'],
    titulo: 'Defender en bloque 3-2',
    resumen: 'Cinco jugadores cierran el centro; a la banda sale el lateral.',
    inicio: {
      AR: [50, 93], LI: [28, 76], CT: [50, 80], LD: [72, 76], MI: [40, 64], MD: [60, 64], DC: [50, 50],
      r1: [50, 7], r2: [36, 30], r3: [64, 30], r4: [12, 46], r5: [50, 40], r6: [88, 46], r7: [50, 70],
    },
    balon: 'r5',
    pasos: [
      { texto: 'Sin balón formamos dos líneas: tres atrás y dos medios delante, bien juntos. El centro queda cerrado con cinco jugadores.', zonas: [[24, 58, 52, 26]], lineas: [['LI', 'CT'], ['CT', 'LD'], ['MI', 'MD']] },
      { texto: 'El balón va a la banda. Sale a tapar el lateral de ese lado; no un medio, que dejaría el centro abierto.', balon: 'r4', mueve: { r4: [12, 54], LI: [16, 64] }, resalta: ['LI'] },
      { texto: 'El central y el otro lateral se deslizan hacia el balón: quedan de cobertura, en diagonal.', mueve: { CT: [38, 78], LD: [58, 78], AR: [46, 93] }, lineas: [['LI', 'CT'], ['CT', 'LD']] },
      { texto: 'Los medios también basculan: uno ayuda al lateral y el otro cierra el pase al centro.', mueve: { MI: [28, 62], MD: [46, 62], DC: [38, 50] } },
      { texto: 'El lado lejano queda libre a propósito. Si cambian de frente, basculamos todos hacia allá mientras el balón viaja.', resalta: ['r6'], zonas: [[72, 34, 28, 32]] },
    ],
    claves: ['A la banda sale el lateral; los medios cuidan el centro.', 'Tres atrás no es defender con tres: defendemos con seis.'],
    fuentes: ['wanceulen', 'futsat'],
  },
  {
    id: '1321-presion',
    nivel: '1321',
    puestos: ['delantero', 'lateral'],
    titulo: 'Presionar con tres arriba',
    resumen: 'Delantero y medios aprietan; el lateral salta a la banda.',
    inicio: {
      AR: [50, 90], LI: [24, 62], CT: [50, 68], LD: [76, 62], MI: [40, 44], MD: [60, 44], DC: [50, 24],
      r1: [50, 6], r2: [34, 16], r3: [66, 16], r4: [10, 36], r5: [50, 34], r6: [90, 36], r7: [50, 58],
    },
    balon: 'r1',
    pasos: [
      { texto: 'Saque de arco rival. Vamos a presionar arriba con tres: el delantero y los dos medios.', resalta: ['DC', 'MI', 'MD'] },
      { texto: 'Sale el pase a un defensa y el delantero corre en curva: lo aprieta y le tapa la vuelta al otro lado.', balon: 'r2', mueve: { DC: [44, 13] } },
      { texto: 'El medio de ese lado salta sobre el pase al centro y el otro medio se cierra detrás.', mueve: { MI: [43, 27], MD: [54, 42] } },
      { texto: 'Al rival solo le queda la banda. El lateral sube a esperar ese pase: llega justo cuando llega el balón.', mueve: { LI: [14, 44] }, resalta: ['LI'] },
      { texto: 'Pase a la banda, el lateral se anticipa y robamos cerca del arco rival.', balon: 'LI', mueve: { LI: [13, 40], r4: [10, 33] } },
      { texto: 'Atrás quedan el central y el otro lateral contra su delantero: dos contra uno. Por eso este sistema deja presionar sin miedo.', mueve: { LD: [62, 64], CT: [46, 68] }, resalta: ['CT', 'LD'] },
    ],
    claves: ['Presionan tres arriba y el lateral salta a la banda.', 'El central nunca sale: es el seguro de la presión.'],
    fuentes: ['wanceulen', 'coachingmanual'],
  },
  {
    id: '1321-contra',
    nivel: '1321',
    puestos: ['delantero'],
    titulo: 'Robar y salir al contraataque',
    resumen: 'Defender juntos y atacar en tres carriles.',
    inicio: {
      AR: [50, 93], LI: [30, 78], CT: [50, 82], LD: [70, 78], MI: [40, 66], MD: [60, 66], DC: [50, 48],
      r2: [38, 30], r3: [62, 30], r4: [16, 58], r5: [46, 56], r6: [84, 54], r7: [52, 74],
    },
    balon: 'r5',
    pasos: [
      { texto: 'Defendemos atrás con el bloque de cinco. El rival se confía y adelanta a casi todo su equipo.' },
      { texto: 'Mal pase al centro y el medio lo intercepta. Tenemos cinco segundos antes de que se ordenen.', balon: 'MD', mueve: { MD: [56, 62] }, resalta: ['MD'] },
      { texto: 'Primer pase hacia adelante, al delantero, que aguanta de espaldas.', balon: 'DC', mueve: { DC: [50, 42], r3: [54, 36] } },
      { texto: 'Los dos medios salen disparados a los costados del delantero: atacamos en tres carriles.', mueve: { MI: [30, 44], MD: [72, 42] } },
      { texto: 'El delantero descarga al medio que llega de frente y pica al arco.', balon: 'MD', mueve: { DC: [48, 24], MD: [72, 32], r3: [56, 28] } },
      { texto: 'Los tres defensas acompañan hasta media cancha y se quedan. Si la perdemos, ya estamos armados.', mueve: { LI: [30, 60], CT: [50, 64], LD: [70, 60] }, lineas: [['LI', 'CT'], ['CT', 'LD']] },
    ],
    claves: ['Robar y mirar adelante: el primer pase es al delantero.', 'Atacan tres, equilibran tres.'],
    fuentes: ['wanceulen', 'futsat'],
  },
  {
    id: '1321-puestos',
    nivel: '1321',
    puestos: ['arquero', 'defensa', 'lateral', 'medio', 'banda', 'delantero'],
    titulo: 'Cada puesto en el 1-3-2-1',
    resumen: 'Qué cambia para el central, los laterales, los medios y el 9.',
    inicio: { ...BASE_1321 },
    balon: 'CT',
    pasos: [
      { texto: 'Central: el jefe de la defensa. No sale a las bandas, habla todo el partido y siempre queda como último hombre.', resalta: ['CT'], zonas: [[34, 70, 32, 18]] },
      { texto: 'Laterales: defensas primero, pero son los que más corren. Suben por turno y vuelven siempre a la línea de tres.', resalta: ['LI', 'LD'], mueve: { LI: [12, 54] } },
      { texto: 'Medios: nunca en línea, uno va y otro queda. Reciben de lado y cambian el juego de un lateral al otro.', resalta: ['MI', 'MD'], mueve: { LI: [22, 74], MI: [40, 62], MD: [62, 48] }, lineas: [['MI', 'MD']] },
      { texto: 'Delantero: está solo, así que aguanta el balón hasta que lleguen los medios. Sin balón, orienta la salida rival hacia un lado.', resalta: ['DC'] },
      { texto: 'Arquero: con tres atrás juega más adelantado, como un cuarto defensa, y es la salida fácil cuando nos presionan.', resalta: ['AR'], mueve: { AR: [50, 88] }, lineas: [['AR', 'LI'], ['AR', 'CT'], ['AR', 'LD']] },
    ],
    claves: ['El central manda, los laterales corren, los medios se escalonan.', 'Si falta alguien para atacar, sube un lateral; nunca el central.'],
    fuentes: ['wanceulen', 'entrenador'],
  },
  {
    id: '1321-cambio',
    nivel: '1321',
    titulo: 'Cambiar de sistema en el partido',
    resumen: 'Cuándo usar el 1-3-2-1 y cómo pasar al 1-2-3-1.',
    inicio: { ...BASE_1321 },
    balon: 'CT',
    pasos: [
      { texto: '¿Cuándo jugar 1-3-2-1? Cuando el rival es más fuerte, cuando vamos ganando o cuando nos hacen daño de contraataque.', resalta: ['LI', 'CT', 'LD'] },
      { texto: 'Ventaja: tres atrás más dos medios cierran el centro. Es muy difícil hacernos goles por dentro.', zonas: [[26, 50, 48, 36]] },
      { texto: 'Costo: arriba somos menos. El delantero queda solo y las bandas vacías si los laterales no suben.', resalta: ['DC'], zonas: [[0, 20, 16, 40], [84, 20, 16, 40]] },
      { texto: 'Para pasar al 1-2-3-1 e ir a buscar el partido: el central sube a medio centro y los dos medios se abren a las bandas.', mueve: { CT: [50, 62], MI: [14, 58], MD: [86, 58], LI: [32, 78], LD: [68, 78], DC: [50, 34] }, resalta: ['CT', 'MI', 'MD'] },
      { texto: 'Y al revés para cerrarlo: el medio centro baja entre los defensas y los de banda se cierran por dentro.', mueve: { ...BASE_1321 }, resalta: ['CT', 'MI', 'MD'] },
    ],
    claves: ['Mismo equipo, dos dibujos: se cambia con una voz del capitán.', '1-3-2-1 para proteger; 1-2-3-1 para ir a buscar el partido.'],
    fuentes: ['wanceulen', 'arda'],
  },

  // ───────────── Principios y puestos, dibujados en 1-3-2-1 ─────────────
  {
    id: 'amplitud-1321',
    nivel: 'basico',
    puestos: ['lateral', 'delantero', 'banda'],
    titulo: 'Amplitud y profundidad',
    resumen: 'Con balón, cancha grande; sin balón, cancha chica.',
    inicio: { AR: [50, 93], LI: [36, 78], CT: [50, 82], LD: [64, 78], MI: [42, 68], MD: [58, 68], DC: [50, 56] },
    balon: 'CT',
    pasos: [
      { texto: 'Recuperamos el balón estando todos juntos. Así de apretados no hay espacio para jugar.' },
      { texto: 'Amplitud: en el 1-3-2-1 la dan los laterales. Se abren hasta la raya y estiran a la defensa rival.', mueve: { LI: [8, 62], LD: [92, 62] }, zonas: [[0, 44, 15, 36], [85, 44, 15, 36]] },
      { texto: 'Profundidad: el delantero se aleja lo más arriba que puede. Ahora el rival tiene que cuidar toda la cancha.', mueve: { DC: [50, 22] }, zonas: [[30, 8, 40, 24]] },
      { texto: 'Los dos medios se escalonan por dentro: uno cerca del central y otro más arriba. Cancha grande para atacar.', mueve: { MI: [40, 62], MD: [60, 46] }, lineas: [['CT', 'MI'], ['MI', 'MD'], ['MD', 'DC'], ['MI', 'LI'], ['MD', 'LD']] },
      { texto: 'Regla de oro: con balón, cancha grande. Sin balón, cancha chica.' },
    ],
    claves: ['Los laterales dan el ancho; el delantero da el largo.', 'Abrirse no es alejarse del juego: es crear el espacio para el compañero.'],
    fuentes: ['futsat', 'wanceulen'],
  },
  {
    id: 'apoyos-1321',
    nivel: 'basico',
    puestos: ['medio'],
    titulo: 'Pasar y moverse',
    resumen: 'El que tiene el balón necesita tres opciones de pase.',
    inicio: { ...BASE_1321, MI: [40, 58], MD: [60, 54], r4: [16, 52], r5: [40, 44], r6: [84, 52] },
    balon: 'MI',
    pasos: [
      { texto: 'El medio tiene el balón y un rival se le viene encima. Solo, la pierde.', mueve: { r5: [40, 50] }, resalta: ['MI'] },
      { texto: 'Apoyos: el otro medio se ofrece al lado, el lateral se abre y el central queda por detrás. Siempre tres opciones de pase.', mueve: { MD: [56, 60], LI: [14, 64], CT: [44, 74] }, lineas: [['MI', 'MD'], ['MI', 'LI'], ['MI', 'CT']] },
      { texto: 'Pase al libre y a moverse: quien pasa no se queda mirando, busca un espacio nuevo.', balon: 'MD', mueve: { MI: [30, 44] } },
      { texto: 'El balón vuelve a circular y el triángulo se arma otra vez, más arriba.', balon: 'MI', mueve: { MD: [62, 46], DC: [48, 26] }, lineas: [['MI', 'MD'], ['MI', 'DC'], ['MD', 'DC']] },
    ],
    claves: ['Ofrecerse a los lados del rival, nunca escondido detrás de él.', 'Después de pasar, moverse: el pase no termina la jugada.'],
    fuentes: ['futsat', 'entrenador'],
  },
  {
    id: 'pared-1321',
    nivel: 'basico',
    puestos: ['delantero', 'medio'],
    titulo: 'La pared',
    resumen: 'Dos pases para eliminar a un rival.',
    inicio: { ...BASE_1321, MD: [66, 54], DC: [56, 36], LD: [82, 70], r1: [50, 5], r2: [66, 42], r3: [54, 28] },
    balon: 'MD',
    pasos: [
      { texto: 'El medio encara a su marcador. El uno contra uno es difícil: mejor usar a un compañero.' },
      { texto: 'Pase firme al delantero, que se acerca a recibir.', mueve: { DC: [56, 46] }, balon: 'DC' },
      { texto: 'Y sin parar, corre a la espalda del defensa.', mueve: { MD: [78, 38], r2: [68, 44] } },
      { texto: 'El delantero devuelve de primera al espacio. Eso es la pared: dos pases y un rival eliminado.', balon: 'MD', mueve: { MD: [76, 28] } },
      { texto: 'El medio queda de frente al arco y el lateral ya sube por fuera para acompañar.', mueve: { MD: [68, 18], DC: [52, 16], r3: [60, 24], LD: [90, 46] } },
    ],
    claves: ['Pasar y correr al espacio en el mismo movimiento.', 'El que hace de pared juega de primera.'],
    fuentes: ['futsat', 'entrenador'],
  },
  {
    id: 'cobertura-1321',
    nivel: 'basico',
    puestos: ['defensa', 'lateral', 'medio'],
    titulo: 'Presión, cobertura y permuta',
    resumen: 'Uno sale, otro cubre, y si lo pasan se cambian los puestos.',
    inicio: { AR: [48, 93], LI: [24, 70], CT: [44, 80], LD: [66, 76], MI: [36, 62], MD: [56, 60], DC: [50, 44], r4: [16, 50], r7: [50, 70] },
    balon: 'r4',
    pasos: [
      { texto: 'El rival avanza por nuestra banda. ¿Quién sale?', resalta: ['r4'] },
      { texto: 'Presión: sale el lateral de ese lado, de costado, llevándolo hacia la raya. No se tira al suelo.', mueve: { LI: [19, 60] }, resalta: ['LI'] },
      { texto: 'Cobertura: el central se ubica detrás, en diagonal, por si lo pasan.', mueve: { CT: [30, 72] }, lineas: [['LI', 'CT']], resalta: ['CT'] },
      { texto: 'El rival supera al primero…', mueve: { r4: [11, 63] } },
      { texto: '…el central sale a presionar y el lateral superado corre a ocupar su lugar atrás. Eso es la permuta.', mueve: { CT: [20, 70], LI: [36, 80] }, resalta: ['CT', 'LI'] },
      { texto: 'El otro lateral y los medios cierran hacia adentro: nadie queda solo contra dos.', mueve: { LD: [54, 80], MI: [30, 62], MD: [46, 62] } },
    ],
    claves: ['El más cercano presiona; el siguiente cubre en diagonal.', 'Si pasan al que presiona, se cambian los puestos sin discutir.'],
    fuentes: ['futsat', 'wanceulen'],
  },
  {
    id: 'tercer-hombre-1321',
    nivel: 'intermedio',
    puestos: ['medio', 'delantero'],
    titulo: 'El tercer hombre',
    resumen: 'Llegar al compañero marcado usando a otro.',
    inicio: { ...BASE_1321, r5: [40, 46], r6: [64, 46], r7: [50, 66] },
    balon: 'CT',
    pasos: [
      { texto: 'El central quiere dar el pase al medio, pero viene marcado de cerca. Pase directo: imposible.', mueve: { r5: [40, 48] }, resalta: ['MI'] },
      { texto: 'Solución: balón largo al delantero, que baja a recibir de espaldas.', balon: 'DC', mueve: { DC: [52, 40] } },
      { texto: 'Mientras el balón viaja, el medio se desmarca hacia adelante. Su marca mira el balón y lo pierde.', mueve: { MI: [30, 44] } },
      { texto: 'El delantero deja de cara al medio, que llega de frente. Ese medio es el tercer hombre.', balon: 'MI', lineas: [['CT', 'DC'], ['DC', 'MI']] },
      { texto: 'Con tres jugadores y dos pases superamos a un rival que estaba bien marcado. Y el medio recibe mirando al arco.', mueve: { MI: [32, 34], DC: [56, 28] } },
    ],
    claves: ['Si no puedo dársela a él, se la doy a otro para que se la dé.', 'El tercer hombre se mueve mientras viaja el primer pase.'],
    fuentes: ['futsat', 'coachingmanual'],
  },
  {
    id: 'cambio-orientacion-1321',
    nivel: 'intermedio',
    puestos: ['medio', 'lateral', 'banda'],
    titulo: 'Cambio de orientación',
    resumen: 'Atacar por el lado donde hay menos rivales.',
    inicio: { AR: [50, 93], LI: [12, 60], CT: [46, 78], LD: [80, 72], MI: [28, 52], MD: [54, 56], DC: [40, 32], r2: [38, 24], r4: [14, 48], r5: [30, 42], r6: [60, 46] },
    balon: 'LI',
    pasos: [
      { texto: 'Atacamos por la izquierda y el rival junta a su gente en ese lado. Por ahí ya no hay espacio.', mueve: { r6: [50, 46] }, zonas: [[4, 36, 44, 30]] },
      { texto: 'Mira el otro lado: el lateral derecho está solo y con toda la banda libre.', mueve: { LD: [90, 58] }, resalta: ['LD'], zonas: [[76, 30, 24, 40]] },
      { texto: 'No se cruza con un pelotazo. El balón vuelve atrás, al central.', balon: 'CT' },
      { texto: 'El central juega con el medio del otro lado, que ya está perfilado.', balon: 'MD', mueve: { MD: [62, 58] } },
      { texto: 'Y de ahí al lateral, que recibe en carrera. En tres pases cambiamos de banda y atacamos donde ellos no están.', balon: 'LD', mueve: { LD: [92, 40] } },
    ],
    claves: ['Si un lado está cerrado, el otro está abierto.', 'El cambio se hace pasando por atrás o por el centro, con pases seguros.'],
    fuentes: ['futsat', 'wanceulen'],
  },
  {
    id: 'relevos-1321',
    nivel: 'intermedio',
    puestos: ['defensa', 'lateral', 'medio'],
    titulo: 'Relevos y vigilancias',
    resumen: 'Si uno sube, otro cubre; y atacando también se marca.',
    inicio: { ...BASE_1321, LD: [80, 66], MD: [62, 52], r6: [84, 50], r7: [50, 62] },
    balon: 'MD',
    pasos: [
      { texto: 'El lateral derecho se suma al ataque. Su zona queda vacía.', mueve: { LD: [90, 40] }, zonas: [[66, 58, 30, 24]] },
      { texto: 'Relevo: el medio de ese lado retrocede un poco y cubre el espacio que dejó. Nadie se lo tiene que pedir.', balon: 'LD', mueve: { MD: [72, 60] }, resalta: ['MD'] },
      { texto: 'Vigilancia: mientras atacamos, el central no mira el partido: marca de cerca al delantero rival.', mueve: { CT: [52, 70] }, resalta: ['CT'], lineas: [['CT', 'r7']] },
      { texto: 'Perdemos el balón y buscan largo a su delantero. El central, que ya lo vigilaba, anticipa.', balon: 'CT' },
      { texto: 'El lateral vuelve a su puesto y el medio regresa al suyo. Subir uno y cubrir otro: así nunca quedamos descompensados.', mueve: { LD: [78, 72], MD: [62, 56], CT: [50, 78] } },
    ],
    claves: ['Si un compañero sube, el más cercano ocupa su lugar.', 'Atacando también se defiende: siempre alguien vigila a su delantero.'],
    fuentes: ['wanceulen', 'futsat'],
  },
  {
    id: 'tras-perdida-1321',
    nivel: 'intermedio',
    puestos: ['medio', 'delantero'],
    titulo: 'Tras la pérdida: 5 segundos',
    resumen: 'Apretar al instante o replegar: nunca quedarse mirando.',
    inicio: { AR: [50, 86], LI: [24, 58], CT: [50, 64], LD: [86, 40], MI: [40, 44], MD: [64, 38], DC: [52, 22], r2: [44, 16], r3: [62, 28], r5: [48, 34], r7: [50, 52] },
    balon: 'MD',
    pasos: [
      { texto: 'Atacamos y perdemos el balón. Los próximos cinco segundos deciden si es una contra de ellos o una recuperación nuestra.', balon: 'r3' },
      { texto: 'El que la perdió y los dos más cercanos aprietan al instante. Uno al balón, los otros a los pases cortos.', mueve: { MD: [67, 35], DC: [52, 27], MI: [42, 40] }, resalta: ['MD', 'DC', 'MI'] },
      { texto: 'El resto no mira: se repliega corriendo y cierra el centro. Si la presión falla, ya estamos armados.', mueve: { LD: [78, 58], LI: [30, 66], CT: [50, 72] }, zonas: [[26, 56, 52, 22]] },
      { texto: 'El rival, apurado, da un mal pase y la recuperamos cerca de su arco.', balon: 'MI' },
      { texto: 'Si a los cinco segundos no la robamos, se acabó la presión: todos atrás, a defender en bloque.' },
    ],
    claves: ['Presiona el que la perdió y los dos más cercanos; el resto se ordena.', 'Se repliega corriendo, no trotando: el que llega tarde deja al equipo con uno menos.'],
    fuentes: ['futsat', 'entrenador'],
  },
  {
    id: 'atraer-1321',
    nivel: 'avanzado',
    puestos: ['defensa', 'medio'],
    titulo: 'Atraer para liberar',
    resumen: 'Juntar rivales por dentro para salir por fuera.',
    inicio: { AR: [50, 93], LI: [14, 62], CT: [50, 78], LD: [86, 62], MI: [40, 60], MD: [60, 52], DC: [50, 32], r4: [20, 50], r5: [44, 46], r6: [80, 50], r7: [54, 64] },
    balon: 'CT',
    pasos: [
      { texto: 'El rival está bien parado y tapa las bandas. Si jugamos directo afuera, nos esperan.', resalta: ['r4', 'r6'] },
      { texto: 'Pase por dentro al medio. Parece peligroso, pero es el cebo: los rivales se cierran sobre él.', balon: 'MI', mueve: { r4: [28, 54], r5: [42, 52], r7: [50, 64] } },
      { texto: 'Devuelve de cara. No fue un pase inútil: ya juntamos rivales en el centro.', balon: 'CT' },
      { texto: 'Ahora sí: balón al lateral, que quedó solo porque su marcador se cerró.', balon: 'LI', mueve: { LI: [10, 54] }, resalta: ['LI'] },
      { texto: 'El lateral avanza con campo libre. Atraer por dentro para salir por fuera.', mueve: { LI: [10, 38], DC: [44, 24], MD: [62, 40] } },
    ],
    claves: ['Un pase por dentro mueve a los rivales aunque después vuelva atrás.', 'Jugar adentro para liberar afuera, y afuera para liberar adentro.'],
    fuentes: ['coachingmanual', 'futsat'],
  },
  {
    id: 'inferioridad-1321',
    nivel: 'avanzado',
    puestos: ['arquero', 'defensa', 'lateral'],
    titulo: 'Defender con uno menos',
    resumen: 'Retroceder, cerrar el centro y ganar tiempo.',
    inicio: { AR: [50, 93], LI: [30, 70], CT: [46, 72], LD: [84, 36], MI: [42, 36], MD: [60, 30], DC: [50, 18], r4: [24, 56], r5: [50, 52], r6: [74, 54] },
    balon: 'r5',
    pasos: [
      { texto: 'Nos pillan mal parados: tres rivales contra dos de los nuestros, con el otro lateral todavía arriba.' },
      { texto: 'Primero: no salir al balón. Los dos retroceden juntos, cerrando el centro, y dejan libre al de la banda más lejana.', mueve: { CT: [48, 78], LI: [36, 78], r5: [50, 60], r4: [22, 62], r6: [74, 60] }, zonas: [[30, 70, 30, 18]] },
      { texto: 'Retroceder es ganar tiempo: cada segundo que aguantan es un compañero que vuelve.', mueve: { LD: [84, 54], MI: [44, 50], MD: [60, 46] } },
      { texto: 'El rival abre a la banda. Recién ahí sale uno, de costado, y el otro se queda en el centro con el arquero.', balon: 'r4', mueve: { r4: [22, 68], LI: [29, 76] }, resalta: ['LI'] },
      { texto: 'Llegaron los compañeros: ya somos más. La jugada peligrosa se terminó sin tirarnos al suelo.', mueve: { MI: [40, 66], MD: [56, 70], LD: [76, 72] } },
    ],
    claves: ['Con uno menos se retrocede y se cierra el centro; no se sale a robar.', 'El pase a la banda es el que menos daño hace: ese se regala.'],
    fuentes: ['futsat', 'wanceulen'],
  },
  {
    id: 'corner-1321',
    nivel: 'avanzado',
    puestos: ['delantero', 'defensa'],
    titulo: 'Córner a favor',
    resumen: 'Cada uno con su tarea y dos de seguro atrás.',
    inicio: { AR: [50, 86], LI: [34, 48], CT: [50, 58], LD: [70, 34], MI: [44, 26], MD: [96, 4], DC: [54, 20], r1: [50, 5], r2: [43, 14], r3: [58, 12], r7: [50, 44] },
    balon: 'MD',
    pasos: [
      { texto: 'Córner a favor. Cada uno tiene una tarea y nadie espera el balón parado.' },
      { texto: 'El delantero amaga al segundo palo y ataca el primero. Arrastra a su marcador.', mueve: { DC: [64, 8], r3: [57, 15] } },
      { texto: 'Un medio llega en carrera al punto penal, por el hueco que dejó el delantero, y ahí va el centro.', balon: 'MI', mueve: { MI: [50, 23] } },
      { texto: 'El lateral se queda en la frontal para el rebote. Si el despeje cae ahí, remata o vuelve a meterla.', mueve: { LD: [66, 32] }, resalta: ['LD'] },
      { texto: 'Atrás quedan el central y el otro lateral, con el arquero adelantado: si nos sale la contra, no nos pillan.', mueve: { LI: [38, 56], CT: [56, 58] }, resalta: ['CT', 'LI'], lineas: [['LI', 'CT']] },
    ],
    claves: ['Se ataca el balón en carrera, no esperándolo parado.', 'Nunca todos al área: uno al rebote y dos de seguro atrás.'],
    fuentes: ['entrenador'],
  },
  {
    id: 'arq-mano-a-mano-1321',
    nivel: 'posicion',
    puestos: ['arquero'],
    titulo: 'Arquero: el mano a mano',
    resumen: 'Achicar, frenar y aguantar parado.',
    inicio: { AR: [50, 93], LI: [20, 60], CT: [46, 70], LD: [76, 62], MI: [38, 44], MD: [60, 40], DC: [50, 22], r5: [50, 52], r7: [58, 62] },
    balon: 'r5',
    pasos: [
      { texto: 'Pase a la espalda de la defensa: el delantero rival se va solo contra ti.', balon: 'r7', mueve: { r7: [54, 74], CT: [43, 78], LD: [70, 70], LI: [26, 68] }, resalta: ['r7'] },
      { texto: 'No esperes en la línea. Sal a achicar: cada paso que avanzas le tapa más arco.', mueve: { AR: [52, 85], r7: [54, 77] }, resalta: ['AR'] },
      { texto: 'Frena cuando él va a patear: quieto, en puntas de pie, brazos abiertos y el cuerpo grande.', resalta: ['AR'] },
      { texto: 'No te tires primero. Aguanta parado y oblígalo a decidir: el que duda es él.', mueve: { r7: [58, 78], AR: [54, 86] } },
      { texto: 'Así el central y los laterales alcanzan a volver y entre todos cierran el tiro.', mueve: { CT: [44, 83], LD: [68, 82], LI: [32, 78] }, resalta: ['CT', 'LD'] },
    ],
    claves: ['Achicar rápido y frenar antes del remate.', 'Parado y grande: el arquero que se tira primero, pierde.'],
    fuentes: ['coachingmanual', 'entrenador'],
  },
  {
    id: 'arq-saque-1321',
    nivel: 'posicion',
    puestos: ['arquero'],
    titulo: 'Arquero: el saque rápido',
    resumen: 'Mirar, sacar al libre y volver a ofrecerse.',
    inicio: { ...BASE_1321, r4: [18, 58], r6: [82, 56], r7: [50, 66] },
    balon: 'AR',
    pasos: [
      { texto: 'Atrapaste el balón. Lo primero no es patear: es mirar. ¿Quién está libre?', resalta: ['AR'] },
      { texto: 'El rival está desordenado: saque rápido con la mano al lateral que se abre. Rasante, al pie y hacia adelante.', mueve: { LD: [92, 64] }, balon: 'LD' },
      { texto: 'Después del saque no te quedas en el arco: sales al borde del área para ser el pase de vuelta.', mueve: { AR: [50, 85], CT: [40, 80] }, lineas: [['AR', 'LD'], ['AR', 'CT']] },
      { texto: 'Si lo presionan, te la devuelven. Recibe perfilado hacia el lado libre, nunca de frente a tu arco.', balon: 'AR', mueve: { r6: [88, 56], r7: [58, 76] } },
      { texto: 'Y sales por el otro lado, donde no hay rivales. Con el arquero jugando somos uno más que ellos.', balon: 'LI', mueve: { LI: [10, 70] } },
    ],
    claves: ['Mirar antes de sacar: rápido si están desordenados, corto si están armados.', 'Después de sacar, ofrécete: no vuelvas a esconderte en el arco.'],
    fuentes: ['coachingmanual', 'ussoccer'],
  },
  {
    id: 'def-uno-contra-uno-1321',
    nivel: 'posicion',
    puestos: ['defensa', 'lateral'],
    titulo: 'Defensa: el uno contra uno',
    resumen: 'Aguantar, perfilarse y llevarlo hacia afuera.',
    inicio: { AR: [50, 93], LI: [24, 74], CT: [48, 80], LD: [74, 76], MI: [40, 60], MD: [60, 58], DC: [50, 36], r4: [22, 54] },
    balon: 'r4',
    pasos: [
      { texto: 'El rival te encara con el balón. La regla número uno: no te tires.', resalta: ['LI'] },
      { texto: 'Acércate rápido y frena a un metro y medio. Si llegas pasado, te elimina con un toque.', mueve: { LI: [23, 65], r4: [22, 57] } },
      { texto: 'Ponte de lado, con un pie adelante, y enséñale la banda: lejos del arco y hacia su pierna mala.', mueve: { r4: [14, 62], LI: [18, 70] }, zonas: [[0, 50, 20, 40]] },
      { texto: 'Retrocede con él sin cruzar los pies. Estás ganando tiempo para que lleguen el central y el medio.', mueve: { r4: [10, 70], LI: [15, 78], CT: [34, 80], MI: [28, 68] } },
      { texto: 'Recién cuando adelanta mucho el balón o llega la ayuda, metes el pie. Quite seguro y a jugar.', balon: 'LI', resalta: ['LI'] },
    ],
    claves: ['Aguantar es defender: el apurado es el delantero.', 'Siempre entre el rival y el arco, llevándolo hacia afuera.'],
    fuentes: ['futsat', 'entrenador'],
  },
  {
    id: 'def-anticipo-1321',
    nivel: 'posicion',
    puestos: ['defensa'],
    titulo: 'Central: marcar al nueve',
    resumen: 'Cuándo aguantar detrás y cuándo anticipar.',
    inicio: { AR: [50, 93], LI: [24, 72], CT: [48, 76], LD: [76, 72], MI: [36, 58], MD: [68, 54], DC: [50, 32], r5: [50, 46], r7: [50, 68] },
    balon: 'r5',
    pasos: [
      { texto: 'Central: marcas al delantero rival. Nunca pegado a su espalda: de lado, viendo al mismo tiempo el balón y a él.', resalta: ['CT'] },
      { texto: 'El pase viene fuerte y a su pie: no salgas. Aguanta detrás y no lo dejes girar.', balon: 'r7', mueve: { r7: [51, 66], CT: [50, 74] } },
      { texto: 'Lo obligas a devolver. Mientras el balón viaja, das un paso adelante: la línea sube con cada pase atrás.', balon: 'r5', mueve: { CT: [49, 72], LI: [24, 68], LD: [76, 68], r7: [51, 64] } },
      { texto: 'Ahora el pase viene flojo. Esa es la tuya: anticipa por delante y roba antes de que controle.', balon: 'CT', mueve: { CT: [57, 58] }, resalta: ['CT'] },
      { texto: 'Los laterales ya habían cerrado detrás de ti por si fallabas. Uno anticipa, los otros cubren.', mueve: { LI: [36, 72], LD: [64, 72] }, resalta: ['LI', 'LD'], lineas: [['LI', 'LD']] },
    ],
    claves: ['Pase fuerte al pie: aguanto. Pase flojo o largo: anticipo.', 'Ver siempre balón y marca; nunca solo uno de los dos.'],
    fuentes: ['futsat', 'wanceulen'],
  },
  {
    id: 'mc-lineas-pase-1321',
    nivel: 'posicion',
    puestos: ['medio'],
    titulo: 'Medios: tapar líneas de pase',
    resumen: 'Defender sin correr detrás del balón.',
    inicio: { AR: [50, 93], LI: [24, 74], CT: [50, 80], LD: [76, 74], MI: [40, 60], MD: [60, 60], DC: [50, 36], r5: [40, 46], r6: [82, 52], r7: [54, 70] },
    balon: 'r5',
    pasos: [
      { texto: 'Sin balón, los medios no persiguen la pelota. Su trabajo es tapar el pase al delantero rival.', resalta: ['MI', 'MD'], lineas: [['r5', 'r7']] },
      { texto: 'El medio más cercano se para en la línea entre el balón y el nueve. Si no lo encuentran, tienen que jugar por fuera.', mueve: { MI: [46, 58] }, lineas: [['r5', 'r7']] },
      { texto: 'El balón cambia de lado y ahora tapa el otro medio. Son pasos cortos, no carreras: se turnan.', balon: 'r6', mueve: { MD: [67, 62], MI: [46, 62] }, lineas: [['r6', 'r7']] },
      { texto: 'Si igual le llega, no está solo: un medio aprieta por delante y el central por detrás.', balon: 'r7', mueve: { MD: [58, 62], CT: [52, 78] }, resalta: ['MD', 'CT'] },
      { texto: 'Robamos. Y como estaban por dentro, quedan perfilados para dar el primer pase del contraataque.', balon: 'MD', lineas: [['MD', 'DC']] },
    ],
    claves: ['Sin balón miro dos cosas: la pelota y al nueve rival.', 'Tapar un pase vale tanto como hacer un quite.'],
    fuentes: ['futsat', 'arda'],
  },
  {
    id: 'mc-girar-1321',
    nivel: 'posicion',
    puestos: ['medio'],
    titulo: 'Medio: girar o jugar de cara',
    resumen: 'Mirar antes de recibir decide la jugada.',
    inicio: { AR: [50, 93], LI: [14, 66], CT: [50, 80], LD: [86, 66], MI: [42, 62], MD: [62, 50], DC: [50, 30], r5: [46, 48] },
    balon: 'CT',
    pasos: [
      { texto: 'Vas a recibir de espaldas al arco rival. Antes de que llegue el balón, mira por encima del hombro: ¿vienen o no?', mueve: { MI: [42, 66] }, resalta: ['MI'], lineas: [['CT', 'MI']] },
      { texto: 'Caso uno: te vienen encima. No gires: juega de cara, a un toque.', balon: 'MI', mueve: { r5: [44, 58] } },
      { texto: 'Devuelves al central y te mueves al otro lado. El rival que te siguió dejó un hueco a su espalda.', balon: 'CT', mueve: { MI: [32, 54] } },
      { texto: 'Caso dos: ahora nadie te aprieta. Recibe con la pierna lejana y gira en el mismo control.', balon: 'MI' },
      { texto: 'De frente ves todo: pase al otro medio entre líneas o al lateral libre. Un medio que gira hace avanzar a todo el equipo.', balon: 'MD', mueve: { MD: [60, 42] }, lineas: [['MI', 'LI']] },
    ],
    claves: ['Mirar antes de recibir decide todo.', 'Con presión, de cara; sin presión, giro.'],
    fuentes: ['arda', 'futsat'],
  },
  {
    id: 'del-area-1321',
    nivel: 'posicion',
    puestos: ['delantero'],
    titulo: 'Delantero: moverse en el área',
    resumen: 'Alejarse para llegar: el desmarque antes del centro.',
    inicio: { AR: [50, 90], LI: [30, 56], CT: [50, 62], LD: [88, 32], MI: [38, 36], MD: [64, 34], DC: [50, 24], r1: [50, 5], r2: [44, 17], r3: [58, 18] },
    balon: 'LD',
    pasos: [
      { texto: 'El lateral llega por la banda y viene el centro. Si esperas parado en el área, el defensa te tiene controlado.', resalta: ['DC'] },
      { texto: 'Primero aléjate: un par de pasos hacia el segundo palo, fuera de la vista de tu marcador.', mueve: { DC: [40, 25], LD: [90, 18] } },
      { texto: 'Cuando el lateral levanta la cabeza, pica al primer palo por delante del defensa. Ese cambio de dirección es el desmarque.', mueve: { DC: [57, 10], r3: [64, 17] } },
      { texto: 'Llega el pase y defines de primera. En el área no hay tiempo para controlar.', balon: 'DC' },
      { texto: 'Tu carrera además arrastra a los defensas: el segundo palo y el punto penal quedan libres para los medios que llegan.', mueve: { MI: [36, 13], MD: [50, 27], r2: [49, 16] }, zonas: [[28, 6, 14, 14], [43, 20, 14, 13]] },
    ],
    claves: ['Alejarse para llegar: nunca esperar el centro parado.', 'Primer palo por delante del defensa, y de primera.'],
    fuentes: ['wanceulen', 'futsat'],
  },
  {
    id: 'del-pivote-1321',
    nivel: 'posicion',
    puestos: ['delantero'],
    titulo: 'Delantero: aguantar y descargar',
    resumen: 'Ser la salida del equipo cuando nos presionan.',
    inicio: { AR: [50, 93], LI: [20, 72], CT: [50, 80], LD: [80, 72], MI: [40, 58], MD: [62, 56], DC: [50, 34], r2: [50, 26], r5: [44, 46], r7: [50, 68] },
    balon: 'CT',
    pasos: [
      { texto: 'Nos presionan y el central no tiene pase corto. La salida eres tú: balón largo al delantero.', mueve: { r7: [50, 72] }, resalta: ['DC'], lineas: [['CT', 'DC']] },
      { texto: 'Antes de que llegue, busca el contacto: apoya el cuerpo en el defensa y ponte de lado, con el balón en la pierna lejana.', balon: 'DC', mueve: { DC: [52, 38], r2: [51, 30] } },
      { texto: 'No intentes girar con el defensa encima. Aguanta dos segundos: es lo que necesitan los medios para llegar.', mueve: { MI: [36, 46], MD: [64, 46], r5: [46, 54] } },
      { texto: 'Descarga de cara al medio que llega de frente y gira hacia el arco. Tocar y moverse también es para el nueve.', balon: 'MD', mueve: { DC: [60, 24], r2: [50, 32] } },
      { texto: 'El medio abre al lateral que sube y tú ya vas al área. De un pelotazo sacamos un ataque.', balon: 'LD', mueve: { LD: [88, 34], DC: [58, 14] } },
    ],
    claves: ['De espaldas: cuerpo, aguante y pase fácil.', 'Descargar y atacar el área: no quedarse mirando.'],
    fuentes: ['wanceulen', 'entrenador'],
  },
  // ─────────────────────── NUEVAS: SITUACIONES DEL PARTIDO ───────────────────────
  {
    id: 'lat-ofensivo',
    nivel: 'posicion',
    puestos: ['lateral', 'banda'],
    titulo: 'Lateral ofensivo: pasar al ataque',
    resumen: 'Subir por fuera, recibir corriendo y centrar atrás.',
    inicio: { AR: [50, 93], LI: [22, 72], CT: [50, 78], LD: [80, 66], MI: [40, 54], MD: [64, 50], DC: [50, 30], r1: [50, 6], r2: [38, 22], r3: [62, 22], r4: [18, 40], r5: [48, 38], r6: [78, 40], r7: [52, 60] },
    balon: 'MD',
    pasos: [
      { texto: 'Tenemos el balón en el medio y el rival se cierra por dentro. Es tu momento: el carril de afuera está libre.', resalta: ['LD'], zonas: [[84, 20, 14, 40]] },
      { texto: 'Sube por fuera, pegado a la línea. Mientras subes, el central y el otro lateral se corren para cuidar tu espalda.', mueve: { LD: [90, 40], r6: [82, 34], LI: [34, 72], CT: [58, 76] }, lineas: [['LI', 'CT']] },
      { texto: 'El medio te la mete al espacio, por delante y no a los pies. Recibes corriendo, sin frenar.', mueve: { LD: [88, 24], r6: [80, 30] }, balon: 'LD' },
      { texto: 'Ya en el fondo, levanta la cabeza: el delantero ataca el primer palo y el otro medio llega al punto penal.', mueve: { DC: [56, 12], MI: [32, 24], r2: [46, 14], r3: [62, 16] } },
      { texto: 'Centro atrás, raso, al que llega de frente. Es el pase más difícil de defender.', balon: 'MI', resalta: ['MI'] },
    ],
    claves: ['Subir cuando el balón está en el medio y tu carril está libre.', 'Recibir corriendo y centrar atrás, raso.'],
    fuentes: ['wanceulen', 'futsat'],
  },
  {
    id: 'lat-defensivo',
    nivel: 'posicion',
    puestos: ['lateral', 'defensa'],
    titulo: 'Lateral defensivo: el que se queda',
    resumen: 'Cuando sube un lateral, el otro cierra y cuida.',
    inicio: { AR: [50, 93], LI: [22, 74], CT: [50, 80], LD: [82, 50], MI: [40, 56], MD: [62, 48], DC: [50, 30], r1: [50, 6], r2: [38, 22], r3: [64, 24], r4: [20, 40], r5: [50, 36], r6: [78, 36], r7: [46, 62] },
    balon: 'LD',
    pasos: [
      { texto: 'El lateral derecho subió al ataque. Tú eres el lateral del otro lado, y tu trabajo ahora es quedarte.', resalta: ['LI'] },
      { texto: 'Ciérrate hacia el centro y forma pareja con el central. Si perdemos el balón, ya estamos parados.', mueve: { LI: [38, 72], CT: [60, 76] }, lineas: [['LI', 'CT']] },
      { texto: 'Vigila al delantero rival: si se va hacia tu lado, es tuyo. Nunca lo dejes solo a la espalda de nadie.', mueve: { r7: [34, 64] }, resalta: ['r7'] },
      { texto: 'Perdemos el balón arriba y el rival busca rápido a su delantero.', mueve: { r6: [80, 44] }, balon: 'r6' },
      { texto: 'Como no subiste, llegas antes: anticipas por delante y cortas el pase.', mueve: { LI: [36, 62], r7: [30, 67] }, balon: 'LI' },
      { texto: 'Ahora sí: la tocas con el medio y el lateral que había subido vuelve a su lugar.', balon: 'MI', mueve: { LD: [78, 70] } },
    ],
    claves: ['Si sube un lateral, el otro se queda y se cierra.', 'Tu marca es el delantero que cae a tu lado.'],
    fuentes: ['wanceulen', 'futsat'],
  },
  {
    id: '1321-perdiendo',
    nivel: '1321',
    titulo: 'Vamos perdiendo: arriesgar con orden',
    resumen: 'Más gente arriba sin regalar la espalda.',
    inicio: { ...BASE_1321, DC: [50, 36], r1: [50, 6], r2: [38, 18], r3: [62, 18], r4: [24, 30], r5: [50, 28], r6: [76, 30], r7: [50, 46] },
    balon: 'CT',
    pasos: [
      { texto: 'Vamos perdiendo y quedan diez minutos. El rival se metió atrás: hay que arriesgar, pero con orden.', zonas: [[18, 12, 64, 24]] },
      { texto: 'Adelantamos todo: los laterales pasan a ser extremos y los dos medios se paran en campo rival.', mueve: { LI: [10, 36], LD: [90, 36], MI: [38, 40], MD: [62, 40], CT: [50, 62], AR: [50, 82] } },
      { texto: 'Atrás queda solo el central, y el arquero sale de su arco para jugar de último hombre. Es el riesgo que aceptamos.', resalta: ['CT', 'AR'], lineas: [['AR', 'CT']] },
      { texto: 'Balón a la banda y centro al área: con cuatro jugadores cerca del arco, algún rebote es nuestro.', balon: 'LD', mueve: { LD: [88, 24], r6: [82, 28], DC: [46, 12], MD: [68, 14], MI: [32, 24] } },
      { texto: 'Si despejan, el medio que quedó en la puerta del área remata o la vuelve a meter. Nunca dejamos de llegar.', balon: 'MI', mueve: { MI: [38, 34] } },
      { texto: 'Y si nos roban, presión inmediata o falta rápida: con tan poca gente atrás no podemos dejarlos salir jugando.', resalta: ['CT', 'AR'] },
    ],
    claves: ['Perdiendo: laterales arriba, medios en campo rival; central y arquero cuidan.', 'Muchos centros y siempre alguien al rebote.'],
    fuentes: ['entrenador', 'wanceulen'],
  },
  {
    id: '1321-ganando',
    nivel: '1321',
    titulo: 'Vamos ganando: cerrar el partido',
    resumen: 'Bloque junto, sin regalar el centro, y el balón como reloj.',
    inicio: { AR: [50, 93], LI: [24, 76], CT: [50, 80], LD: [76, 76], MI: [40, 62], MD: [60, 62], DC: [50, 40], r1: [50, 8], r2: [36, 40], r3: [64, 40], r4: [14, 50], r5: [50, 46], r6: [86, 50], r7: [50, 62] },
    balon: 'r5',
    pasos: [
      { texto: 'Vamos ganando por uno y quedan pocos minutos. Ahora manda el orden: nadie se va al ataque sin pensar.' },
      { texto: 'Bajamos el bloque: los tres de atrás juntos y los dos medios justo delante. El centro queda cerrado.', mueve: { LI: [32, 80], LD: [68, 80], CT: [50, 84], MI: [42, 68], MD: [58, 68], DC: [50, 52] }, zonas: [[28, 62, 44, 28]] },
      { texto: 'Que tiren de lejos si quieren: lo peligroso es el pase al área. Tapamos de pie, sin tirarnos al suelo.', mueve: { r4: [18, 60] }, balon: 'r4' },
      { texto: 'Recuperamos el balón. Desde ahora, el balón es nuestro reloj.', mueve: { LI: [22, 66], r4: [16, 62] }, balon: 'LI' },
      { texto: 'Pases seguros, al pie y sin apuro. Cada pase que damos es tiempo que el rival no tiene.', balon: 'MI' },
      { texto: 'Si no hay pase, el balón va a la banda y lejos de nuestro arco. Un saque de banda en campo rival también es tiempo.', balon: [94, 34], mueve: { DC: [80, 36] } },
    ],
    claves: ['Ganando: bloque junto y sin regalar el centro.', 'Con el balón, pases seguros y lejos de nuestro arco.'],
    fuentes: ['entrenador', 'futsat'],
  },
  {
    id: '1321-senales-presion',
    nivel: '1321',
    titulo: 'Cuándo salir a presionar arriba',
    resumen: 'Las señales que dicen: ¡ahora!',
    inicio: { AR: [50, 90], LI: [24, 66], CT: [50, 72], LD: [76, 66], MI: [40, 50], MD: [60, 50], DC: [50, 34], r1: [50, 7], r2: [30, 18], r3: [70, 18], r4: [16, 36], r5: [50, 26], r6: [84, 36], r7: [50, 58] },
    balon: 'r1',
    pasos: [
      { texto: 'Presionar arriba cansa y deja espacios atrás. Por eso no salimos siempre: salimos cuando hay una señal.' },
      { texto: 'Primera señal: el pase va hacia un costado. La línea de cal es un defensor más, y el rival tiene menos salidas.', balon: 'r2', mueve: { r2: [20, 22] } },
      { texto: '¡Vamos! El delantero sale tapando la vuelta al arquero, y los medios saltan a sus marcas más cercanas.', mueve: { DC: [26, 16], MI: [24, 34], MD: [54, 30] }, resalta: ['DC', 'MI', 'MD'] },
      { texto: 'Segunda señal: un pase hacia atrás o un mal control. El rival está mirando su propio arco: es el momento de apretar.', balon: 'r1', mueve: { DC: [40, 12] } },
      { texto: 'Tercera señal: el rival recibe de espaldas. Llegamos por detrás, sin falta, y lo obligamos a devolverla.', resalta: ['r5', 'MD'], lineas: [['MD', 'r5']] },
      { texto: 'Si no hay señal, nadie sale solo: volvemos al bloque y esperamos. Presionar uno solo es regalar espacio.', mueve: { DC: [50, 36], MI: [40, 50], MD: [60, 50] } },
    ],
    claves: ['Se presiona con señal: pase a la banda, pase atrás, mal control o rival de espaldas.', 'Salimos todos juntos o no sale nadie.'],
    fuentes: ['futsat', 'entrenador'],
  },
  {
    id: '1321-corner-contra',
    nivel: '1321',
    titulo: 'Córner en contra',
    resumen: 'Cada uno en su lugar antes del centro.',
    inicio: { AR: [48, 95], LI: [40, 88], CT: [50, 86], LD: [58, 93], MI: [56, 78], MD: [44, 78], DC: [66, 70], r1: [50, 6], r2: [36, 70], r3: [60, 84], r4: [44, 84], r5: [52, 74], r6: [96, 97], r7: [64, 90] },
    balon: 'r6',
    pasos: [
      { texto: 'Córner en contra. En fútbol 7 aquí se pierden muchos partidos, así que cada uno sabe su lugar antes de que patee.' },
      { texto: 'Uno al primer palo: todo balón que pase por ahí es suyo. El arquero manda en el área chica.', resalta: ['LD', 'AR'] },
      { texto: 'Los demás marcan a un rival, siempre entre él y el arco, viendo el balón y al rival a la vez.', resalta: ['CT', 'LI', 'MI', 'MD'], lineas: [['CT', 'r3'], ['LI', 'r4'], ['MI', 'r5']] },
      { texto: 'El delantero se queda afuera. Así el rival tiene que dejar a alguien atrás, y nosotros tenemos salida.', resalta: ['DC'] },
      { texto: 'Viene el centro. El que está mejor parado ataca el balón y lo despeja lejos y hacia afuera, nunca al centro.', balon: 'CT' },
      { texto: 'Despeje a la banda y salimos todos hacia arriba. El delantero ya está listo para el contraataque.', balon: 'DC', mueve: { MI: [58, 62], MD: [42, 64] } },
    ],
    claves: ['Cada uno en su lugar antes del centro: primer palo, marcas y uno afuera.', 'Despejar lejos y hacia la banda, nunca al centro.'],
    fuentes: ['entrenador', 'wanceulen'],
  },
  {
    id: '1321-repliegue',
    nivel: '1321',
    titulo: 'Nos contraatacan: volver y temporizar',
    resumen: 'Ganar tiempo atrás mientras vuelve el equipo.',
    inicio: { AR: [50, 93], LI: [14, 40], CT: [50, 62], LD: [86, 42], MI: [40, 30], MD: [62, 34], DC: [54, 18], r1: [50, 6], r2: [44, 24], r3: [68, 22], r4: [24, 46], r5: [48, 44], r6: [76, 50], r7: [50, 56] },
    balon: 'r4',
    pasos: [
      { texto: 'Perdimos el balón arriba y nos salen rápido: tres contra el central. Lo primero no es correr al balón.', resalta: ['r4', 'r5', 'r7', 'CT'] },
      { texto: 'El central no sale a ciegas: retrocede de frente, despacio, cerrando el medio. Cada segundo que gana vale oro.', mueve: { CT: [50, 72], r4: [28, 58], r7: [50, 64] } },
      { texto: 'Mientras, todos vuelven a toda velocidad por el camino más corto: hacia nuestro arco, no hacia el balón.', mueve: { MI: [40, 56], MD: [60, 54], LI: [20, 60], LD: [78, 58] } },
      { texto: 'El rival se va por la banda. El central lo empuja hacia afuera y el lateral que volvió lo encara. Ya no son tres contra uno.', mueve: { r4: [20, 70], LI: [26, 76], CT: [44, 76] }, resalta: ['LI', 'CT'] },
      { texto: 'Recuperamos. Volver rápido cuesta piernas, pero cuesta menos que un gol en contra.', balon: 'LI', mueve: { r4: [18, 72] } },
    ],
    claves: ['Al perder: el de atrás temporiza y todos vuelven hacia el arco.', 'Mandar el ataque a la banda y llegar con más gente.'],
    fuentes: ['futsat', 'wanceulen'],
  },
  {
    id: '1321-saque-banda',
    nivel: '1321',
    titulo: 'Saque de banda a favor',
    resumen: 'Dos opciones y sacar rápido.',
    inicio: { AR: [50, 92], LI: [3, 50], CT: [50, 74], LD: [74, 62], MI: [22, 44], MD: [50, 46], DC: [44, 28], r1: [50, 6], r2: [38, 22], r3: [62, 24], r4: [16, 38], r5: [40, 44], r6: [70, 40], r7: [46, 60] },
    balon: 'LI',
    pasos: [
      { texto: 'Saque de banda a favor. Parece un trámite, pero si todos se quedan quietos, lo perdemos.' },
      { texto: 'Dos se mueven a la vez: uno viene a pedirla corta, al pie, y otro pica a la espalda del defensa.', mueve: { MI: [12, 56], MD: [28, 30], r4: [14, 46] }, lineas: [['LI', 'MI'], ['LI', 'MD']] },
      { texto: 'Saca al pie del que vino a buscarla.', balon: 'MI' },
      { texto: 'Devolución de primera al que sacó, que ya entró a la cancha. Su marcador quedó mirando.', balon: 'LI', mueve: { LI: [8, 40] } },
      { texto: 'Si se cierran, el pase largo es para el que picó. Y siempre saca rápido: un saque lento le da tiempo a todos.', balon: 'MD', mueve: { MD: [26, 22] } },
    ],
    claves: ['Saque rápido y con dos opciones: una corta y una larga.', 'El que saca entra a jugar: devolución de primera.'],
    fuentes: ['entrenador', 'coachingmanual'],
  },
  {
    id: 'del-presion-1321',
    nivel: 'posicion',
    puestos: ['delantero'],
    titulo: 'Delantero: el primero en presionar',
    resumen: 'Correr en curva para llevar al rival hacia nuestra gente.',
    inicio: { AR: [50, 90], LI: [24, 64], CT: [50, 72], LD: [76, 64], MI: [40, 48], MD: [60, 48], DC: [50, 32], r1: [50, 6], r2: [32, 18], r3: [68, 18], r4: [16, 36], r5: [50, 24], r6: [84, 36], r7: [50, 56] },
    balon: 'r1',
    pasos: [
      { texto: 'El arquero rival tiene el balón. Tú eres el primer defensor: de cómo corras depende toda la presión.', resalta: ['DC'] },
      { texto: 'No vayas derecho al arquero. Corre en curva y tapa con tu espalda el pase al defensa del otro lado.', mueve: { DC: [58, 18] }, lineas: [['r1', 'r2']] },
      { texto: 'Así solo puede jugar hacia un lado, justo donde está nuestra gente.', balon: 'r2', mueve: { MI: [30, 32], LI: [18, 48] } },
      { texto: 'Sigue la presión sobre el defensa, sin tirarte. Con el lateral y el medio encima, no tiene salida.', mueve: { DC: [38, 16], r2: [26, 22], LI: [22, 42] } },
      { texto: 'Pase forzado y lo robamos arriba, cerca de su arco. Por eso el nueve también defiende.', balon: 'MI', mueve: { MI: [30, 28] } },
    ],
    claves: ['Correr en curva: cerrar un pase mientras presionas.', 'Llevar el balón hacia la banda, donde están tus compañeros.'],
    fuentes: ['futsat', 'entrenador'],
  },
];

/**
 * El rival en su forma base, defendiendo el arco de arriba: arquero (r1), dos
 * defensas (r2, r3), tres medios (r4, r5, r6) y un delantero (r7).
 */
const BASE_RIVAL: Record<string, Pos> = {
  r1: [50, 6], r2: [36, 24], r3: [64, 24], r4: [16, 40], r5: [50, 38], r6: [84, 40], r7: [50, 56],
};

/** Distancia como se ve en pantalla: la cancha es más alta que ancha. */
const distancia = ([ax, ay]: Pos, [bx, by]: Pos) => Math.hypot((ax - bx) * 0.74, ay - by);

/**
 * Completa la cancha: si una lección se escribió con pocas fichas, agrega a los
 * que faltan de los dos equipos para que siempre se vean siete contra siete.
 * Los agregados se ubican en su puesto y acompañan al balón como un bloque,
 * sin pisar a nadie, así la jugada principal sigue igual.
 */
function completarEquipos(leccion: Leccion): Leccion {
  const nuestros = sirveEn(leccion, '1321') ? BASE_1321 : BASE;
  const base = { ...nuestros, ...BASE_RIVAL };
  const faltan = Object.keys(base).filter((id) => !(id in leccion.inicio));
  if (faltan.length === 0) return leccion;

  const estados = estadosDe(leccion);
  // Dónde va cada agregado en cada momento: su puesto corrido hacia el balón.
  const ubicados: Record<string, Pos>[] = [];
  for (const [i, estado] of estados.entries()) {
    const [bx, by] = posBalon(estado);
    const ocupados: Pos[] = [...Object.values(estado.pos), [bx, by]];
    const puestos: Record<string, Pos> = {};
    for (const id of faltan) {
      const [x, y] = base[id];
      const arquero = id === 'AR' || id === 'r1';
      const ideal: Pos = arquero
        ? [x + (bx - 50) * 0.15, y]
        : [x + (bx - 50) * 0.35, y + (by - 50) * 0.45];
      const anterior = i > 0 ? ubicados[i - 1][id] : ideal;
      // Lo más cerca posible de su lugar ideal sin quedar encima de otra ficha.
      let mejor: Pos | null = null;
      for (let radio = 0; radio <= 30 && !mejor; radio += 3) {
        const candidatos: Pos[] = radio === 0 ? [ideal] : Array.from({ length: 16 }, (_, k) => {
          const a = (k / 16) * Math.PI * 2;
          return [ideal[0] + (Math.cos(a) * radio) / 0.74, ideal[1] + Math.sin(a) * radio];
        });
        const libres = candidatos
          .map(([cx, cy]): Pos => [Math.min(96, Math.max(4, cx)), Math.min(97, Math.max(3, cy))])
          .filter((c) => ocupados.every((o) => distancia(c, o) > 6.5));
        if (libres.length) mejor = libres.sort((a, b) => distancia(a, anterior) - distancia(b, anterior))[0];
      }
      const pos: Pos = mejor ? [Math.round(mejor[0]), Math.round(mejor[1])] : ideal;
      puestos[id] = pos;
      ocupados.push(pos);
    }
    ubicados.push(puestos);
  }

  return {
    ...leccion,
    inicio: { ...leccion.inicio, ...ubicados[0] },
    pasos: leccion.pasos.map((paso, i) => {
      const antes = ubicados[i];
      const despues = ubicados[i + 1];
      const mueve = Object.fromEntries(faltan.filter((id) => distancia(antes[id], despues[id]) > 0.5).map((id) => [id, despues[id]]));
      return Object.keys(mueve).length ? { ...paso, mueve: { ...paso.mueve, ...mueve } } : paso;
    }),
  };
}

export const LECCIONES: Leccion[] = ESCRITAS.map(completarEquipos);
