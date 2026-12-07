/** Lo que la escuela táctica recuerda en el teléfono: lecciones vistas y formación elegida. */
import { FORMACIONES, type Formacion } from './tactica';

export const CLAVE_VISTAS = 'tactica-vistas';
export const CLAVE_FORMACION = 'tactica-formacion';

export function leerVistas(): string[] {
  try {
    const guardado = JSON.parse(localStorage.getItem(CLAVE_VISTAS) || '[]');
    return Array.isArray(guardado) ? guardado : [];
  } catch {
    return [];
  }
}

export function leerFormacion(): Formacion {
  try {
    const guardada = localStorage.getItem(CLAVE_FORMACION);
    return FORMACIONES.some((f) => f.id === guardada) ? (guardada as Formacion) : FORMACIONES[0].id;
  } catch {
    return FORMACIONES[0].id;
  }
}
