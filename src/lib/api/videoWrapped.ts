/** Videos del Wrapped guardados: carpeta privada wrapped/{equipo}/{jugador}/{año}.mp4. */
import { supabase } from '../supabase';

const carpeta = (equipo: number, jugador: string) => `${equipo}/${jugador}`;

export async function guardarVideo(equipo: number, jugador: string, anio: number, video: Blob): Promise<void> {
  const { error } = await supabase.storage.from('wrapped').upload(`${carpeta(equipo, jugador)}/${anio}.mp4`, video, { upsert: true, contentType: 'video/mp4', cacheControl: '60' });
  if (error) throw error;
}

/** Los años que tienen video guardado, del más nuevo al más viejo. */
export async function aniosConVideo(equipo: number, jugador: string): Promise<number[]> {
  const { data, error } = await supabase.storage.from('wrapped').list(carpeta(equipo, jugador));
  if (error) throw error;
  return (data ?? []).map((f) => parseInt(f.name, 10)).filter(Boolean).sort((a, b) => b - a);
}

export async function leerVideo(equipo: number, jugador: string, anio: number): Promise<Blob> {
  const { data, error } = await supabase.storage.from('wrapped').download(`${carpeta(equipo, jugador)}/${anio}.mp4`);
  if (error) throw error;
  return new Blob([data], { type: 'video/mp4' });
}
