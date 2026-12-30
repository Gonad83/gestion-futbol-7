import { supabase } from '../../lib/supabase';

interface Respuesta { destinatarios?: unknown[]; ya_enviados?: number; enviados?: number; omitido?: string; error?: string }

/** Pide a la función wrapped-anual el envío del equipo: simulado, de prueba (solo a quien lo pide) o real. */
export async function pedirWrapped(teamId: number, opciones: { simular?: boolean; prueba?: boolean } = {}): Promise<Respuesta> {
  const { data, error } = await supabase.functions.invoke('wrapped-anual', { body: { team_id: teamId, ...opciones } });
  if (error) {
    // El motivo viene en el cuerpo de la respuesta, no en el mensaje del error.
    const motivo = await (error as { context?: Response }).context?.json?.().catch(() => null);
    throw new Error(motivo?.error ?? error.message);
  }
  if (opciones.prueba && !data.enviados) throw new Error(data.error ?? 'Tu ficha no tiene correo');
  return data;
}
