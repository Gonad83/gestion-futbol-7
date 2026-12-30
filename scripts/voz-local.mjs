/** Lo común de la narración con VoiceStudio: lo usan voz-tactica.mjs y voz-wrapped.mjs. */
import { spawnSync } from 'node:child_process';
import { copyFileSync } from 'node:fs';

export function ffmpeg(args) {
  const r = spawnSync('ffmpeg', ['-hide_banner', ...args], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(r.stderr.slice(-800));
  return r.stderr;
}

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
export function toma(texto, wav, vozLocal, intentos) {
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
