/**
 * Genera un MP4 vertical (720×1280) por cada lección de la escuela táctica,
 * para compartir por WhatsApp. Necesita ffmpeg en el PATH.
 *
 *   node scripts/videos-tactica.mjs              todas las lecciones
 *   node scripts/videos-tactica.mjs pared corner solo esas
 *   node scripts/videos-tactica.mjs --parte 2/4  la 2.ª de 4 tandas (para repartir en procesos)
 *
 * El dibujo repite el de src/components/PizarraAnimada.tsx: si cambia la
 * pizarra de la app, hay que cambiarla aquí también.
 */
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';
import { LECCIONES, NIVELES, duracionPaso, esRival, estadosDe, posBalon } from '../src/lib/tactica.ts';

const ANCHO = 720;
const ALTO = 1280;
const FPS = 30;
const ESPERA_INICIAL = 1000;
const TARJETA_FINAL = 6000;

const NUESTRO = '#44f3a9';
const RIVAL = '#f87171';
const DORADO = '#ffd08b';
const FUENTE = 'Segoe UI';

// La cancha mide 75×100 en su propio sistema; aquí se dibuja a 8,5 px por unidad.
const ESCALA = 8.5;
const CANCHA_X = (ANCHO - 75 * ESCALA) / 2;
const CANCHA_Y = 366;

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const destino = join(raiz, 'public', 'videos', 'tactica');
const audios = join(raiz, 'public', 'audio', 'tactica');
/** Duración de la narración de cada paso, por lección (lo escribe scripts/voz-tactica.mjs). */
const VOZ = JSON.parse(readFileSync(join(raiz, 'src', 'lib', 'tacticaVoz.json'), 'utf8'));

const suave = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const mezcla = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const sx = (x) => 2 + x * 0.71;
const sy = (y) => 2 + y * 0.96;
const n = (v) => Math.round(v * 100) / 100;
const xml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function recorte(desde, hasta, margen) {
  const x1 = sx(desde[0]), y1 = sy(desde[1]), x2 = sx(hasta[0]), y2 = sy(hasta[1]);
  const largo = Math.hypot(x2 - x1, y2 - y1);
  if (largo <= margen + 1) return null;
  const k = (largo - margen) / largo;
  return `x1="${n(x1)}" y1="${n(y1)}" x2="${n(x1 + (x2 - x1) * k)}" y2="${n(y1 + (y2 - y1) * k)}"`;
}

/** Corta un texto en renglones de hasta `max` caracteres, sin partir palabras. */
function renglones(texto, max) {
  const lineas = [];
  let actual = '';
  for (const palabra of texto.split(/\s+/)) {
    if (actual && (actual + ' ' + palabra).length > max) {
      lineas.push(actual);
      actual = palabra;
    } else {
      actual = actual ? `${actual} ${palabra}` : palabra;
    }
  }
  if (actual) lineas.push(actual);
  return lineas;
}

const parrafo = (lineas, x, y, alto, attrs) =>
  lineas.map((l, i) => `<text x="${x}" y="${y + i * alto}" ${attrs}>${xml(l)}</text>`).join('');

const DEFS = `<defs>
  <linearGradient id="pasto" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b5a40"/><stop offset="1" stop-color="#064632"/></linearGradient>
  <clipPath id="borde"><rect width="75" height="100" rx="1.9"/></clipPath>
  ${[['n', NUESTRO], ['r', RIVAL], ['b', '#ffffff']].map(([clave, color]) =>
    `<marker id="punta-${clave}" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="2.6" markerHeight="2.6" markerUnits="userSpaceOnUse" orient="auto"><path d="M0 1 L9 5 L0 9 z" fill="${color}"/></marker>`).join('')}
</defs>`;

const CANCHA = `<rect width="75" height="100" fill="url(#pasto)"/>
${[0, 2, 4, 6].map((i) => `<rect x="2" y="${2 + i * 12}" width="71" height="12" fill="#fff" opacity="0.035"/>`).join('')}
<g fill="none" stroke="#fff" stroke-opacity="0.34" stroke-width="0.35">
  <rect x="2" y="2" width="71" height="96" rx="0.6"/><line x1="2" y1="50" x2="73" y2="50"/><circle cx="37.5" cy="50" r="8"/>
  <rect x="20" y="2" width="35" height="14"/><rect x="29.5" y="2" width="16" height="5"/>
  <rect x="20" y="84" width="35" height="14"/><rect x="29.5" y="93" width="16" height="5"/>
</g>
<g fill="#fff" fill-opacity="0.4"><circle cx="37.5" cy="50" r="0.5"/><circle cx="37.5" cy="12" r="0.45"/><circle cx="37.5" cy="88" r="0.45"/></g>
<g fill="none" stroke="#fff" stroke-opacity="0.6" stroke-width="0.5"><path d="M32.5 2 v-1.4 h10 v1.4"/><path d="M32.5 98 v1.4 h10 v-1.4"/></g>`;

function encabezado(leccion) {
  const nivel = NIVELES.find((v) => v.id === leccion.nivel);
  const numero = LECCIONES.indexOf(leccion) + 1;
  return `<rect width="${ANCHO}" height="${ALTO}" fill="#10141a"/>
<text x="40" y="62" font-family="${FUENTE}" font-size="19" font-weight="700" letter-spacing="3.5" fill="${nivel.color}">${xml(`${nivel.nombre} · Lección ${numero}`.toUpperCase())}</text>
<text x="40" y="112" font-family="${FUENTE}" font-size="36" font-weight="900" fill="#fff">${xml(leccion.titulo)}</text>`;
}

const PIE = `<text x="${ANCHO / 2}" y="1264" text-anchor="middle" font-family="${FUENTE}" font-size="15" font-weight="600" fill="#fff" fill-opacity="0.45">Verde: nosotros  ·  Rojo: rival  ·  Línea punteada: carrera  ·  Línea blanca: pase</text>`;

/** Un cuadro de la lección: `ms` es el tiempo dentro del paso, `reloj` el tiempo total (para el anillo). */
function cuadro(leccion, estados, duraciones, indice, ms, reloj) {
  const paso = leccion.pasos[indice];
  const antes = estados[indice];
  const despues = estados[indice + 1];
  const { mov, total } = duraciones[indice];
  const t = mov ? Math.min(1, ms / mov) : 1;
  const avance = suave(t);
  const balon = mezcla(posBalon(antes), posBalon(despues), suave(Math.min(1, t / 0.7)));
  const fichas = Object.keys(leccion.inicio);
  const posicion = (id) => mezcla(antes.pos[id], despues.pos[id], avance);

  let p = '';
  for (const [x, y, w, h] of paso.zonas ?? []) {
    p += `<rect x="${n(sx(x))}" y="${n(sy(y))}" width="${n(w * 0.71)}" height="${n(h * 0.96)}" rx="1.2" fill="${DORADO}" fill-opacity="0.13" stroke="${DORADO}" stroke-opacity="0.6" stroke-width="0.3" stroke-dasharray="1.4 1"/>`;
  }
  for (const [a, b] of paso.lineas ?? []) {
    const pa = posicion(a), pb = posicion(b);
    p += `<line x1="${n(sx(pa[0]))}" y1="${n(sy(pa[1]))}" x2="${n(sx(pb[0]))}" y2="${n(sy(pb[1]))}" stroke="${DORADO}" stroke-opacity="0.75" stroke-width="0.4"/>`;
  }
  for (const id of fichas) {
    if (antes.pos[id][0] === despues.pos[id][0] && antes.pos[id][1] === despues.pos[id][1]) continue;
    const linea = recorte(antes.pos[id], despues.pos[id], 4.4);
    if (!linea) continue;
    const rival = esRival(id);
    p += `<line ${linea} stroke="${rival ? RIVAL : NUESTRO}" stroke-opacity="0.7" stroke-width="0.45" stroke-dasharray="1.3 1.1" marker-end="url(#punta-${rival ? 'r' : 'n'})"/>`;
  }
  if (JSON.stringify(antes.balon) !== JSON.stringify(despues.balon)) {
    const pase = recorte(posBalon(antes), posBalon(despues), 1.6);
    if (pase) p += `<line ${pase} stroke="#fff" stroke-opacity="0.85" stroke-width="0.4" marker-end="url(#punta-b)"/>`;
  }
  const fase = (reloj / 1400) * 2 * Math.PI;
  for (const id of fichas) {
    const [x, y] = posicion(id);
    const rival = esRival(id);
    p += `<g transform="translate(${n(sx(x))} ${n(sy(y))})">`;
    if (paso.resalta?.includes(id)) {
      p += `<circle r="${n(5.2 - 0.6 * Math.cos(fase))}" fill="none" stroke="${DORADO}" stroke-width="0.55" stroke-opacity="${n(0.675 + 0.325 * Math.cos(fase))}"/>`;
    }
    p += `<circle r="3.6" fill="${rival ? RIVAL : NUESTRO}" stroke="${rival ? '#7f1d1d' : '#003822'}" stroke-width="0.45"/>`;
    p += `<text y="1.05" text-anchor="middle" font-size="2.9" font-weight="800" font-family="${FUENTE}" fill="${rival ? '#fff' : '#003822'}">${rival ? id.slice(1) : id}</text></g>`;
  }
  p += `<g transform="translate(${n(sx(balon[0]))} ${n(sy(balon[1]))})"><circle r="1.55" fill="#fff" stroke="#10141a" stroke-width="0.45"/><circle r="0.5" fill="#10141a"/></g>`;

  const cantidad = leccion.pasos.length;
  const hueco = 8;
  const anchoBarra = (ANCHO - 80 - hueco * (cantidad - 1)) / cantidad;
  let barras = '';
  for (let i = 0; i < cantidad; i++) {
    const lleno = i < indice ? 1 : i === indice ? Math.min(1, ms / total) : 0;
    const x = 40 + i * (anchoBarra + hueco);
    barras += `<rect x="${n(x)}" y="1230" width="${n(anchoBarra)}" height="8" rx="4" fill="#fff" fill-opacity="0.1"/>`;
    if (lleno > 0.02) barras += `<rect x="${n(x)}" y="1230" width="${n(Math.max(8, anchoBarra * lleno))}" height="8" rx="4" fill="${NUESTRO}"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}">${DEFS}
${encabezado(leccion)}
<rect x="24" y="140" width="${ANCHO - 48}" height="208" rx="20" fill="#181c22"/>
<text x="48" y="180" font-family="${FUENTE}" font-size="16" font-weight="700" letter-spacing="3" fill="${NUESTRO}">PASO ${indice + 1} DE ${cantidad}</text>
${parrafo(renglones(paso.texto, 46), 48, 218, 35, `font-family="${FUENTE}" font-size="26" font-weight="600" fill="#fff" fill-opacity="0.92"`)}
<g transform="translate(${CANCHA_X} ${CANCHA_Y}) scale(${ESCALA})" clip-path="url(#borde)">${CANCHA}${p}</g>
${barras}${PIE}</svg>`;
}

function tarjetaFinal(leccion) {
  const bloques = leccion.claves.map((clave) => renglones(clave, 34));
  const altoTotal = bloques.reduce((suma, lineas) => suma + lineas.length * 44 + 40, 0);
  // El bloque de claves va centrado en la pantalla.
  const arriba = Math.max(300, (ALTO - altoTotal) / 2);
  let y = arriba + 40;
  let cuerpo = '';
  for (const lineas of bloques) {
    cuerpo += `<circle cx="62" cy="${y - 11}" r="15" fill="${NUESTRO}" fill-opacity="0.15"/><path d="M54 ${y - 11} l6 6 l11 -12" fill="none" stroke="${NUESTRO}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>`;
    cuerpo += parrafo(lineas, 96, y, 44, `font-family="${FUENTE}" font-size="32" font-weight="600" fill="#fff" fill-opacity="0.94"`);
    y += lineas.length * 44 + 40;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${ANCHO}" height="${ALTO}" viewBox="0 0 ${ANCHO} ${ALTO}">
${encabezado(leccion)}
<text x="40" y="${arriba - 40}" font-family="${FUENTE}" font-size="19" font-weight="700" letter-spacing="3.5" fill="#fff" fill-opacity="0.55">PARA LLEVAR A LA CANCHA</text>
${cuerpo}</svg>`;
}

// Cargar solo estas fuentes (y no todas las del sistema) hace cada cuadro mucho más rápido.
const FUENTES = ['segoeui.ttf', 'seguisb.ttf', 'segoeuib.ttf', 'seguibl.ttf']
  .map((archivo) => join(process.env.WINDIR ?? 'C:\Windows', 'Fonts', archivo))
  .filter((ruta) => existsSync(ruta));
const pixeles = (svg) => new Resvg(svg, {
  font: FUENTES.length ? { loadSystemFonts: false, fontFiles: FUENTES, defaultFontFamily: FUENTE } : { loadSystemFonts: true },
}).render().pixels;

async function grabar(leccion) {
  const voz = VOZ[leccion.id];
  const final = join(destino, `${leccion.id}.mp4`);
  // Con narración se graba primero la imagen sola y después se le suma el audio.
  const salida = voz ? join(destino, `${leccion.id}.mudo.mp4`) : final;
  const ffmpeg = spawn('ffmpeg', [
    '-y', '-loglevel', 'error',
    '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${ANCHO}x${ALTO}`, '-r', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '21', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    salida,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const escribir = async (buffer) => { if (!ffmpeg.stdin.write(buffer)) await once(ffmpeg.stdin, 'drain'); };

  const estados = estadosDe(leccion);
  const duraciones = leccion.pasos.map((p, i) => duracionPaso(p, voz?.[i]));
  const paso = 1000 / FPS;
  let reloj = 0;
  let cuadros = 0;

  const quieto = pixeles(cuadro(leccion, estados, duraciones, 0, 0, 0));
  for (let ms = 0; ms < ESPERA_INICIAL; ms += paso, cuadros++) await escribir(quieto);
  for (let i = 0; i < leccion.pasos.length; i++) {
    for (let ms = 0; ms < duraciones[i].total; ms += paso, reloj += paso, cuadros++) {
      await escribir(pixeles(cuadro(leccion, estados, duraciones, i, ms, reloj)));
    }
  }
  const tarjeta = pixeles(tarjetaFinal(leccion));
  for (let ms = 0; ms < TARJETA_FINAL; ms += paso, cuadros++) await escribir(tarjeta);

  ffmpeg.stdin.end();
  const [codigo] = await once(ffmpeg, 'close');
  if (codigo !== 0) throw new Error(`ffmpeg falló con ${leccion.id} (código ${codigo})`);

  if (voz) {
    // Cada narración entra justo cuando empieza su paso.
    const entradas = [];
    const filtros = [];
    let inicio = ESPERA_INICIAL;
    duraciones.forEach((d, i) => {
      entradas.push('-i', join(audios, `${leccion.id}-${i + 1}.mp3`));
      filtros.push(`[${i + 1}:a]adelay=${Math.round(inicio)}:all=1[a${i}]`);
      inicio += Math.ceil(d.total / paso) * paso;
    });
    const mezcla = `${filtros.join(';')};${duraciones.map((_, i) => `[a${i}]`).join('')}amix=inputs=${duraciones.length}:normalize=0[voz]`;
    const mezclar = spawn('ffmpeg', [
      '-y', '-loglevel', 'error', '-i', salida, ...entradas, '-filter_complex', mezcla,
      '-map', '0:v', '-map', '[voz]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-ar', '44100', '-ac', '2',
      '-t', (cuadros / FPS).toFixed(3), '-movflags', '+faststart', `${final}.tmp.mp4`,
    ], { stdio: 'inherit' });
    const [fallo] = await once(mezclar, 'close');
    rmSync(salida);
    if (fallo !== 0) throw new Error(`No se pudo sumar la voz a ${leccion.id}`);
    renameSync(`${final}.tmp.mp4`, final);
  }
  console.log(`${leccion.id}.mp4  ${(cuadros / FPS).toFixed(0)} s${voz ? '  con voz' : ''}`);
}

const args = process.argv.slice(2);
let elegidas = LECCIONES;
const parte = args.indexOf('--parte');
if (parte >= 0) {
  const [k, de] = args[parte + 1].split('/').map(Number);
  elegidas = LECCIONES.filter((_, i) => i % de === k - 1);
} else if (args.length) {
  elegidas = args.map((id) => {
    const leccion = LECCIONES.find((l) => l.id === id);
    if (!leccion) throw new Error(`No existe la lección "${id}"`);
    return leccion;
  });
}

mkdirSync(destino, { recursive: true });
for (const leccion of elegidas) await grabar(leccion);
