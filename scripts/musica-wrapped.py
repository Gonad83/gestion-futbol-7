"""Música del Wrapped, compuesta y sintetizada aquí (sin licencias de terceros).

    python scripts/musica-wrapped.py

Piano y cuerdas que van creciendo hasta que entran los bombos; deja
public/audio/wrapped/musica.mp3 y ovacion.mp3 (público celebrando).
Necesita numpy, scipy y ffmpeg.
"""
import pathlib, subprocess, tempfile
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, fftconvolve, sosfilt

SR = 44100
rng = np.random.default_rng(7)
SALIDA = pathlib.Path(__file__).resolve().parent.parent / 'public' / 'audio' / 'wrapped'
PULSO = 60 / 84
COMPAS = PULSO * 4
COMPASES = 32
total = int((COMPASES * COMPAS + 4) * SR)

hz = lambda midi: 440 * 2 ** ((midi - 69) / 12)
filtro = lambda x, corte, tipo, orden=2: sosfilt(butter(orden, corte, tipo, fs=SR, output='sos'), x)

def poner(pista, t, sonido, vol=1.0):
    i = int(t * SR)
    n = min(len(sonido), len(pista) - i)
    if n > 0:
        pista[i:i + n] += sonido[:n] * vol

def piano(midi, dura=3.0, fuerza=1.0):
    t = np.arange(int(dura * SR)) / SR
    f = hz(midi)
    x = np.zeros_like(t)
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + 0.0004 * k * k)
        if fk > 9000: break
        x += np.sin(2 * np.pi * fk * t + rng.uniform(0, 6)) * (0.55 + 0.25 * fuerza) ** (k - 1) / k ** 0.6 * np.exp(-t * (0.9 + 0.55 * k) * (f / 262) ** 0.4)
    x *= np.minimum(1, t / 0.004) * np.minimum(1, (dura - t) / 0.15)
    return x * fuerza

def cuerdas(midi, dura, ataque=0.9):
    t = np.arange(int((dura + 1.2) * SR)) / SR
    x = np.zeros_like(t)
    for desafine in (-7, -3, 2, 6):
        f = hz(midi) * 2 ** (desafine / 1200)
        fase = 2 * np.pi * f * t + 0.012 * f / 5.2 * np.sin(2 * np.pi * 5.2 * t + rng.uniform(0, 6)) + rng.uniform(0, 6)
        for k in range(1, 12):
            if f * k > 7000: break
            x += np.sin(k * fase) / k ** 1.35
    return x * np.minimum(1, t / ataque) * np.clip((dura + 1.2 - t) / 1.2, 0, 1) / 4

def bombo():
    t = np.arange(int(1.1 * SR)) / SR
    x = np.sin(2 * np.pi * (48 * t + 55 * (1 - np.exp(-t * 28)) / 28)) * np.exp(-t * 5)
    return x + filtro(rng.normal(size=len(t)), 900, 'low') * np.exp(-t * 45) * 0.5

def platillo(dura=2.5, subida=False):
    t = np.arange(int(dura * SR)) / SR
    x = filtro(rng.normal(size=len(t)), 4500, 'high')
    return x * ((t / dura) ** 3 if subida else np.exp(-t * 1.9))

# Re mayor: I - V/3 - vi - IV, y al final un IV - V que empuja hacia arriba.
ACORDES = [([62, 66, 69], 38), ([61, 64, 69], 37), ([59, 62, 66], 35), ([59, 62, 67], 31)]
SUBIDA = [([59, 62, 67], 31), ([61, 64, 69], 33), ([62, 66, 69], 35), ([61, 64, 69], 33)]
MELODIA = [(0, 78, 2), (2, 76, 1), (3, 74, 1), (4, 73, 3), (7, 74, 1), (8, 74, 2), (10, 73, 1), (11, 71, 1), (12, 71, 3), (15, 69, 1)]

p_piano, p_cuerdas, p_bajo, p_ritmo = (np.zeros(total) for _ in range(4))
for c in range(COMPASES):
    t0 = c * COMPAS
    notas, bajo = (SUBIDA if 20 <= c < 24 else ACORDES)[c % 4]
    if c == COMPASES - 1: notas, bajo = ACORDES[0]
    grande = 16 <= c < 30
    fuerza = 0.55 if c < 8 or c >= 30 else 0.75 if c < 16 else 1.0
    figura = [notas[0], notas[1], notas[2], notas[1] + 12, notas[2], notas[1], notas[0] + 12, notas[2]]
    if c >= COMPASES - 1: figura = figura[:1]
    for i, n in enumerate(figura):
        poner(p_piano, t0 + i * PULSO / 2 + rng.uniform(0, .008), piano(n, 2.6, fuerza * (1 if i % 4 == 0 else .75)), .5)
    poner(p_piano, t0, piano(bajo + 12, 4, fuerza), .7)
    if c >= 2:
        for n in notas: poner(p_cuerdas, t0, cuerdas(n, COMPAS), .10 if c < 8 else .16 if c < 16 else .22)
    if c >= 8:
        poner(p_bajo, t0, cuerdas(bajo, COMPAS, .15), .5 if grande else .32)
    if grande:
        for golpe, v in ((0, 1), (1.5, .55), (2, .8), (3.5, .45)): poner(p_ritmo, t0 + golpe * PULSO, bombo(), v * .8)
    elif 12 <= c < 16:
        poner(p_ritmo, t0, bombo(), .5)
for inicio in (8, 12, 16, 24):
    for pulso, nota, dura in MELODIA:
        t = inicio * COMPAS + pulso * PULSO
        poner(p_piano, t, piano(nota, 3, .8), .55)
        if inicio >= 16: poner(p_cuerdas, t, cuerdas(nota, dura * PULSO, .12), .24)
for c in (16, 24):
    poner(p_ritmo, (c - 1) * COMPAS, platillo(COMPAS, True), .22)
    poner(p_ritmo, c * COMPAS, platillo(), .28)

seco = p_piano * .8 + filtro(p_cuerdas, 5200, 'low') + filtro(p_bajo, 420, 'low') + p_ritmo * .7
# Sala: ruido que se apaga, sin graves.
tr = np.arange(int(2.6 * SR)) / SR
sala = filtro(rng.normal(size=len(tr)), [250, 6000], 'band') * np.exp(-tr * 2.4)
sala /= np.sqrt(np.sum(sala ** 2))
musica = seco + .38 * fftconvolve(seco, sala)[:total]
fin = int(3 * SR); musica[-fin:] *= np.linspace(1, 0, fin) ** 1.5

# Ovación: cientos de "voces" (ruido con formantes de "ohhh/ehhh") que suben juntas, y aplausos.
n = int(5 * SR); t = np.arange(n) / SR
gente = np.zeros(n)
for _ in range(70):
    f0 = rng.uniform(130, 420); ini = abs(rng.normal(0, .22))
    fase = np.cumsum(2 * np.pi * f0 * (1 + .12 * np.exp(-np.maximum(t - ini, 0) * 2) + .02 * np.sin(2 * np.pi * rng.uniform(3, 7) * t)) / SR)
    voz = sum(np.sin(k * fase + rng.uniform(0, 6)) / k ** .8 for k in range(1, 9))
    gente += voz * np.clip((t - ini) / .25, 0, 1) * np.exp(-np.maximum(t - ini - rng.uniform(.6, 2), 0) * 1.4)
gente = filtro(gente, [350, 2600], 'band'); gente /= np.abs(gente).max()
soplo = filtro(rng.normal(size=n), [500, 3200], 'band'); soplo /= np.abs(soplo).max()
aplausos = np.zeros(n)
for _ in range(900):
    largo = int(.012 * SR)
    poner(aplausos, rng.uniform(.3, 4.6), filtro(rng.normal(size=largo), [900, 4500], 'band') * np.exp(-np.arange(largo) / (.003 * SR)), rng.uniform(.2, 1))
aplausos /= np.abs(aplausos).max()
curva = np.clip(t / .35, 0, 1) * np.clip((5 - t) / 3, 0, 1)
ovacion = (gente * .55 + soplo * .5 + aplausos * .4) * curva
ovacion = ovacion + .5 * fftconvolve(ovacion, sala)[:n] * np.clip((5 - t) / 1, 0, 1)

SALIDA.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    # La música va sin nivelar: emparejar el volumen le quitaría la subida.
    for nombre, x, nivel in (('musica', musica, 'anull'), ('ovacion', ovacion, 'loudnorm=I=-20:TP=-1.5')):
        wav = pathlib.Path(tmp) / f'{nombre}.wav'
        wavfile.write(wav, SR, (x / np.abs(x).max() * .9 * 32767).astype(np.int16))
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(wav), '-af', nivel, '-ar', '44100', '-ac', '1', '-b:a', '96k', str(SALIDA / f'{nombre}.mp3')], check=True)
