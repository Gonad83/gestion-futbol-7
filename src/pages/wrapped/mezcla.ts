/** El sonido del video: lo mismo que hace sonido.ts mientras se ve la historia, pero de una vez. */
import duraciones from '../../lib/wrappedVoz.json';
import type { Lamina } from './Reproductor';
import { MUSICA, MUSICA_CON_VOZ, ruta } from './sonido';

/** Segundos que una lámina se queda en pantalla. */
export const segundosDe = (l: Pick<Lamina, 'voz' | 'ovacion' | 'minimo'>) =>
  Math.max(l.minimo ?? 7000, (l.voz ? duraciones[l.voz] : 0) + (l.ovacion ? 3000 : 2300)) / 1000;

const MUESTRAS = 44100;

export async function mezclar(laminas: Lamina[], senal: AbortSignal): Promise<AudioBuffer> {
  const total = laminas.reduce((s, l) => s + segundosDe(l), 0);
  const ctx = new OfflineAudioContext(2, Math.ceil(total * MUESTRAS), MUESTRAS);
  const nombres = ['musica', 'ovacion', ...new Set(laminas.flatMap((l) => (l.voz ? [`voz-${l.voz}`] : [])))];
  // Si un archivo falla, esa parte queda en silencio, igual que en la app.
  const audios = new Map(await Promise.all(nombres.map(async (n) => [n, await fetch(ruta(n), { signal: senal })
    .then((r) => (r.ok ? r.arrayBuffer() : null)).then((d) => (d ? ctx.decodeAudioData(d) : null)).catch(() => null)] as const)));
  senal.throwIfAborted();

  const salida = ctx.createGain();
  salida.gain.setValueAtTime(0.9, Math.max(0, total - 2));
  salida.gain.linearRampToValueAtTime(0, total);
  salida.connect(ctx.destination);
  const sonar = (nombre: string, cuando: number, destino: AudioNode, volumen = 1, repite = false) => {
    const buffer = audios.get(nombre);
    if (!buffer) return 0;
    const nivel = ctx.createGain();
    nivel.gain.value = volumen;
    nivel.connect(destino);
    const fuente = ctx.createBufferSource();
    fuente.buffer = buffer;
    fuente.loop = repite;
    fuente.connect(nivel);
    fuente.start(cuando);
    return buffer.duration;
  };

  const musica = ctx.createGain();
  musica.gain.value = MUSICA;
  musica.connect(salida);
  sonar('musica', 0, musica, 1, true);
  let t = 0;
  for (const l of laminas) {
    if (l.ovacion) sonar('ovacion', t + 0.1, salida, 0.6);
    if (l.voz) {
      const habla = t + (l.ovacion ? 1.4 : 0.7);
      const dura = sonar(`voz-${l.voz}`, habla, salida);
      if (dura) {
        musica.gain.setTargetAtTime(MUSICA_CON_VOZ, t, 0.2);
        musica.gain.setTargetAtTime(MUSICA, habla + dura, 0.4);
      }
    }
    t += segundosDe(l);
  }
  return ctx.startRendering();
}
