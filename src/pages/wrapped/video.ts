/**
 * Crea en el propio celular el video del Wrapped: dibuja cada cuadro en un canvas, lo
 * comprime en H.264 y le suma el audio ya mezclado (public/audio/wrapped/video*.m4a).
 * El audio se copia tal cual, sin recomprimir: iPhone no sabía codificar AAC hasta hace poco.
 */
import { leerFoto } from '../../lib/tarjetaImagen';
import { DURACION, type Escena, type Tono, type Trazo } from './escenasVideo';

const W = 720;
const H = 1280;
const CUADROS = 30;
const MARGEN = 56;
const UTIL = W - MARGEN * 2;
const FORMATO = { width: W, height: H, bitrate: 3_500_000 };
const COLORES: Record<Tono, { fondo: string; tinta: string; acento: string }> = {
  noche: { fondo: '#10141a', tinta: '#ffffff', acento: '#44f3a9' },
  verde: { fondo: '#44f3a9', tinta: '#003822', acento: '#003822' },
  azul: { fondo: '#9acbff', tinta: '#00263f', acento: '#00263f' },
  oro: { fondo: '#ffd08b', tinta: '#3a2500', acento: '#3a2500' },
};
const MESES = ['E', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D'];

type Ctx = CanvasRenderingContext2D;
type Fotos = Map<string, ImageBitmap | null>;
const suave = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;
const lexend = (px: number) => `900 ${px}px Lexend, sans-serif`;
const manrope = (px: number) => `700 ${px}px Manrope, sans-serif`;

function partir(ctx: Ctx, texto: string, max: number): string[] {
  const lineas: string[] = [];
  let linea = '';
  for (const palabra of texto.split(/\s+/)) {
    const prueba = linea ? `${linea} ${palabra}` : palabra;
    if (linea && ctx.measureText(prueba).width > max) { lineas.push(linea); linea = palabra; } else linea = prueba;
  }
  return linea ? [...lineas, linea] : lineas;
}

/** Achica la letra hasta que ninguna palabra se salga y no pase de `tope` líneas. */
function encajar(ctx: Ctx, texto: string, desde: number, tope: number) {
  let px = desde;
  for (;;) {
    ctx.font = lexend(px);
    const lineas = partir(ctx, texto, UTIL);
    if (px <= 40 || (lineas.length <= tope && lineas.every((l) => ctx.measureText(l).width <= UTIL))) return { px, lineas };
    px -= 4;
  }
}

function cancha(ctx: Ctx, trazo: Trazo, tinta: string, t: number) {
  ctx.save();
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = tinta;
  ctx.lineWidth = 6;
  // Se acerca lento: da vida al fondo sin distraer.
  const zoom = 1 + t * 0.025;
  ctx.translate(W / 2, H / 2); ctx.scale(zoom, zoom); ctx.translate(-W / 2, -H / 2);
  ctx.beginPath();
  if (trazo === 'centro') {
    ctx.moveTo(-60, H / 2); ctx.lineTo(W + 60, H / 2);
    ctx.moveTo(W / 2 + 270, H / 2); ctx.arc(W / 2, H / 2, 270, 0, Math.PI * 2);
  } else if (trazo === 'area') {
    ctx.moveTo(70, -60); ctx.lineTo(70, 370); ctx.lineTo(W - 70, 370); ctx.lineTo(W - 70, -60);
    ctx.moveTo(215, -60); ctx.lineTo(215, 145); ctx.lineTo(W - 215, 145); ctx.lineTo(W - 215, -60);
    ctx.moveTo(W / 2 + 135, 370); ctx.arc(W / 2, 370, 135, 0, Math.PI);
  } else {
    ctx.moveTo(W - 40, -60); ctx.lineTo(W - 40, H - 40); ctx.lineTo(-60, H - 40);
    ctx.moveTo(W - 40, H - 220); ctx.arc(W - 40, H - 40, 180, -Math.PI / 2, Math.PI, true);
  }
  ctx.stroke();
  ctx.restore();
}

function foto(ctx: Ctx, imagen: ImageBitmap | null | undefined, nombre: string, x: number, y: number, lado: number, color: { fondo: string; tinta: string }) {
  const radio = lado / 2;
  ctx.fillStyle = color.tinta;
  ctx.beginPath(); ctx.arc(x + radio, y + radio, radio, 0, Math.PI * 2); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(x + radio, y + radio, radio - 9, 0, Math.PI * 2); ctx.clip();
  if (imagen) {
    const corte = Math.min(imagen.width, imagen.height);
    ctx.drawImage(imagen, (imagen.width - corte) / 2, (imagen.height - corte) / 2, corte, corte, x, y, lado, lado);
  } else {
    ctx.fillStyle = color.fondo;
    ctx.font = lexend(lado * 0.5);
    ctx.textAlign = 'center';
    ctx.fillText(nombre.trim().charAt(0).toUpperCase(), x + radio, y + radio + lado * 0.18);
    ctx.textAlign = 'left';
  }
  ctx.restore();
}

/** Una escena en su segundo `t`. Los bloques se apilan, centrados en el alto, y entran de a uno. */
function dibujarEscena(ctx: Ctx, e: Escena, t: number, fotos: Fotos) {
  const color = COLORES[e.tono];
  ctx.fillStyle = color.fondo;
  ctx.fillRect(0, 0, W, H);
  cancha(ctx, e.trazo, color.tinta, t);
  ctx.textBaseline = 'alphabetic';
  ctx.textAlign = 'left';

  const bloques: { alto: number; dibujar: (y: number, t: number) => void }[] = [];
  if (e.fotos) {
    const lado = e.fotoGrande ? 400 : e.fotos.length > 2 ? 230 : e.fotos.length > 1 ? 250 : 260;
    bloques.push({ alto: lado + 48, dibujar: (y, tb) => {
      e.fotos!.forEach((f, i) => {
        const escala = 0.7 + 0.3 * suave((tb - i * 0.12) / 0.6);
        const cx = MARGEN + i * (lado - 45) + lado / 2;
        ctx.save();
        ctx.translate(cx, y + lado / 2); ctx.scale(escala, escala); ctx.translate(-cx, -(y + lado / 2));
        foto(ctx, f.url ? fotos.get(f.url) : null, f.nombre, cx - lado / 2, y, lado, color);
        ctx.restore();
      });
    } });
  }
  const plantel = () => {
    const { lista, conNombre } = e.caras!;
    const columnas = conNombre ? 4 : lista.length > 12 ? 5 : 4;
    const ancho = UTIL / columnas;
    const lado = conNombre ? 116 : ancho - 12;
    const alto = lado + (conNombre ? 46 : 12);
    bloques.push({ alto: Math.ceil(lista.length / columnas) * alto + 24, dibujar: (y, tb) => {
      lista.forEach((f, i) => {
        const s = suave((tb - i * 0.05) / 0.4);
        if (s <= 0) return;
        const x = MARGEN + (i % columnas) * ancho + (conNombre ? (ancho - lado) / 2 : 0);
        const cy = y + Math.floor(i / columnas) * alto;
        const centro = x + lado / 2;
        ctx.save();
        ctx.translate(centro, cy + lado / 2); ctx.scale(s, s); ctx.translate(-centro, -(cy + lado / 2));
        foto(ctx, f.url ? fotos.get(f.url) : null, f.nombre, x, cy, lado, { fondo: color.fondo, tinta: color.acento });
        if (conNombre) {
          ctx.fillStyle = color.tinta;
          ctx.font = manrope(24);
          ctx.textAlign = 'center';
          ctx.fillText(f.nombre, centro, cy + lado + 28, ancho - 8);
          ctx.textAlign = 'left';
        }
        ctx.restore();
      });
    } });
  };
  if (e.caras && !e.caras.conNombre) plantel();
  if (e.numero !== undefined) {
    const n = e.numero;
    bloques.push({ alto: 270, dibujar: (y, tb) => {
      ctx.fillStyle = color.acento;
      ctx.font = lexend(320);
      ctx.fillText(String(Math.round(n * suave(tb / 1.2))), MARGEN - 12, y + 240);
    } });
  }
  if (e.antes) {
    const antes = e.antes;
    bloques.push({ alto: 52, dibujar: (y) => { ctx.fillStyle = color.tinta; ctx.font = manrope(34); ctx.fillText(antes, MARGEN, y + 32, UTIL); } });
  }
  {
    const { px, lineas } = encajar(ctx, e.titulo, e.id === 'sello' ? 120 : e.numero !== undefined ? 72 : 84, 4);
    const paso = px * 1.06;
    bloques.push({ alto: lineas.length * paso + 26, dibujar: (y) => {
      ctx.fillStyle = e.id === 'sello' ? color.acento : color.tinta;
      ctx.font = lexend(px);
      lineas.forEach((l, i) => ctx.fillText(l, MARGEN - 2, y + px * 0.84 + i * paso));
    } });
  }
  if (e.caras?.conNombre) plantel();
  if (e.puntos) {
    const puntos = e.puntos;
    const columnas = puntos <= 35 ? 7 : puntos <= 70 ? 10 : 13;
    const paso = Math.min(74, UTIL / columnas);
    const r = paso * 0.37;
    bloques.push({ alto: Math.ceil(puntos / columnas) * paso + 26, dibujar: (y, tb) => {
      for (let i = 0; i < puntos; i++) {
        const cx = MARGEN + r + (i % columnas) * paso;
        const cy = y + 20 + r + Math.floor(i / columnas) * paso;
        const s = suave((tb - (i / puntos) * 1.3) / 0.3);
        if (s > 0) { ctx.fillStyle = color.acento; ctx.beginPath(); ctx.arc(cx, cy, r * s, 0, Math.PI * 2); ctx.fill(); }
      }
    } });
  }
  if (e.barras) {
    const barras = e.barras;
    const max = Math.max(1, ...barras);
    bloques.push({ alto: 440, dibujar: (y, tb) => {
      const paso = UTIL / 12;
      ctx.textAlign = 'center';
      ctx.fillStyle = color.tinta;
      barras.forEach((n, i) => {
        const alto = Math.max(6, (n / max) * 320 * suave((tb - i * 0.05) / 0.7));
        const alfa = ctx.globalAlpha;
        ctx.globalAlpha = alfa * (n === max ? 1 : 0.4);
        ctx.beginPath(); ctx.roundRect(MARGEN + i * paso + 5, y + 375 - alto, paso - 10, alto, [10, 10, 0, 0]); ctx.fill();
        ctx.globalAlpha = alfa;
        ctx.font = manrope(24);
        ctx.fillText(MESES[i], MARGEN + (i + 0.5) * paso, y + 410);
        if (n === max) ctx.fillText(String(n), MARGEN + (i + 0.5) * paso, y + 365 - alto);
      });
      ctx.textAlign = 'left';
    } });
  }
  if (e.texto) {
    ctx.font = manrope(38);
    const lineas = partir(ctx, e.texto, UTIL);
    bloques.push({ alto: lineas.length * 52, dibujar: (y) => { ctx.fillStyle = color.tinta; ctx.font = manrope(38); lineas.forEach((l, i) => ctx.fillText(l, MARGEN, y + 38 + i * 52)); } });
  }
  if (e.cifras) {
    const cifras = e.cifras;
    bloques.push({ alto: Math.ceil(cifras.length / 2) * 150, dibujar: (y) => {
      cifras.forEach((c, i) => {
        const cx = MARGEN + (i % 2) * (UTIL / 2);
        const cy = y + Math.floor(i / 2) * 150;
        ctx.fillStyle = color.tinta;
        ctx.font = lexend(88); ctx.fillText(c.valor, cx - 3, cy + 84);
        ctx.font = manrope(32); ctx.fillText(c.texto, cx, cy + 126);
      });
    } });
  }

  const total = bloques.reduce((s, b) => s + b.alto, 0);
  let y = Math.max(110, (H - total) / 2);
  bloques.forEach((b, i) => {
    // La portada parte ya completa: su primer cuadro es la miniatura en WhatsApp.
    const tb = e.id === 'portada' ? 9 : t - 0.25 - i * 0.13;
    const s = suave(tb / 0.5);
    if (s > 0) {
      ctx.save();
      ctx.globalAlpha = s;
      b.dibujar(y + (1 - s) * 40, tb);
      ctx.restore();
    }
    y += b.alto;
  });
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = color.tinta;
  ctx.font = lexend(26);
  ctx.fillText('miclubpro.cl', MARGEN, H - 60);
  ctx.restore();
}

/** El cuadro del segundo `t` del video. Cada escena entra como un círculo que se abre. */
export function dibujarCuadro(ctx: Ctx, escenas: Escena[], t: number, fotos: Fotos) {
  let inicio = 0;
  let i = 0;
  while (i < escenas.length - 1 && t >= inicio + escenas[i].segundos) inicio += escenas[i++].segundos;
  const dentro = t - inicio;
  const corte = 0.45;
  if (i > 0 && dentro < corte) {
    dibujarEscena(ctx, escenas[i - 1], escenas[i - 1].segundos + dentro, fotos);
    ctx.save();
    ctx.beginPath();
    ctx.arc(i % 2 ? 0 : W, H, suave(dentro / corte) * Math.hypot(W, H) + 1, 0, Math.PI * 2);
    ctx.clip();
    dibujarEscena(ctx, escenas[i], dentro, fotos);
    ctx.restore();
  } else dibujarEscena(ctx, escenas[i], dentro, fotos);
}

export async function prepararFotos(escenas: Escena[]): Promise<Fotos> {
  const urls = [...new Set(escenas.flatMap((e) => [...(e.fotos ?? []), ...(e.caras?.lista ?? [])]).flatMap((f) => (f.url ? [f.url] : [])))];
  return new Map(await Promise.all(urls.map(async (u) => [u, await leerFoto(u)] as const)));
}

/** false cuando el navegador no sabe crear video (celulares muy antiguos). */
export async function puedeCrearVideo(): Promise<boolean> {
  if (typeof VideoEncoder === 'undefined') return false;
  const { canEncodeVideo } = await import('mediabunny');
  return canEncodeVideo('avc', FORMATO).catch(() => false);
}

export async function crearVideo(escenas: Escena[], audioDe: 'video' | 'video-equipo', avance: (fraccion: number) => void, senal: AbortSignal): Promise<Blob> {
  const [mb, fotos, audio] = await Promise.all([
    import('mediabunny'),
    prepararFotos(escenas),
    fetch(`/audio/wrapped/${audioDe}.m4a`, { signal: senal }).then((r) => { if (!r.ok) throw new Error('No se pudo cargar la música.'); return r.arrayBuffer(); }),
    // Las fuentes vienen de Google Fonts; sin esto el canvas usaría otra.
    Promise.all([document.fonts?.load(lexend(80)), document.fonts?.load(manrope(38))]).catch(() => {}),
  ]);
  const lienzo = document.createElement('canvas');
  lienzo.width = W;
  lienzo.height = H;
  const ctx = lienzo.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('Este navegador no puede crear el video.');

  const destino = new mb.BufferTarget();
  const salida = new mb.Output({ format: new mb.Mp4OutputFormat({ fastStart: 'in-memory' }), target: destino });
  const video = new mb.CanvasSource(lienzo, { codec: 'avc', bitrate: FORMATO.bitrate, keyFrameInterval: 2 });
  salida.addVideoTrack(video, { frameRate: CUADROS });
  const pista = new mb.EncodedAudioPacketSource('aac');
  salida.addAudioTrack(pista);
  const entrada = new mb.Input({ source: new mb.BufferSource(audio), formats: [mb.MP4] });

  try {
    await salida.start();
    const origen = await entrada.getPrimaryAudioTrack();
    if (!origen) throw new Error('No se pudo leer la música.');
    const config = { decoderConfig: (await origen.getDecoderConfig()) ?? undefined };
    for await (const paquete of new mb.EncodedPacketSink(origen).packets()) {
      if (paquete.timestamp >= 0) await pista.add(paquete, config);
    }
    pista.close();
    const total = DURACION * CUADROS;
    for (let n = 0; n < total; n++) {
      senal.throwIfAborted();
      dibujarCuadro(ctx, escenas, n / CUADROS, fotos);
      await video.add(n / CUADROS, 1 / CUADROS);
      if (n % 15 === 0) {
        avance(n / total);
        // Deja respirar a la pantalla para que se mueva la barra.
        await new Promise((ok) => setTimeout(ok));
      }
    }
    video.close();
    await salida.finalize();
  } catch (e) {
    if (salida.state !== 'finalized') await salida.cancel().catch(() => {});
    throw e;
  } finally {
    entrada.dispose();
    fotos.forEach((f) => f?.close());
  }
  avance(1);
  if (!destino.buffer) throw new Error('El video quedó vacío.');
  return new Blob([destino.buffer], { type: 'video/mp4' });
}
