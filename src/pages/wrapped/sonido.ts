/**
 * Sonido del Wrapped: música de fondo, una frase por lámina y la ovación.
 *
 * Usa Web Audio y no <audio> porque en iPhone el volumen de <audio> no se puede
 * cambiar, y la música tiene que bajar mientras habla la voz. El navegador solo
 * deja sonar después de un toque: por eso empezar() se llama desde un botón.
 */
export const MUSICA = 0.75;
export const MUSICA_CON_VOZ = 0.28;
export const ruta = (archivo: string) => `/audio/wrapped/${archivo}.mp3`;

export class Sonido {
  private ctx: AudioContext | null = null;
  private salida: GainNode | null = null;
  private musica: GainNode | null = null;
  private fondo: AudioBufferSourceNode | null = null;
  private frase: AudioBufferSourceNode | null = null;
  private turno = 0;
  private cerrado = false;
  private archivos = new Map<string, Promise<ArrayBuffer | null>>();
  private listos = new Map<string, Promise<AudioBuffer | null>>();

  /** Baja los archivos antes del primer toque. Si alguno falla, esa parte queda en silencio. */
  preparar(nombres: string[]) {
    for (const n of nombres) {
      if (this.archivos.has(n)) continue;
      this.archivos.set(n, fetch(ruta(n)).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null));
    }
  }

  private leer(nombre: string): Promise<AudioBuffer | null> {
    const ya = this.listos.get(nombre);
    if (ya) return ya;
    this.preparar([nombre]);
    const listo = this.archivos.get(nombre)!.then((datos) => (datos && this.ctx ? this.ctx.decodeAudioData(datos) : null)).catch(() => null);
    this.listos.set(nombre, listo);
    return listo;
  }

  /** Desde un toque del usuario. */
  empezar(silencio: boolean) {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    const ctx = new AudioContext();
    this.ctx = ctx;
    this.salida = ctx.createGain();
    this.salida.gain.value = silencio ? 0 : 1;
    this.salida.connect(ctx.destination);
    this.musica = ctx.createGain();
    this.musica.gain.value = MUSICA;
    this.musica.connect(this.salida);
    void ctx.resume();
    void this.ponerMusica();
  }

  /** Pone la música desde el principio (también al ver de nuevo). */
  async ponerMusica() {
    const buffer = await this.leer('musica');
    if (!buffer || !this.ctx || !this.musica || this.cerrado) return;
    this.fondo?.stop();
    this.fondo = this.ctx.createBufferSource();
    this.fondo.buffer = buffer;
    this.fondo.loop = true;
    this.fondo.connect(this.musica);
    this.fondo.start();
  }

  private volumenMusica(valor: number, segundos: number) {
    if (this.ctx && this.musica) this.musica.gain.setTargetAtTime(valor, this.ctx.currentTime, segundos / 3);
  }

  /** Corta lo que se esté diciendo y dice la frase de la lámina, si tiene. */
  async lamina(voz: string | undefined, ovacion: boolean) {
    const turno = ++this.turno;
    try { this.frase?.stop(); } catch { /* ya había terminado */ }
    this.frase = null;
    this.volumenMusica(MUSICA, 0.6);
    if (!this.ctx) return;
    if (ovacion) void this.sonar('ovacion', turno, 0.1, 0.6);
    if (!voz) return;
    const fuente = await this.sonar(voz, turno, ovacion ? 1.4 : 0.7, 1);
    if (!fuente || turno !== this.turno) return;
    this.frase = fuente;
    this.volumenMusica(MUSICA_CON_VOZ, 0.6);
    fuente.onended = () => { if (turno === this.turno) this.volumenMusica(MUSICA, 1.2); };
  }

  private async sonar(nombre: string, turno: number, espera: number, volumen: number) {
    const buffer = await this.leer(nombre);
    if (!buffer || !this.ctx || !this.salida || this.cerrado || turno !== this.turno) return null;
    const nivel = this.ctx.createGain();
    nivel.gain.value = volumen;
    nivel.connect(this.salida);
    const fuente = this.ctx.createBufferSource();
    fuente.buffer = buffer;
    fuente.connect(nivel);
    fuente.start(this.ctx.currentTime + espera);
    return fuente;
  }

  pausar(pausa: boolean) {
    if (!this.ctx || this.cerrado) return;
    void (pausa ? this.ctx.suspend() : this.ctx.resume());
  }

  silenciar(silencio: boolean) {
    if (this.ctx && this.salida) this.salida.gain.setTargetAtTime(silencio ? 0 : 1, this.ctx.currentTime, 0.05);
  }

  cerrar() {
    this.cerrado = true;
    this.turno++;
    void this.ctx?.close().catch(() => {});
    this.ctx = null;
  }
}
