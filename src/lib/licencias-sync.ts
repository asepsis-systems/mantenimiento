export const LICENSE_SECTIONS = ['EQUIPOS', 'ELÉCTRICO', 'PLANTA', 'PERMISOS / LOCAL'] as const;
export type LicenseSectionName = (typeof LICENSE_SECTIONS)[number];

export const TASK_SYNC_DOC_TYPES = [
  {
    key: 'certificado',
    label: 'CERTIFICADO',
    shortLabel: 'Certificado',
    nameField: 'archivoNombreCertificado',
    pathField: 'archivoPathCertificado',
    expiryField: 'vencimientoCertificado',
  },
  {
    key: 'protocolo',
    label: 'PROTOCOLO',
    shortLabel: 'Protocolo',
    nameField: 'archivoNombreProtocolo',
    pathField: 'archivoPathProtocolo',
    expiryField: 'vencimientoProtocolo',
  },
  {
    key: 'informeTecnico',
    label: 'INFORME TÉCNICO',
    shortLabel: 'Informe Técnico',
    nameField: 'archivoNombreInformeTecnico',
    pathField: 'archivoPathInformeTecnico',
    expiryField: 'vencimientoInformeTecnico',
  },
  {
    key: 'factura',
    label: 'FACTURA',
    shortLabel: 'Factura',
    nameField: 'archivoNombreFactura',
    pathField: 'archivoPathFactura',
    expiryField: 'vencimientoFactura',
  },
  {
    key: 'presupuesto',
    label: 'PRESUPUESTO',
    shortLabel: 'Presupuesto',
    nameField: 'archivoNombrePresupuesto',
    pathField: 'archivoPathPresupuesto',
    expiryField: 'vencimientoPresupuesto',
  },
] as const;

export type SyncDocTypeKey = (typeof TASK_SYNC_DOC_TYPES)[number]['key'];

export const LICENSE_DOC_FIELD_MAP: Record<
  string,
  { label: string; nameField: string; pathField: string; expiryField: string }
> = {
  certificado: {
    label: 'CERTIFICADO',
    nameField: 'archivoNombreCertificado',
    pathField: 'archivoPathCertificado',
    expiryField: 'vencimientoCertificado',
  },
  protocolo: {
    label: 'PROTOCOLO',
    nameField: 'archivoNombreProtocolo',
    pathField: 'archivoPathProtocolo',
    expiryField: 'vencimientoProtocolo',
  },
  informeTecnico: {
    label: 'INFORME TÉCNICO',
    nameField: 'archivoNombreInformeTecnico',
    pathField: 'archivoPathInformeTecnico',
    expiryField: 'vencimientoInformeTecnico',
  },
  factura: {
    label: 'FACTURA',
    nameField: 'archivoNombreFactura',
    pathField: 'archivoPathFactura',
    expiryField: 'vencimientoFactura',
  },
  presupuesto: {
    label: 'PRESUPUESTO',
    nameField: 'archivoNombrePresupuesto',
    pathField: 'archivoPathPresupuesto',
    expiryField: 'vencimientoPresupuesto',
  },
  checklist: {
    label: 'CHECK LIST',
    nameField: 'archivoNombreCheckList',
    pathField: 'archivoPathCheckList',
    expiryField: 'vencimientoCheckList',
  },
};

export const EQUIPOS_PLACEHOLDERS = [
  'OE 4XL 1',
  'OE 5XL 2',
  'OE 4XL 3',
  'OE 5XL 4',
  'OE 5XL 5',
  'OE 5XL 6',
  'OE 8XL 7',
  'OE 8XL 8',
  'OE 4XL 9',
  'OE 5XL 10',
  'OE 4 XL',
  'OE 5 XL',
  'AUTOCLAVE V1',
  'AUTOCLAVE V2',
  'AUTOCLAVE V3',
  'AUTOCLAVE V4',
  'AUTOCLAVE V5',
  'AUTOCLAVE V6',
  'PLASMA P1',
  'PLASMA P2',
  'PLASMA P3',
  'FORMALDEHIDO F01',
  'AUTOCLAVE V-2',
  'AUTOCLAVE V-5',
  'LAVADORA',
  'CALDERA',
  'COMPRESOR 25HP',
  'COMPRESOR 10HP',
];

export function normalizeTextKey(value: string): string {
  return (value || '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '');
}

export function normalizeFolderKey(value: string): string {
  return (value || '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function inferSectionFromTask(equipo?: string | null): LicenseSectionName {
  const norm = normalizeFolderKey(equipo || '');
  if (!norm) return 'EQUIPOS';
  if (
    norm.includes('COCHERA') ||
    norm.includes('ITSE') ||
    norm.includes('MUNICIPAL') ||
    norm.includes('LICENCIA') ||
    norm.includes('PERMISO') ||
    norm.includes('LOCAL')
  ) {
    return 'PERMISOS / LOCAL';
  }
  if (
    norm.includes('ELECTR') ||
    norm.includes('TABLERO') ||
    norm.includes('POZO A TIERRA') ||
    norm.includes('SUBESTACION') ||
    norm.includes('TRANSFORMADOR') ||
    norm.includes('GRUPO ELECTROGENO')
  ) {
    return 'ELÉCTRICO';
  }
  if (
    norm === 'PLANTA' ||
    norm.includes('PLANTA') ||
    norm.includes('CISTERNA') ||
    norm.includes('RESERVORIO') ||
    norm.includes('INFRAESTRUCTURA')
  ) {
    return 'PLANTA';
  }
  return 'EQUIPOS';
}

export function isoToDisplayDate(isoDate?: string | null): string {
  if (!isoDate) return '';
  const clean = isoDate.includes('T') ? isoDate.substring(0, 10) : isoDate.trim();
  const parts = clean.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return clean;
}
