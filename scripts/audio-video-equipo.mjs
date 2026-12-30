/**
 * Mezcla el audio del video del equipo: música, dos frases y la ovación del cierre.
 *
 *   node scripts/audio-video-equipo.mjs
 *
 * Deja public/audio/wrapped/video-equipo.m4a, de 30 segundos justos. Los tiempos
 * calzan con PORTADA y CIERRE de src/pages/wrapped/escenasVideo.ts.
 */
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ffmpeg } from './voz-local.mjs';

const carpeta = fileURLToPath(new URL('../public/audio/wrapped/', import.meta.url));
const de = (n) => join(carpeta, n);
const MUSICA_DESDE = 45.7; // compás 17: ya entraron las cuerdas y viene la subida
const baja = (a, b) => `between(t,${a},${b})`;

ffmpeg(['-y', '-ss', String(MUSICA_DESDE), '-t', '30', '-i', de('musica.mp3'), '-i', de('voz-equipo-portada.mp3'), '-i', de('voz-proximo.mp3'), '-i', de('ovacion.mp3'),
  '-filter_complex', [
    `[0:a]aformat=channel_layouts=stereo,volume='if(${baja(0.5, 4.2)}+${baja(25, 29.2)},0.3,0.75)':eval=frame,afade=t=in:d=0.4,afade=t=out:st=28.8:d=1.2[m]`,
    '[1:a]aformat=channel_layouts=stereo,adelay=600:all=1[a]',
    '[2:a]aformat=channel_layouts=stereo,adelay=25200:all=1[b]',
    '[3:a]aformat=channel_layouts=stereo,volume=0.45,adelay=24500:all=1[o]',
    '[m][a][b][o]amix=inputs=4:duration=first:normalize=0,alimiter=limit=0.9,apad,atrim=0:30[s]',
  ].join(';'),
  '-map', '[s]', '-t', '30', '-ar', '44100', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', de('video-equipo.m4a')]);
