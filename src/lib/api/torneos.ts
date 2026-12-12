import { supabase } from '../supabase';
import { SITIO } from '../seo';
import { crearSlug, type EquipoTorneo, type OpcionesTorneo, type PartidoTorneo } from '../torneo';

/** Lo que se edita en el formulario del torneo. */
export type DatosTorneo = OpcionesTorneo & {
  nombre: string;
  lugar: string | null;
  cupo: number;
  info_inscripcion: string | null;
};

export type Torneo = DatosTorneo & {
  id: string;
  slug: string;
  inscripcion_abierta: boolean;
  publicado: boolean;
};

export type EquipoInscrito = EquipoTorneo & {
  contacto: string | null;
  telefono: string | null;
  aceptado: boolean;
  pagado: boolean;
};

/** Lo que entrega la página pública: sin teléfonos ni equipos por aceptar. */
export type TorneoPublico = Pick<Torneo, 'nombre' | 'lugar' | 'dias' | 'canchas' | 'minutos' | 'cupo' | 'publicado' | 'inscripcion_abierta' | 'info_inscripcion'> & {
  cupos_libres: number;
  equipos: EquipoTorneo[];
  partidos: PartidoTorneo[];
};

const CAMPOS = 'id, slug, nombre, lugar, dias, canchas, minutos, cupo, copa_plata, tercer_lugar, info_inscripcion, inscripcion_abierta, publicado';
const CAMPOS_EQUIPO = 'id, nombre, grupo, orden, contacto, telefono, aceptado, pagado';
const CAMPOS_PARTIDO = 'codigo, fase, ronda, grupo, local_id, visita_id, origen_local, origen_visita, fecha, hora, cancha, goles_local, goles_visita, penales';

export const enlaceTorneo = (slug: string) => `${import.meta.env.DEV ? window.location.origin : SITIO}/torneo/${slug}`;

export async function listarTorneos(): Promise<Torneo[]> {
  const { data, error } = await supabase.from('torneos').select(CAMPOS).order('created_at', { ascending: false });
  if (error) throw error;
  return data as Torneo[];
}

export async function cargarTorneo(id: string) {
  const [torneo, equipos, partidos] = await Promise.all([
    supabase.from('torneos').select(CAMPOS).eq('id', id).maybeSingle(),
    supabase.from('torneo_equipos').select(CAMPOS_EQUIPO).eq('torneo_id', id).order('created_at'),
    supabase.from('torneo_partidos').select(CAMPOS_PARTIDO).eq('torneo_id', id).order('fecha').order('hora').order('cancha'),
  ]);
  const error = torneo.error ?? equipos.error ?? partidos.error;
  if (error) throw error;
  return {
    torneo: torneo.data as Torneo | null,
    equipos: equipos.data as EquipoInscrito[],
    partidos: partidos.data as PartidoTorneo[],
  };
}

export async function crearTorneo(datos: DatosTorneo): Promise<string> {
  const { data, error } = await supabase.from('torneos').insert({ ...datos, slug: crearSlug(datos.nombre) }).select('id').single();
  if (error) throw error;
  return data.id;
}

export async function editarTorneo(id: string, cambios: Partial<Torneo>) {
  const { error } = await supabase.from('torneos').update(cambios).eq('id', id);
  if (error) throw error;
}

export async function borrarTorneo(id: string) {
  const { error } = await supabase.from('torneos').delete().eq('id', id);
  if (error) throw error;
}

export async function agregarEquipo(torneoId: string, equipo: Pick<EquipoInscrito, 'nombre' | 'contacto' | 'telefono'>) {
  const { data, error } = await supabase.from('torneo_equipos')
    .insert({ ...equipo, torneo_id: torneoId, aceptado: true }).select(CAMPOS_EQUIPO).single();
  if (error) throw new Error(error.code === '23505' ? 'Ya hay un equipo con ese nombre.' : error.message);
  return data as EquipoInscrito;
}

export async function editarEquipo(id: string, cambios: Partial<EquipoInscrito>) {
  const { error } = await supabase.from('torneo_equipos').update(cambios).eq('id', id);
  if (error) throw error;
}

export async function aceptarPendientes(torneoId: string) {
  const { error } = await supabase.from('torneo_equipos').update({ aceptado: true }).eq('torneo_id', torneoId).eq('aceptado', false);
  if (error) throw error;
}

export async function borrarEquipo(id: string) {
  const { error } = await supabase.from('torneo_equipos').delete().eq('id', id);
  if (error) throw error;
}

/** Reemplaza el fixture entero (y los grupos) de una sola vez; con listas vacías lo borra. */
export async function guardarFixture(torneoId: string, equipos: EquipoTorneo[], partidos: PartidoTorneo[]) {
  const { error } = await supabase.rpc('guardar_fixture', {
    p_torneo: torneoId,
    p_equipos: equipos.map(({ id, grupo, orden }) => ({ id, grupo, orden })),
    p_partidos: partidos,
  });
  if (error) throw error;
}

export async function editarPartido(torneoId: string, codigo: string, cambios: Partial<PartidoTorneo>) {
  const { error } = await supabase.from('torneo_partidos').update(cambios).eq('torneo_id', torneoId).eq('codigo', codigo);
  if (error) throw error;
}

export async function cargarTorneoPublico(slug: string): Promise<TorneoPublico | null> {
  const { data, error } = await supabase.rpc('torneo_publico', { p_slug: slug });
  if (error) throw error;
  return data as TorneoPublico | null;
}

/** Devuelve el motivo si no se pudo inscribir, o null si quedó inscrito. */
export async function inscribirEquipo(slug: string, equipo: { nombre: string; contacto: string; telefono: string }): Promise<string | null> {
  const { data, error } = await supabase.rpc('inscribir_equipo', {
    p_slug: slug, p_nombre: equipo.nombre, p_contacto: equipo.contacto, p_telefono: equipo.telefono,
  });
  if (error) return 'No se pudo enviar la inscripción. Revisa tu conexión e inténtalo de nuevo.';
  return (data as { error?: string }).error ?? null;
}
