/**
 * Utilidades compartidas de fechas (zona horaria Perú UTC-5) y frecuencias CMMS.
 */

export function getPeruTodayStr(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((p) => p.type === 'year')?.value;
  const month = parts.find((p) => p.type === 'month')?.value;
  const day = parts.find((p) => p.type === 'day')?.value;

  if (year && month && day) {
    return `${year}-${month}-${day}`;
  }
  return date.toISOString().split('T')[0];
}

/**
 * Suma una frecuencia CMMS a una fecha en formato YYYY-MM-DD:
 *  - -1 => Semanal (+7 días)
 *  - -2 => Quincenal (+15 días)
 *  - N > 0 => N meses calendario (ajustando fin de mes, ej. 31 ene + 1M => 28/29 feb)
 */
export function addFrequency(dateStr: string, frecuenciaMeses: number): string {
  if (!dateStr) return dateStr;
  const cleanStr = dateStr.includes('T') ? dateStr.substring(0, 10) : dateStr;
  const parts = cleanStr.split('-');
  if (parts.length !== 3) return dateStr;

  const year = parseInt(parts[0], 10);
  const month = parseInt(parts[1], 10) - 1; // 0-indexed
  const day = parseInt(parts[2], 10);

  if (Number.isNaN(year) || Number.isNaN(month) || Number.isNaN(day)) {
    return dateStr;
  }

  const date = new Date(year, month, day);

  if (frecuenciaMeses === -1) {
    // Semanal: +7 días
    date.setDate(date.getDate() + 7);
  } else if (frecuenciaMeses === -2) {
    // Quincenal: +15 días
    date.setDate(date.getDate() + 15);
  } else {
    // Meses calendario normales
    date.setDate(1);
    date.setMonth(date.getMonth() + frecuenciaMeses);
    const maxDays = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(day, maxDays));
  }

  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export function formatFrecuenciaShort(
  frecuenciaMeses?: number | null,
  frecuenciaHrs?: number | null
): string {
  if (frecuenciaHrs) return `${frecuenciaHrs} Hrs`;
  if (frecuenciaMeses === -1) return 'Semanal';
  if (frecuenciaMeses === -2) return 'Quincenal';
  if (frecuenciaMeses) return `${frecuenciaMeses}M`;
  return 'Única';
}

export function formatFrecuenciaLong(
  frecuenciaMeses?: number | null,
  frecuenciaHrs?: number | null
): string {
  if (frecuenciaHrs) return `${frecuenciaHrs} Hrs`;
  if (frecuenciaMeses === -1) return 'Semanal';
  if (frecuenciaMeses === -2) return 'Quincenal';
  if (frecuenciaMeses) {
    return `${frecuenciaMeses} ${frecuenciaMeses === 1 ? 'Mes' : 'Meses'}`;
  }
  return 'Única';
}
