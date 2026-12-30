/**
 * Narración del Wrapped, una frase por lámina, con VoiceStudio en este computador.
 *
 *   node scripts/voz-wrapped.mjs [id…]     (sin ids: todas)
 *
 * Deja public/audio/wrapped/voz-<id>.mp3 y las duraciones (ms) en
 * src/lib/wrappedVoz.json, que alargan la lámina si la frase es larga. Las frases
 * no llevan nombres, cifras ni género: sirven para cualquier jugador y cualquier año.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ffmpeg, toma } from './voz-local.mjs';

const FRASES = {
  portada: 'Esto no es solo fútbol. Es tu año. Y vale la pena volver a vivirlo.',
  partidos: 'Cada punto es un día en que pudiste quedarte en casa, y elegiste a tu equipo.',
  mes: 'Hubo frío. Hubo cansancio. Y aun así, volviste.',
  goles: '¿Te acuerdas de ese abrazo después del gol? Eso no se borra.',
  mejor: 'Y hubo un partido que fue todo tuyo.',
  triunfos: 'Se gana y se pierde. Pero siempre en equipo.',
  votos: 'Cuando terminó el partido, tus compañeros pensaron en ti.',
  socio: 'Nadie llega lejos sin alguien al lado.',
  sello: 'Así te va a recordar este año.',
  gracias: 'Gracias por cada pase, cada carrera y cada abrazo. Este equipo es mejor porque estás tú.',
  proximo: 'Lo mejor todavía no se juega. Nos vemos en la cancha. Vamos por más.',
  'sin-partidos': 'Tu lugar en el equipo sigue ahí. Te esperamos.',
  // Wrapped del equipo
  'equipo-portada': 'Este año no lo jugó una sola persona. Lo jugamos todos.',
  'equipo-partidos': 'Semana a semana, alguien dijo: yo voy. Y así se hizo un equipo.',
  'equipo-presentes': 'Hay gente que no falla nunca.',
  'equipo-figura': 'Cuando el partido pidió una figura, alguien apareció.',
  'equipo-torneo': 'Y llegó el torneo. Una sola camiseta, y todos adentro.',
  'equipo-juntas': 'Porque el partido termina, pero el equipo no.',
  'equipo-plantel': 'Un equipo no es una lista de nombres. Es toda esta gente.',
  'equipo-gracias': 'Gracias a cada persona que se puso esta camiseta. Esto lo hicimos juntos.',
};

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const carpeta = join(raiz, 'public', 'audio', 'wrapped');
const indice = join(raiz, 'src', 'lib', 'wrappedVoz.json');
const duraciones = existsSync(indice) ? JSON.parse(readFileSync(indice, 'utf8')) : {};
const tmp = mkdtempSync(join(tmpdir(), 'voz-wrapped-'));
mkdirSync(carpeta, { recursive: true });
const recorte = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05';

for (const id of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(FRASES)) {
  const wav = join(tmp, `${id}.wav`);
  const mp3 = join(carpeta, `voz-${id}.mp3`);
  const nota = toma(FRASES[id], wav, process.env.VOZ_LOCAL ?? 'Spanish Explainer', 5);
  if (nota < 0.75) throw new Error(`${id}: la voz no se entiende (${Math.round(nota * 100)} %)`);
  ffmpeg(['-y', '-i', wav, '-af', `${recorte},areverse,${recorte},areverse,loudnorm=I=-16:TP=-1.5`, '-ar', '44100', '-ac', '1', '-b:a', '64k', mp3]);
  const largo = ffmpeg(['-i', mp3, '-f', 'null', '-']).match(/Duration: (\d+):(\d+):([\d.]+)/).slice(1).reduce((t, v) => t * 60 + Number(v), 0);
  duraciones[id] = Math.round(largo * 1000);
  writeFileSync(indice, `${JSON.stringify(duraciones, null, 2)}\n`);
  console.log(`${id}: ${(largo).toFixed(1)} s, se entiende ${Math.round(nota * 100)} %`);
}
rmSync(tmp, { recursive: true, force: true });
