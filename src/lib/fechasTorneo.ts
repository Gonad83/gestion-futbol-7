import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import { fechaSinHora } from './formato';
import type { DiaTorneo } from './torneo';

/** «sábado 16 de enero» */
export const fechaLarga = (fecha: string) => format(fechaSinHora(fecha), "EEEE d 'de' MMMM", { locale: es });
/** «sáb 16» */
export const fechaCorta = (fecha: string) => format(fechaSinHora(fecha), 'EEE d', { locale: es });

/** «16 y 17 de enero», «30 de enero y 6 de febrero», «15, 16 y 17 de enero». */
export function textoDias(dias: DiaTorneo[]): string {
  const fechas = dias.map(d => d.fecha).filter(Boolean).sort();
  const partes = fechas.map((f, i) => {
    const mismoMes = fechas[i + 1]?.slice(0, 7) === f.slice(0, 7);
    return format(fechaSinHora(f), mismoMes ? 'd' : "d 'de' MMMM", { locale: es });
  });
  return partes.length > 1 ? `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}` : partes[0] ?? '';
}
