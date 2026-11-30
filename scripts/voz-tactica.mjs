/**
 * Narración de las lecciones de táctica (voz generada con ElevenLabs).
 *
 *   node scripts/voz-tactica.mjs --texto <id>          imprime el texto a narrar, con una
 *                                                      pausa de 2 s entre paso y paso
 *   node scripts/voz-tactica.mjs <id> <audio.mp3>      corta ese audio en un archivo por paso
 *   node scripts/voz-tactica.mjs --pendientes          lecciones sin voz y cuántos caracteres suman
 *   node scripts/voz-tactica.mjs --local [id…]         narra en este computador con VoiceStudio
 *                                                      (sin ids: todas las que no tienen voz)
 *
 * El audio se corta en los silencios largos, así que tiene que venir del texto
 * de --texto. Deja public/audio/tactica/<id>-<paso>.mp3 y anota la duración de
 * cada paso en src/lib/tacticaVoz.json, que es lo que usan la app y los videos.
 * Necesita ffmpeg en el PATH.
 *
 * Voz de ElevenLabs usada: «Vicente Valdés» (voice_id kvojcXIZiE4nwGkkt5YI),
 * modelo eleven_multilingual_v2, que respeta las pausas <break>.
 *
 * --local no gasta créditos: usa el comando `voicestudio` (VoiceStudio instalado)
 * con la voz de VOZ_LOCAL (por defecto «Spanish Explainer»). El motor a veces
 * entrega una toma mala, así que cada paso se transcribe y, si no dice lo que
 * debía, se repite con otra semilla.
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { LECCIONES } from '../src/lib/tactica.ts';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const carpeta = join(raiz, 'public', 'audio', 'tactica');
const indice = join(raiz, 'src', 'lib', 'tacticaVoz.json');
const PAUSA = '<break time="2.0s" />';

/** El texto tal como conviene leerlo en voz alta. */
const paraLeer = (texto) => texto
  .replace(/1-2-3-1/g, 'uno, dos, tres, uno')
  .replace(/1-3-2-1/g, 'uno, tres, dos, uno')
  .replace(/fútbol 7/g, 'fútbol siete')
  .replace(/5 segundos/g, 'cinco segundos')
  .replace(/[«»]/g, '')
  .replace(/…/g, '.');

const textoDe = (leccion) => leccion.pasos.map((p) => paraLeer(p.texto)).join(` ${PAUSA} `);

function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr.slice(-800));
  return r.stderr;
}

const [a, b] = process.argv.slice(2);
const voz = JSON.parse(readFileSync(indice, 'utf8'));
const guardar = () => {
  const ordenado = Object.fromEntries(LECCIONES.filter((l) => voz[l.id]).map((l) => [l.id, voz[l.id]]));
  writeFileSync(indice, `${JSON.stringify(ordenado, null, 2)}\n`);
};

const NUMEROS = { uno: '1', dos: '2', tres: '3', cuatro: '4', cinco: '5', seis: '6', siete: '7', ocho: '8', nueve: '9', diez: '10' };
const palabras = (texto) => texto.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9ñ ]+/g, ' ').split(/\s+/).filter(Boolean).map((p) => NUMEROS[p] ?? p);

/** Qué parte del texto esperado aparece, en orden, en lo que se transcribió (0 a 1). */
function parecido(esperado, oido) {
  const x = palabras(esperado), y = palabras(oido);
  let fila = new Array(y.length + 1).fill(0);
  for (const px of x) {
    const nueva = [0];
    for (let j = 1; j <= y.length; j++) nueva[j] = px === y[j - 1] ? fila[j - 1] + 1 : Math.max(fila[j], nueva[j - 1]);
    fila = nueva;
  }
  return x.length ? fila[y.length] / x.length : 0;
}

function voicestudio(args) {
  const r = spawnSync('voicestudio', args, { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`voicestudio ${args[0]}: ${(r.stderr || r.stdout).slice(-400)}`);
  return r.stdout;
}

/** Una toma de `texto` en `wav` que, transcrita, diga lo que debía. Devuelve qué tan bien se entiende (0 a 1). */
function toma(texto, wav, vozLocal, intentos) {
  let mejor = 0;
  const candidata = `${wav}.toma.wav`;
  for (let intento = 0; intento < intentos && mejor < 0.9; intento++) {
    voicestudio(['speak', '--voice', vozLocal, '--language', 'es', '--seed', String(11 + intento * 13), '--overwrite', '-o', candidata, texto]);
    const oido = JSON.parse(voicestudio(['--json', 'transcribe', '--language', 'es', candidata]) || '""');
    const nota = parecido(texto, oido);
    if (nota > mejor) {
      mejor = nota;
      copyFileSync(candidata, wav);
    }
  }
  return mejor;
}

function narrarLocal(leccion) {
  const vozLocal = process.env.VOZ_LOCAL ?? 'Spanish Explainer';
  const tmp = mkdtempSync(join(tmpdir(), 'voz-tactica-'));
  mkdirSync(carpeta, { recursive: true });
  const duraciones = [];
  // Sin silencios al principio ni al final, y todas al mismo volumen.
  const recorte = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05';
  const limpio = `${recorte},areverse,${recorte},areverse`;
  leccion.pasos.forEach((paso, i) => {
    const texto = paraLeer(paso.texto);
    const wav = join(tmp, `${i}.wav`);
    const mp3 = join(carpeta, `${leccion.id}-${i + 1}.mp3`);
    let entradas = [wav];
    let nota = toma(texto, wav, vozLocal, 2);
    if (nota < 0.9) {
      // El motor a veces se pierde con un texto de varias frases: se graban de a una y se unen.
      const frases = texto.split(/(?<=[.?!])\s+/).filter(Boolean);
      entradas = frases.map((_, k) => join(tmp, `${i}-${k}.wav`));
      nota = Math.min(...frases.map((frase, k) => toma(frase, entradas[k], vozLocal, 5)));
    }
    // Bajo 0,9 suele ser la transcripción (un «1» por «uno», una palabra parecida); bajo 0,75 la toma está mala.
    if (nota < 0.75) throw new Error(`${leccion.id} paso ${i + 1}: la voz no se entiende (${Math.round(nota * 100)} %). Texto: ${texto}`);
    if (nota < 0.9) console.warn(`  OJO ${leccion.id} paso ${i + 1}: se entiende el ${Math.round(nota * 100)} %; conviene escucharlo`);
    const partes = entradas.map((_, k) => `[${k}:a]${limpio},apad=pad_dur=${k < entradas.length - 1 ? 0.35 : 0}[p${k}]`).join(';');
    const union = `${partes};${entradas.map((_, k) => `[p${k}]`).join('')}concat=n=${entradas.length}:v=0:a=1,loudnorm=I=-17:TP=-1.5`;
    ffmpeg(['-y', ...entradas.flatMap((e) => ['-i', e]), '-filter_complex', union, '-ar', '44100', '-ac', '1', '-b:a', '64k', mp3]);
    const largo = ffmpeg(['-i', mp3, '-f', 'null', '-']).match(/Duration: (\d+):(\d+):([\d.]+)/).slice(1).reduce((t, v) => t * 60 + Number(v), 0);
    duraciones.push(Math.round(largo * 1000));
  });
  rmSync(tmp, { recursive: true, force: true });
  voz[leccion.id] = duraciones;
  guardar();
  console.log(`${leccion.id}: ${duraciones.map((d) => (d / 1000).toFixed(1)).join(' + ')} s`);
}

if (a === '--local') {
  const ids = process.argv.slice(3);
  const elegidas = ids.length
    ? ids.map((id) => LECCIONES.find((l) => l.id === id) ?? (() => { throw new Error(`No existe ${id}`); })())
    : LECCIONES.filter((l) => !voz[l.id]);
  for (const leccion of elegidas) narrarLocal(leccion);
} else if (a === '--pendientes') {
  let total = 0;
  for (const l of LECCIONES.filter((x) => !voz[x.id])) {
    const largo = textoDe(l).length;
    total += largo;
    console.log(`${l.id.padEnd(22)} ${largo}`);
  }
  console.log(`Total: ${total} caracteres`);
} else {
  const leccion = LECCIONES.find((l) => l.id === (a === '--texto' ? b : a));
  if (!leccion) throw new Error('Indica una lección que exista');

  if (a === '--texto') {
    console.log(textoDe(leccion));
  } else {
    if (!b) throw new Error('Falta el archivo de audio');
    const registro = ffmpeg(['-i', b, '-af', 'silencedetect=noise=-38dB:d=1.7', '-f', 'null', '-']);
    const inicios = [...registro.matchAll(/silence_start: ([\d.]+)/g)].map((m) => Number(m[1]));
    const finales = [...registro.matchAll(/silence_end: ([\d.]+)/g)].map((m) => Number(m[1]));
    const total = Number(registro.match(/Duration: (\d+):(\d+):([\d.]+)/).slice(1).reduce((s, v) => s * 60 + Number(v), 0));

    // Cada silencio largo separa dos pasos; uno al final del audio no cuenta.
    const cortes = inicios.map((ini, i) => ({ ini, fin: finales[i] ?? total })).filter((c) => c.fin < total - 0.3 && c.ini > 0.3);
    if (cortes.length !== leccion.pasos.length - 1) {
      throw new Error(`Se esperaban ${leccion.pasos.length - 1} pausas y se encontraron ${cortes.length}: revisa el audio.`);
    }

    mkdirSync(carpeta, { recursive: true });
    const duraciones = [];
    for (let i = 0; i < leccion.pasos.length; i++) {
      const desde = i === 0 ? 0 : Math.max(0, cortes[i - 1].fin - 0.08);
      const hasta = i < cortes.length ? cortes[i].ini + 0.25 : total;
      ffmpeg(['-y', '-ss', desde.toFixed(3), '-to', hasta.toFixed(3), '-i', b, '-ac', '1', '-b:a', '64k', join(carpeta, `${leccion.id}-${i + 1}.mp3`)]);
      duraciones.push(Math.round((hasta - desde) * 1000));
    }
    voz[leccion.id] = duraciones;
    guardar();
    console.log(`${leccion.id}: ${duraciones.map((d) => (d / 1000).toFixed(1)).join(' + ')} s`);
  }
}
