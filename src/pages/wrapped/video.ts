/**
 * Crea en el propio celular el video del Wrapped: las mismas láminas, tiempos, voces y
 * música que se ven en la app (ver capturar.tsx y mezcla.ts), en MP4 (H.264 y AAC),
 * que es lo que aceptan WhatsApp e Instagram.
 */
import { abrirEstudio, ALTO, ANCHO, type Captura, type Pieza } from './capturar';
import { mezclar, segundosDe } from './mezcla';
import { Cancha, type Lamina } from './Reproductor';
import { createElement } from 'react';

const CUADROS = 30;
const FORMATO = { width: ANCHO, height: ALTO, bitrate: 2_500_000 };
type Ctx = CanvasRenderingContext2D;
const suave = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 4;

function ponerPieza(ctx: Ctx, p: Pieza, t: number, escala: number, quieta: boolean) {
  const s = quieta ? 1 : suave((t - p.espera) / (p.entra === 'crece' ? 0.45 : 0.5));
  if (s <= 0) return 0;
  const { width: w, height: h } = p.imagen;
  ctx.globalAlpha = s;
  if (p.entra === 'crece') {
    const k = 0.6 + 0.4 * s;
    ctx.drawImage(p.imagen, p.x + (w * (1 - k)) / 2, p.y + (h * (1 - k)) / 2, w * k, h * k);
  } else ctx.drawImage(p.imagen, p.x, p.y + (1 - s) * 18 * escala);
  ctx.globalAlpha = 1;
  return s;
}

function dibujar(ctx: Ctx, c: Captura, antes: Captura | null, t: number, dura: number, i: number, cuantas: number) {
  ctx.globalAlpha = 1;
  ctx.fillStyle = c.fondo;
  ctx.fillRect(0, 0, ANCHO, ALTO);
  if (antes && t < 0.35) { ctx.globalAlpha = 1 - suave(t / 0.35); ctx.fillStyle = antes.fondo; ctx.fillRect(0, 0, ANCHO, ALTO); ctx.globalAlpha = 1; }
  if (c.cancha) ctx.drawImage(c.cancha, 0, 0);
  if (c.retrato) {
    const { imagen, x, y } = c.retrato;
    const k = 1 + 0.12 * (1 - (1 - Math.min(1, t / 12)) ** 2);
    const w = imagen.width * k, h = imagen.height * k;
    ctx.drawImage(imagen, x - (w - imagen.width) / 2, y - (h - imagen.height) / 2, w, h);
    // El mismo degradado de .wr-retrato::after.
    const velo = ctx.createLinearGradient(0, 0, 0, ALTO);
    velo.addColorStop(0, 'rgba(16,20,26,.6)'); velo.addColorStop(0.25, 'rgba(16,20,26,.05)');
    velo.addColorStop(0.5, 'rgba(16,20,26,.3)'); velo.addColorStop(0.88, '#10141a');
    ctx.fillStyle = velo;
    ctx.fillRect(0, 0, ANCHO, ALTO);
  }
  // La portada parte completa: su primer cuadro es la miniatura en WhatsApp.
  const entradas = c.piezas.map((p) => ponerPieza(ctx, p, t, c.escala, i === 0));
  for (const n of c.cuentas) {
    const s = entradas[n.pieza];
    if (!s) continue;
    ctx.globalAlpha = s;
    ctx.fillStyle = n.color;
    ctx.font = n.font;
    let x = n.x;
    const hueco = ctx.measureText('0').width;
    for (const cifra of String(Math.round(n.valor * (1 - (1 - Math.min(1, t / 1.3)) ** 3)))) {
      ctx.fillText(cifra, x + (hueco - ctx.measureText(cifra).width) / 2, n.y + (1 - s) * 18 * c.escala);
      x += n.paso;
    }
  }
  // Barra de avance, como en la historia.
  const lado = 14 * c.escala, aire = 4 * c.escala, grosor = 4 * c.escala;
  const largo = (ANCHO - lado * 2 - aire * (cuantas - 1)) / cuantas;
  ctx.fillStyle = c.tinta;
  for (let n = 0; n < cuantas; n++) {
    const x = lado + n * (largo + aire);
    ctx.globalAlpha = 0.25;
    ctx.fillRect(x, 12 * c.escala, largo, grosor);
    ctx.globalAlpha = 1;
    if (n <= i) ctx.fillRect(x, 12 * c.escala, n < i ? largo : largo * Math.min(1, t / dura), grosor);
  }
  if (i === cuantas - 1) {
    ctx.globalAlpha = 0.7;
    ctx.font = '700 28px Lexend, sans-serif';
    ctx.fillText('miclubpro.cl', 28 * c.escala, ALTO - 56);
    ctx.globalAlpha = 1;
  }
}

/** false cuando el navegador no sabe crear video (celulares muy antiguos). */
export async function puedeCrearVideo(): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined' || typeof OfflineAudioContext === 'undefined') return false;
  const { canEncodeVideo } = await import('mediabunny');
  return canEncodeVideo('avc', FORMATO).catch(() => false);
}

export async function crearVideo(laminas: Lamina[], avance: (fraccion: number) => void, senal: AbortSignal): Promise<Blob> {
  const [mb, sonido] = await Promise.all([
    import('mediabunny'),
    mezclar(laminas, senal),
    // Las fuentes vienen de Google Fonts; sin esto el canvas usaría otra.
    Promise.all(['700 20px Lexend', '900 20px Lexend', '600 20px Manrope', '700 20px Manrope'].map((f) => document.fonts?.load(f))).catch(() => {}),
  ]);
  // iPhone no sabía comprimir AAC hasta hace poco: en ese caso se baja un compresor propio.
  if (!(await mb.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: sonido.sampleRate, bitrate: 128_000 }))) (await import('@mediabunny/aac-encoder')).registerAacEncoder();

  const lienzo = document.createElement('canvas');
  lienzo.width = ANCHO;
  lienzo.height = ALTO;
  const ctx = lienzo.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Este navegador no puede crear el video.');

  const destino = new mb.BufferTarget();
  const salida = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: destino });
  const video = new mb.CanvasSource(lienzo, { codec: 'avc', bitrate: FORMATO.bitrate, keyFrameInterval: 2 });
  salida.addVideoTrack(video, { frameRate: CUADROS });
  const pista = new mb.AudioBufferSource({ codec: 'aac', bitrate: 128_000 });
  salida.addAudioTrack(pista);
  const estudio = abrirEstudio();

  try {
    await salida.start();
    await pista.add(sonido);
    pista.close();
    const total = Math.round(laminas.reduce((s, l) => s + segundosDe(l), 0) * CUADROS);
    let n = 0, inicio = 0;
    let antes: Captura | null = null;
    for (const [i, l] of laminas.entries()) {
      const dura = segundosDe(l);
      const captura = await estudio.capturar(l, (trazo) => createElement(Cancha, { trazo }));
      for (; n < total && n / CUADROS < inicio + dura; n++) {
        senal.throwIfAborted();
        dibujar(ctx, captura, antes, n / CUADROS - inicio, dura, i, laminas.length);
        await video.add(n / CUADROS, 1 / CUADROS);
        if (n % 15 === 0) {
          avance(n / total);
          // Deja respirar a la pantalla para que se mueva la barra.
          await new Promise((ok) => setTimeout(ok));
        }
      }
      inicio += dura;
      antes = captura;
    }
    video.close();
    await salida.finalize();
  } catch (e) {
    if (salida.state !== 'finalized') await salida.cancel().catch(() => {});
    throw e;
  } finally {
    estudio.cerrar();
  }
  avance(1);
  if (!destino.buffer) throw new Error('El video quedó vacío.');
  return new Blob([destino.buffer], { type: 'video/mp4' });
}
