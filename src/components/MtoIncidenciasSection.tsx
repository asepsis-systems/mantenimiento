'use client';

import React, { useState, useMemo } from 'react';
import {
  AlertTriangle,
  Clock,
  CheckCircle2,
  Search,
  Printer,
  FileSpreadsheet,
  Plus,
  Eye,
  Edit2,
  Trash2,
  Wrench,
  X,
  Upload,
  Flame,
  Droplets,
  Package,
  Truck,
  Inbox,
  Settings,
  Check,
  Loader2,
  Calendar
} from 'lucide-react';
import { SEDE_OPTIONS } from '@/config/sedes';

export interface IncidenciaMto {
  id: string;
  codigo: string;
  fecha: string;
  turno?: string | null;
  horaSuceso?: string | null;
  horaRegistro?: string | null;
  sede: string;
  equipo: string;
  prioridad: string;
  etapa: string;
  ocurrencia: string;
  causa?: string | null;
  accionesInmediatas?: string | null;
  accionesCorrectivas?: string | null;
  reportadoPor?: string | null;
  responsable?: string | null;
  estado: 'ABIERTA' | 'CERRADA' | string;
  fechaCierre?: string | null;
  evidenciasJson?: string | null;
  tareaDerivadaId?: string | null;
  createdAt?: string;
}

interface EvidenciaItem {
  id: string;
  name: string;
  dataUrl: string;
}

interface MtoIncidenciasSectionProps {
  incidencias: IncidenciaMto[];
  equiposCatalogo: string[];
  responsablesCatalogo: string[];
  globalSedeFilter: string | null;
  onGlobalSedeChange: (sede: string | null) => void;
  onRefreshIncidencias: () => Promise<void>;
  onNavigateToEquipoInTareas: (equipo: string, sede?: string) => void;
  onDerivarATareaCorrectiva: (inc: IncidenciaMto) => void;
  showFeedback: (type: 'success' | 'error', msg: string) => void;
  isViewer?: boolean;
  currentUserName?: string;
}

const ETAPAS_PLANTA = [
  { id: 'Recepción', label: 'Recepción', icon: Inbox, color: 'text-sky-400', badgeBg: 'bg-sky-500/10 border-sky-500/30 text-sky-300' },
  { id: 'Lavado', label: 'Lavado', icon: Droplets, color: 'text-cyan-400', badgeBg: 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300' },
  { id: 'Empaque', label: 'Empaque', icon: Package, color: 'text-indigo-400', badgeBg: 'bg-indigo-500/10 border-indigo-500/30 text-indigo-300' },
  { id: 'Esterilización', label: 'Esterilización', icon: Flame, color: 'text-emerald-400', badgeBg: 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300' },
  { id: 'Despacho', label: 'Despacho', icon: Truck, color: 'text-amber-400', badgeBg: 'bg-amber-500/10 border-amber-500/30 text-amber-300' },
  { id: 'Servicios Generales', label: 'Servicios Generales', icon: Settings, color: 'text-purple-400', badgeBg: 'bg-purple-500/10 border-purple-500/30 text-purple-300' },
];

const PRIORIDADES = [
  { id: 'Baja', label: 'Baja', badge: 'bg-slate-800 border-slate-700 text-slate-300' },
  { id: 'Media', label: 'Media', badge: 'bg-sky-500/10 border-sky-500/30 text-sky-300' },
  { id: 'Alta', label: 'Alta', badge: 'bg-amber-500/10 border-amber-500/30 text-amber-300' },
  { id: 'Crítica', label: 'Crítica', badge: 'bg-rose-500/15 border-rose-500/40 text-rose-400' },
];

const TURNOS = [
  { id: 'Mañana', label: 'Mañana', badge: 'bg-amber-500/15 border-amber-500/35 text-amber-300' },
  { id: 'Tarde', label: 'Tarde', badge: 'bg-cyan-500/15 border-cyan-500/35 text-cyan-300' },
  { id: 'Noche', label: 'Noche', badge: 'bg-indigo-500/15 border-indigo-500/35 text-indigo-300' },
];

function getCurrentTimeHHMM(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getDefaultTurno(): string {
  const h = new Date().getHours();
  if (h >= 6 && h < 14) return 'Mañana';
  if (h >= 14 && h < 22) return 'Tarde';
  return 'Noche';
}

function formatHoraRegistro(inc: IncidenciaMto): string {
  if (inc.horaRegistro) return inc.horaRegistro;
  if (!inc.createdAt) return '—';
  const d = new Date(inc.createdAt);
  if (isNaN(d.getTime())) return '—';
  return d.toLocaleTimeString('es-PE', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  });
}

function parseEvidencias(jsonStr?: string | null): EvidenciaItem[] {
  if (!jsonStr) return [];
  try {
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function MtoIncidenciasSection({
  incidencias,
  equiposCatalogo,
  responsablesCatalogo,
  globalSedeFilter,
  onGlobalSedeChange,
  onRefreshIncidencias,
  onNavigateToEquipoInTareas,
  onDerivarATareaCorrectiva,
  showFeedback,
  isViewer = false,
  currentUserName = ''
}: MtoIncidenciasSectionProps) {
  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [etapaFilter, setEtapaFilter] = useState('');
  const [turnoFilter, setTurnoFilter] = useState('');
  const [estadoFilter, setEstadoFilter] = useState<'ALL' | 'ABIERTA' | 'CERRADA'>('ALL');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Modal states
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingIncidencia, setEditingIncidencia] = useState<IncidenciaMto | null>(null);
  const [viewingIncidencia, setViewingIncidencia] = useState<IncidenciaMto | null>(null);
  const [confirmDeleteInc, setConfirmDeleteInc] = useState<IncidenciaMto | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form fields
  const todayStr = new Date().toISOString().split('T')[0];
  const [formSede, setFormSede] = useState('Lima');
  const [formEquipoSelect, setFormEquipoSelect] = useState('');
  const [formEquipoCustom, setFormEquipoCustom] = useState('');
  const [formPrioridad, setFormPrioridad] = useState('Media');
  const [formEtapa, setFormEtapa] = useState('Esterilización');
  const [formTurno, setFormTurno] = useState(getDefaultTurno());
  const [formHoraSuceso, setFormHoraSuceso] = useState('');
  const [formOcurrencia, setFormOcurrencia] = useState('');
  const [formCausa, setFormCausa] = useState('');
  const [formAccionesInmediatas, setFormAccionesInmediatas] = useState('');
  const [formAccionesCorrectivas, setFormAccionesCorrectivas] = useState('');
  const [formReportadoPor, setFormReportadoPor] = useState('');
  const [formResponsable, setFormResponsable] = useState('');
  const [formCerrada, setFormCerrada] = useState(false);
  const [formFechaCierre, setFormFechaCierre] = useState('');
  const [formFecha, setFormFecha] = useState(todayStr);
  const [formEvidencias, setFormEvidencias] = useState<EvidenciaItem[]>([]);

  // Open Modal for Create
  const handleOpenCreate = () => {
    setEditingIncidencia(null);
    setFormSede(globalSedeFilter || 'Lima');
    setFormEquipoSelect(equiposCatalogo[0] || 'OTRO');
    setFormEquipoCustom('');
    setFormPrioridad('Media');
    setFormEtapa('Esterilización');
    setFormTurno(getDefaultTurno());
    setFormHoraSuceso(getCurrentTimeHHMM());
    setFormOcurrencia('');
    setFormCausa('');
    setFormAccionesInmediatas('');
    setFormAccionesCorrectivas('');
    setFormReportadoPor(currentUserName || '');
    setFormResponsable('');
    setFormCerrada(false);
    setFormFechaCierre('');
    setFormFecha(todayStr);
    setFormEvidencias([]);
    setIsFormModalOpen(true);
  };

  // Open Modal for Edit
  const handleOpenEdit = (inc: IncidenciaMto) => {
    setEditingIncidencia(inc);
    setFormSede(inc.sede || 'Lima');
    if (equiposCatalogo.includes(inc.equipo)) {
      setFormEquipoSelect(inc.equipo);
      setFormEquipoCustom('');
    } else {
      setFormEquipoSelect('OTRO');
      setFormEquipoCustom(inc.equipo);
    }
    setFormPrioridad(inc.prioridad || 'Media');
    setFormEtapa(inc.etapa || 'Esterilización');
    setFormTurno(inc.turno || getDefaultTurno());
    setFormHoraSuceso(inc.horaSuceso || '');
    setFormOcurrencia(inc.ocurrencia || '');
    setFormCausa(inc.causa || '');
    setFormAccionesInmediatas(inc.accionesInmediatas || '');
    setFormAccionesCorrectivas(inc.accionesCorrectivas || '');
    setFormReportadoPor(inc.reportadoPor || '');
    setFormResponsable(inc.responsable || '');
    const isClosed = inc.estado === 'CERRADA';
    setFormCerrada(isClosed);
    setFormFechaCierre(inc.fechaCierre || (isClosed ? todayStr : ''));
    setFormFecha(inc.fecha || todayStr);
    setFormEvidencias(parseEvidencias(inc.evidenciasJson));
    setIsFormModalOpen(true);
  };

  // Multi-image file reader with real Canvas resize/compression for smooth DB storage
  const compressImageFile = (file: File, maxDim = 1280, quality = 0.78): Promise<string> =>
    new Promise((resolve) => {
      const reader = new FileReader();
      reader.onerror = () => resolve('');
      reader.onload = () => {
        const rawDataUrl = String(reader.result || '');
        if (!rawDataUrl) return resolve('');
        const img = new Image();
        img.onerror = () => resolve(rawDataUrl);
        img.onload = () => {
          try {
            let { width, height } = img;
            if (width > maxDim || height > maxDim) {
              const ratio = Math.min(maxDim / width, maxDim / height);
              width = Math.round(width * ratio);
              height = Math.round(height * ratio);
            }
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            if (!ctx) return resolve(rawDataUrl);
            ctx.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL('image/jpeg', quality);
            resolve(compressed.length < rawDataUrl.length ? compressed : rawDataUrl);
          } catch {
            resolve(rawDataUrl);
          }
        };
        img.src = rawDataUrl;
      };
      reader.readAsDataURL(file);
    });

  const handleImagesUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newItems: EvidenciaItem[] = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (!file.type.startsWith('image/')) continue;

      const dataUrl = await compressImageFile(file);
      if (dataUrl) {
        newItems.push({
          id: `${Date.now()}-${i}`,
          name: file.name,
          dataUrl
        });
      }
    }

    setFormEvidencias((prev) => [...prev, ...newItems].slice(0, 6));
    e.target.value = '';
  };

  // Save (Create or Update)
  const handleSaveIncidencia = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalEquipo =
      formEquipoSelect === 'OTRO'
        ? formEquipoCustom.trim() || 'Otro / Infraestructura'
        : formEquipoSelect.trim();

    if (!formSede || !finalEquipo || !formEtapa || !formOcurrencia.trim()) {
      showFeedback('error', 'Por favor completa Sede, Equipo, Etapa y la Ocurrencia.');
      return;
    }

    setIsSaving(true);
    try {
      const payload = {
        fecha: formFecha || todayStr,
        turno: formTurno,
        horaSuceso: formHoraSuceso || null,
        sede: formSede,
        equipo: finalEquipo,
        prioridad: formPrioridad,
        etapa: formEtapa,
        ocurrencia: formOcurrencia.trim(),
        causa: formCausa.trim() || null,
        accionesInmediatas: formAccionesInmediatas.trim() || null,
        accionesCorrectivas: formAccionesCorrectivas.trim() || null,
        reportadoPor: formReportadoPor.trim() || null,
        responsable: formResponsable.trim() || null,
        cerrada: formCerrada,
        fechaCierre: formCerrada ? formFechaCierre || todayStr : null,
        evidencias: formEvidencias
      };

      const url = editingIncidencia
        ? `/api/incidencias/${editingIncidencia.id}`
        : '/api/incidencias';
      const method = editingIncidencia ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if ((res.redirected && res.url.includes('/login')) || res.status === 401) {
        showFeedback('error', 'Tu sesión expiró. Recarga la página e inicia sesión nuevamente.');
        return;
      }
      if (res.status === 413) {
        showFeedback('error', 'Las imágenes adjuntas son demasiado pesadas. Reduce la cantidad o el tamaño.');
        return;
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        showFeedback('error', `Respuesta inesperada del servidor (HTTP ${res.status}). Intenta recargar la página.`);
        return;
      }

      const data = await res.json();

      if (res.ok && data.success) {
        await onRefreshIncidencias();
        setIsFormModalOpen(false);
        setEditingIncidencia(null);
        showFeedback(
          'success',
          editingIncidencia
            ? 'Incidencia actualizada correctamente.'
            : `Incidencia ${data.incidencia?.codigo || ''} registrada con éxito.`
        );
      } else {
        showFeedback('error', data.error || `No se pudo grabar la incidencia (HTTP ${res.status}).`);
      }
    } catch {
      showFeedback('error', 'Error de red al grabar la incidencia.');
    } finally {
      setIsSaving(false);
    }
  };

  // Delete Incident
  const handleDeleteConfirm = async () => {
    if (!confirmDeleteInc) return;
    try {
      const res = await fetch(`/api/incidencias/${confirmDeleteInc.id}`, {
        method: 'DELETE'
      });

      if ((res.redirected && res.url.includes('/login')) || res.status === 401) {
        showFeedback('error', 'Tu sesión expiró. Recarga la página e inicia sesión nuevamente.');
        return;
      }

      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        showFeedback('error', `Respuesta inesperada del servidor (HTTP ${res.status}).`);
        return;
      }

      const data = await res.json();
      if (res.ok && data.success) {
        await onRefreshIncidencias();
        setConfirmDeleteInc(null);
        if (viewingIncidencia?.id === confirmDeleteInc.id) {
          setViewingIncidencia(null);
        }
        showFeedback('success', 'Incidencia eliminada con éxito.');
      } else {
        showFeedback('error', data.error || 'Error al eliminar incidencia.');
      }
    } catch {
      showFeedback('error', 'Error de red al eliminar incidencia.');
    }
  };

  // Filtered incidents
  const filteredIncidencias = useMemo(() => {
    return incidencias.filter((inc) => {
      if (globalSedeFilter && (inc.sede || '').toLowerCase() !== globalSedeFilter.toLowerCase()) {
        return false;
      }
      if (etapaFilter && (inc.etapa || '').toLowerCase() !== etapaFilter.toLowerCase()) {
        return false;
      }
      if (turnoFilter && (inc.turno || '').toLowerCase() !== turnoFilter.toLowerCase()) {
        return false;
      }
      if (estadoFilter !== 'ALL' && inc.estado !== estadoFilter) {
        return false;
      }
      if (fromDate && inc.fecha < fromDate) {
        return false;
      }
      if (toDate && inc.fecha > toDate) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const match =
          (inc.codigo || '').toLowerCase().includes(q) ||
          (inc.equipo || '').toLowerCase().includes(q) ||
          (inc.ocurrencia || '').toLowerCase().includes(q) ||
          (inc.causa || '').toLowerCase().includes(q) ||
          (inc.responsable || '').toLowerCase().includes(q) ||
          (inc.reportadoPor || '').toLowerCase().includes(q) ||
          (inc.etapa || '').toLowerCase().includes(q) ||
          (inc.turno || '').toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [incidencias, globalSedeFilter, etapaFilter, turnoFilter, estadoFilter, fromDate, toDate, searchQuery]);

  // KPI Counters
  const totalCount = incidencias.length;
  const abiertasCount = incidencias.filter((i) => i.estado !== 'CERRADA').length;
  const cerradasCount = incidencias.filter((i) => i.estado === 'CERRADA').length;

  // Export general PDF report
  const handleExportPDF = (singleInc?: IncidenciaMto) => {
    const list = singleInc ? [singleInc] : filteredIncidencias;
    const esc = (s?: string | null) =>
      (s || '—')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rowsHtml = list
      .map(
        (inc) => `
        <tr>
          <td style="padding:8px;border:1px solid #cbd5e1;font-weight:bold;color:#b45309;">${esc(inc.codigo)}<br/><span style="font-weight:normal;color:#64748b;font-size:10px;">${esc(inc.fecha)} • Turno: ${esc(inc.turno || '—')}</span><br/><span style="font-weight:normal;color:#475569;font-size:9px;">Suceso: ${esc(inc.horaSuceso || '—')} | Reg: ${esc(formatHoraRegistro(inc))}</span></td>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${esc(inc.sede)}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;font-weight:bold;color:#0369a1;">${esc(inc.equipo)}<br/><span style="font-weight:normal;color:#64748b;font-size:10px;">Prioridad: ${esc(inc.prioridad)}</span></td>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;">${esc(inc.etapa)}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;"><strong>Ocurrencia:</strong> ${esc(inc.ocurrencia)}<br/><strong>Causa:</strong> ${esc(inc.causa)}<br/><strong>Acciones:</strong> ${esc(inc.accionesCorrectivas || inc.accionesInmediatas)}</td>
          <td style="padding:8px;border:1px solid #cbd5e1;"><strong>Resp:</strong> ${esc(inc.responsable)}<br/><span style="color:#64748b;font-size:10px;">Reporta: ${esc(inc.reportadoPor)}</span></td>
          <td style="padding:8px;border:1px solid #cbd5e1;text-align:center;font-weight:bold;color:${inc.estado === 'CERRADA' ? '#047857' : '#d97706'};">${inc.estado === 'CERRADA' ? 'CERRADA' : 'ABIERTA'}</td>
        </tr>`
      )
      .join('');

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8"/>
        <title>${singleInc ? `Ficha_${singleInc.codigo}` : 'Informe_Incidencias_Planta_MTO'}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 24px; color: #1e293b; }
          h1 { font-size: 18px; margin-bottom: 4px; color: #0f172a; }
          p { font-size: 11px; color: #475569; margin-top: 0; margin-bottom: 16px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th { background: #0f172a; color: #ffffff; padding: 9px 8px; border: 1px solid #0f172a; text-transform: uppercase; font-size: 10px; }
        </style>
      </head>
      <body>
        <h1>MTO ASEPSIS — ${singleInc ? `FICHA TÉCNICA DE INCIDENCIA ${esc(singleInc.codigo)}` : 'INFORME DE INCIDENCIAS DE PLANTA'}</h1>
        <p>Generado el ${new Date().toLocaleString('es-PE')} • Total registros: ${list.length}</p>
        <table>
          <thead>
            <tr>
              <th>Código / Fecha</th>
              <th>Sede</th>
              <th>Equipo / Máquina</th>
              <th>Etapa / Área</th>
              <th>Ocurrencia / Causa / Acciones</th>
              <th>Responsable</th>
              <th>Estado</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
      </body>
      </html>
    `;

    const win = window.open('', '_blank');
    if (win) {
      win.document.write(html);
      win.document.close();
      win.focus();
      setTimeout(() => win.print(), 300);
    }
  };

  // Export Excel
  const handleExportExcel = () => {
    const esc = (s?: string | null) =>
      String(s || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');

    const rows = filteredIncidencias
      .map(
        (inc) => `
        <tr>
          <td>${esc(inc.codigo)}</td>
          <td>${esc(inc.fecha)}</td>
          <td>${esc(inc.turno || '')}</td>
          <td>${esc(inc.horaSuceso || '')}</td>
          <td>${esc(formatHoraRegistro(inc))}</td>
          <td>${esc(inc.sede)}</td>
          <td>${esc(inc.equipo)}</td>
          <td>${esc(inc.prioridad)}</td>
          <td>${esc(inc.etapa)}</td>
          <td>${esc(inc.ocurrencia)}</td>
          <td>${esc(inc.causa)}</td>
          <td>${esc(inc.accionesInmediatas)}</td>
          <td>${esc(inc.accionesCorrectivas)}</td>
          <td>${esc(inc.reportadoPor)}</td>
          <td>${esc(inc.responsable)}</td>
          <td>${esc(inc.estado)}</td>
          <td>${esc(inc.fechaCierre)}</td>
        </tr>`
      )
      .join('');

    const tableHtml = `
      <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">
      <head><meta charset="UTF-8"></head>
      <body>
        <table border="1">
          <thead>
            <tr style="background:#0f172a;color:#ffffff;font-weight:bold;">
              <th>CÓDIGO</th>
              <th>FECHA</th>
              <th>TURNO</th>
              <th>HORA SUCESO</th>
              <th>HORA REGISTRO</th>
              <th>SEDE</th>
              <th>EQUIPO / MÁQUINA</th>
              <th>PRIORIDAD</th>
              <th>ETAPA / ÁREA</th>
              <th>OCURRENCIA</th>
              <th>CAUSA</th>
              <th>ACCIONES INMEDIATAS</th>
              <th>ACCIONES CORRECTIVAS</th>
              <th>REPORTADO POR</th>
              <th>RESPONSABLE</th>
              <th>ESTADO</th>
              <th>FECHA CIERRE</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </body>
      </html>
    `;

    const blob = new Blob([tableHtml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Incidencias_Planta_MTO_${todayStr}.xls`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const renderEtapaBadge = (etapaName: string) => {
    const found = ETAPAS_PLANTA.find(
      (e) => e.id.toLowerCase() === (etapaName || '').toLowerCase()
    );
    const IconComp = found ? found.icon : Flame;
    const badgeClass = found
      ? found.badgeBg
      : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300';

    return (
      <span
        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${badgeClass}`}
      >
        <IconComp className="w-3 h-3 shrink-0" />
        <span>{etapaName || 'Planta'}</span>
      </span>
    );
  };

  return (
    <div className="space-y-5">
      {/* 1. HEADER EJECUTIVO (Idéntico a Calidad > Incidencias de Planta del ERP Asepsis) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2.5">
            <AlertTriangle className="w-6 h-6 text-amber-400 shrink-0" />
            <span>Incidencias de Planta</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Registro técnico, seguimiento y control de ocurrencias en equipos y áreas de planta (Recepción, Lavado, Empaque, Esterilización, Despacho y Servicios Generales)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => handleExportPDF()}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer border bg-[#161f33] text-slate-200 border-slate-700/80 hover:bg-[#1e2a44]"
          >
            <Printer className="w-3.5 h-3.5 text-sky-400" />
            <span>Informe PDF</span>
          </button>

          <button
            type="button"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition-all cursor-pointer border bg-[#072a24] text-emerald-400 border-emerald-700/60 hover:bg-[#0b3b32]"
          >
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            <span>Exportar a Excel</span>
          </button>

          {!isViewer && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="inline-flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-extrabold transition-all cursor-pointer bg-amber-500 hover:bg-amber-400 text-slate-950 shadow-lg shadow-amber-500/20"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              <span>Nueva Incidencia</span>
            </button>
          )}
        </div>
      </div>

      {/* 2. TARJETAS KPI (3 COLUMNAS) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: TOTAL INCIDENCIAS */}
        <button
          type="button"
          onClick={() => setEstadoFilter('ALL')}
          className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all cursor-pointer ${
            estadoFilter === 'ALL'
              ? 'bg-[#182232] border-blue-500/40 shadow-lg shadow-blue-950/20'
              : 'bg-[#111827] border-[#374151] hover:border-slate-700'
          }`}
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Total Incidencias
            </span>
            <span className="text-2xl font-extrabold text-white mt-1.5 block">
              {totalCount}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </button>

        {/* Card 2: ABIERTAS / EN SEGUIMIENTO */}
        <button
          type="button"
          onClick={() => setEstadoFilter('ABIERTA')}
          className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all cursor-pointer ${
            estadoFilter === 'ABIERTA'
              ? 'bg-[#182232] border-amber-500/40 shadow-lg shadow-amber-950/20'
              : 'bg-[#111827] border-[#374151] hover:border-slate-700'
          }`}
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Abiertas / En Seguimiento
            </span>
            <span className="text-2xl font-extrabold text-amber-400 mt-1.5 block">
              {abiertasCount}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
            <Clock className="w-4 h-4" />
          </div>
        </button>

        {/* Card 3: CERRADAS */}
        <button
          type="button"
          onClick={() => setEstadoFilter('CERRADA')}
          className={`flex items-center justify-between p-5 rounded-2xl border text-left transition-all cursor-pointer ${
            estadoFilter === 'CERRADA'
              ? 'bg-[#182232] border-emerald-500/40 shadow-lg shadow-emerald-950/20'
              : 'bg-[#111827] border-[#374151] hover:border-slate-700'
          }`}
        >
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Cerradas
            </span>
            <span className="text-2xl font-extrabold text-emerald-400 mt-1.5 block">
              {cerradasCount}
            </span>
          </div>
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </button>
      </div>

      {/* 3. BARRA DE FILTROS */}
      <div className="bg-[#111827] border border-[#374151] rounded-2xl p-4 sm:p-5 space-y-3.5 shadow-md">
        <div className="flex flex-wrap items-center gap-3">
          {/* Buscador */}
          <div className="relative flex-1 min-w-[240px]">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar por código, equipo, ocurrencia..."
              className="w-full bg-[#111827] border border-[#374151] hover:border-slate-700 rounded-xl py-2.5 pl-10 pr-8 text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-500 transition-all placeholder-slate-500"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white p-0.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Selector de Sede (Sincronizado con el selector global de sede del header) */}
          <select
            value={globalSedeFilter ?? ''}
            onChange={(e) => onGlobalSedeChange(e.target.value === '' ? null : e.target.value)}
            className="bg-[#111827] border border-[#374151] hover:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-500 cursor-pointer min-w-[165px]"
          >
            <option value="">Todas las Sedes</option>
            {SEDE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.shortLabel}>
                Sede {opt.shortLabel}
              </option>
            ))}
          </select>

          {/* Selector de Área / Etapa */}
          <select
            value={etapaFilter}
            onChange={(e) => setEtapaFilter(e.target.value)}
            className="bg-[#111827] border border-[#374151] hover:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-500 cursor-pointer min-w-[160px]"
          >
            <option value="">Todas las Etapas</option>
            {ETAPAS_PLANTA.map((et) => (
              <option key={et.id} value={et.id}>
                {et.label}
              </option>
            ))}
          </select>

          {/* Selector de Turno */}
          <select
            value={turnoFilter}
            onChange={(e) => setTurnoFilter(e.target.value)}
            className="bg-[#111827] border border-[#374151] hover:border-slate-700 rounded-xl px-3.5 py-2.5 text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-500 cursor-pointer min-w-[140px]"
          >
            <option value="">Todos los Turnos</option>
            {TURNOS.map((t) => (
              <option key={t.id} value={t.id}>
                Turno {t.label}
              </option>
            ))}
          </select>

          {/* Toggle de Estado: [ Todas | Abiertas | Cerradas ] */}
          <div className="flex items-center bg-[#111827] border border-[#374151] rounded-xl p-1 ml-auto">
            {[
              { id: 'ALL', label: 'Todas' },
              { id: 'ABIERTA', label: 'Abiertas' },
              { id: 'CERRADA', label: 'Cerradas' },
            ].map((st) => {
              const active = estadoFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setEstadoFilter(st.id as any)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                    active
                      ? 'bg-amber-500 text-slate-950 shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Rango de fechas: Desde, Hasta y botón ámbar Aplicar Filtros */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium">Desde:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="bg-[#111827] border border-[#374151] hover:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-500 [color-scheme:dark]"
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-400 font-medium">Hasta:</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="bg-[#111827] border border-[#374151] hover:border-slate-700 rounded-xl px-3 py-1.5 text-xs font-medium text-slate-200 focus:outline-none focus:border-amber-500 [color-scheme:dark]"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(searchQuery || globalSedeFilter || etapaFilter || turnoFilter || estadoFilter !== 'ALL' || fromDate || toDate) && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  onGlobalSedeChange(null);
                  setEtapaFilter('');
                  setTurnoFilter('');
                  setEstadoFilter('ALL');
                  setFromDate('');
                  setToDate('');
                }}
                className="px-3.5 py-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-300 cursor-pointer"
              >
                Limpiar
              </button>
            )}
            <button
              type="button"
              onClick={() => showFeedback('success', `Mostrando ${filteredIncidencias.length} incidencias filtradas.`)}
              className="px-4 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-400 text-xs font-bold transition-all cursor-pointer"
            >
              Aplicar Filtros
            </button>
          </div>
        </div>
      </div>

      {/* 4. TABLA PRINCIPAL */}
      <section className="rounded-2xl border bg-[#111827] border-[#374151] shadow-lg overflow-hidden">
        <div className="overflow-x-auto dark-scroll">
          <table className="w-full text-sm table-auto border-collapse">
            <thead>
              <tr className="text-[10px] tracking-[0.12em] uppercase font-bold border-b border-[#374151] text-slate-400 bg-[#111827]">
                <th className="px-5 py-4 text-left w-36">Código / Fecha</th>
                <th className="px-4 py-4 text-left w-28">Sede</th>
                <th className="px-4 py-4 text-left w-52">Equipo / Máquina</th>
                <th className="px-4 py-4 text-center w-44">Etapa / Área</th>
                <th className="px-4 py-4 text-left">Ocurrencia / Acciones</th>
                <th className="px-4 py-4 text-left w-48">Responsable</th>
                <th className="px-4 py-4 text-center w-28">Estado</th>
                <th className="px-5 py-4 text-right w-40">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {filteredIncidencias.length > 0 ? (
                filteredIncidencias.map((inc) => {
                  const isClosed = inc.estado === 'CERRADA';
                  const prioObj =
                    PRIORIDADES.find((p) => p.id.toLowerCase() === (inc.prioridad || '').toLowerCase()) ||
                    PRIORIDADES[1];

                  return (
                    <tr
                      key={inc.id}
                      onClick={() => setViewingIncidencia(inc)}
                      className="hover:bg-[#10192e] transition-colors duration-150 cursor-pointer"
                    >
                      {/* 1. CÓDIGO / FECHA / TURNO / HORAS */}
                      <td className="px-5 py-4 align-middle">
                        <div className="font-extrabold text-xs text-amber-400 tracking-wide">
                          {inc.codigo}
                        </div>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[11px] text-slate-400 font-mono">{inc.fecha}</span>
                          {inc.turno && (
                            <span
                              className={`inline-flex px-1.5 py-0.2 rounded text-[9px] font-bold border ${
                                TURNOS.find((t) => t.id === inc.turno)?.badge ||
                                'bg-slate-800 border-slate-700 text-slate-300'
                              }`}
                            >
                              {inc.turno}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                          Suceso: <span className="text-slate-300">{inc.horaSuceso || '—'}</span> • Reg:{' '}
                          <span className="text-cyan-400">{formatHoraRegistro(inc)}</span>
                        </div>
                      </td>

                      {/* 2. SEDE */}
                      <td className="px-4 py-4 align-middle">
                        <span className="inline-flex items-center px-2.5 py-1 rounded-md text-[11px] font-bold bg-[#131e36] border border-sky-500/25 text-sky-300 uppercase">
                          {inc.sede || 'LIMA'}
                        </span>
                      </td>

                      {/* 3. EQUIPO / MÁQUINA (Enlace azul como en Tareas de Planta) */}
                      <td
                        className="px-4 py-4 align-middle"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onNavigateToEquipoInTareas(inc.equipo, inc.sede)}
                          className="font-extrabold text-xs text-sky-400 hover:text-sky-300 hover:underline uppercase tracking-wide text-left block cursor-pointer"
                          title="Ver historial de este equipo en Tareas de Planta"
                        >
                          {inc.equipo}
                        </button>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Criticidad:{' '}
                          <span className="text-slate-200 font-semibold">{prioObj.label}</span>
                        </div>
                      </td>

                      {/* 4. ETAPA / ÁREA */}
                      <td className="px-4 py-4 text-center align-middle">
                        {renderEtapaBadge(inc.etapa)}
                      </td>

                      {/* 5. OCURRENCIA / ACCIONES */}
                      <td className="px-4 py-4 align-middle">
                        <div className="text-xs font-semibold text-slate-100 line-clamp-1" title={inc.ocurrencia}>
                          {inc.ocurrencia}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                          Causa: <span className="text-slate-300">{inc.causa || 'En evaluación'}</span>
                        </div>
                      </td>

                      {/* 6. RESPONSABLE */}
                      <td className="px-4 py-4 align-middle">
                        <div className="text-xs font-semibold text-slate-200">
                          {inc.responsable || '—'}
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          Reporta:{' '}
                          <span className="text-slate-200 font-semibold">
                            {inc.reportadoPor || 'Personal de Planta'}
                          </span>
                        </div>
                      </td>

                      {/* 7. ESTADO */}
                      <td className="px-4 py-4 text-center align-middle">
                        {isClosed ? (
                          <span className="inline-flex px-3 py-1 text-[11px] font-bold rounded-full border bg-emerald-500/10 border-emerald-500/30 text-emerald-400">
                            Cerrada
                          </span>
                        ) : (
                          <span className="inline-flex px-3 py-1 text-[11px] font-bold rounded-full border bg-amber-500/10 border-amber-500/30 text-amber-400">
                            Abierta
                          </span>
                        )}
                      </td>

                      {/* 8. ACCIONES (Ver detalle, Imprimir PDF, Editar, Derivar a Tarea Correctiva, Eliminar) */}
                      <td
                        className="px-5 py-4 text-right align-middle select-none"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-2.5 text-slate-400">
                          <button
                            type="button"
                            onClick={() => setViewingIncidencia(inc)}
                            className="hover:text-sky-400 transition-colors cursor-pointer"
                            title="Ver detalle de incidencia"
                          >
                            <Eye className="w-4 h-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleExportPDF(inc)}
                            className="hover:text-amber-400 transition-colors cursor-pointer"
                            title="Imprimir PDF de incidencia"
                          >
                            <Printer className="w-4 h-4" />
                          </button>

                          {!isViewer && (
                            <>
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(inc)}
                                className="hover:text-white transition-colors cursor-pointer"
                                title="Editar incidencia"
                              >
                                <Edit2 className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => onDerivarATareaCorrectiva(inc)}
                                className="hover:text-emerald-400 transition-colors cursor-pointer"
                                title="Derivar a Tarea Correctiva en Tareas de Planta"
                              >
                                <Wrench className="w-4 h-4" />
                              </button>

                              <button
                                type="button"
                                onClick={() => setConfirmDeleteInc(inc)}
                                className="hover:text-rose-400 transition-colors cursor-pointer"
                                title="Eliminar incidencia"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="p-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <AlertTriangle className="w-7 h-7 text-slate-600" />
                      <p className="text-xs font-semibold">
                        No hay incidencias de planta registradas con los filtros actuales.
                      </p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* 5. MODAL "+ NUEVA INCIDENCIA" ("Registro de Incidencia de Planta") */}
      {isFormModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setIsFormModalOpen(false)}
            className="absolute inset-0 bg-black/75 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-3xl bg-[#111827] border border-[#374151] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-[#0e172b] border-b border-[#374151] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center text-amber-400">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-white">
                    {editingIncidencia
                      ? `Editar Incidencia ${editingIncidencia.codigo}`
                      : 'Registro de Incidencia de Planta'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Documenta ocurrencias mecánicas, fallas operativas y acciones correctivas por etapa
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsFormModalOpen(false)}
                className="p-1.5 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Form Body */}
            <form onSubmit={handleSaveIncidencia} className="p-6 space-y-5 max-h-[82vh] overflow-y-auto dark-scroll">
              {/* Fila superior: Sede *, Equipo / Máquina *, Prioridad / Criticidad */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Sede <span className="text-amber-400">*</span>
                  </label>
                  <select
                    value={formSede}
                    onChange={(e) => setFormSede(e.target.value)}
                    required
                    className="w-full bg-[#111827] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {SEDE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.shortLabel}>
                        {opt.shortLabel}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Equipo / Máquina <span className="text-amber-400">*</span>
                  </label>
                  <select
                    value={formEquipoSelect}
                    onChange={(e) => setFormEquipoSelect(e.target.value)}
                    required
                    className="w-full bg-[#111827] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {equiposCatalogo.map((eq) => (
                      <option key={eq} value={eq}>
                        {eq}
                      </option>
                    ))}
                    <option value="OTRO">Otro / Infraestructura</option>
                  </select>
                  {formEquipoSelect === 'OTRO' && (
                    <input
                      type="text"
                      value={formEquipoCustom}
                      onChange={(e) => setFormEquipoCustom(e.target.value)}
                      placeholder="Especificar equipo o infraestructura..."
                      required
                      className="mt-2 w-full bg-[#111827] border border-amber-500/50 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-400"
                    />
                  )}
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Prioridad / Criticidad
                  </label>
                  <select
                    value={formPrioridad}
                    onChange={(e) => setFormPrioridad(e.target.value)}
                    className="w-full bg-[#111827] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-100 focus:outline-none focus:border-amber-500"
                  >
                    {PRIORIDADES.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Fila de Turno, Fecha, Hora del Suceso y Hora de Registro (Automática) */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-3.5 bg-[#1F2937]/70 border border-[#374151] rounded-xl p-3.5">
                <div className="sm:col-span-1">
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Turno <span className="text-amber-400">*</span>
                  </label>
                  <div className="grid grid-cols-3 gap-1 bg-[#111827] p-1 rounded-xl border border-[#374151]">
                    {TURNOS.map((t) => {
                      const active = formTurno === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setFormTurno(t.id)}
                          className={`py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                            active
                              ? 'bg-[#06B6D4] text-[#082F49] shadow-sm'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Fecha del Suceso
                  </label>
                  <input
                    type="date"
                    value={formFecha}
                    onChange={(e) => setFormFecha(e.target.value)}
                    className="w-full bg-[#111827] border border-[#374151] rounded-xl px-3 py-2 text-xs font-semibold text-slate-100 focus:outline-none focus:border-[#06B6D4] [color-scheme:dark]"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Hora del Suceso
                  </label>
                  <input
                    type="time"
                    value={formHoraSuceso}
                    onChange={(e) => setFormHoraSuceso(e.target.value)}
                    className="w-full bg-[#111827] border border-[#374151] rounded-xl px-3 py-2 text-xs font-semibold text-slate-100 focus:outline-none focus:border-[#06B6D4] [color-scheme:dark]"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-400 block mb-1.5 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-[#06B6D4]" />
                    <span>Hora de Registro</span>
                  </label>
                  <div className="w-full bg-[#111827]/70 border border-[#374151]/80 rounded-xl px-3 py-2 text-xs font-mono font-semibold text-[#06B6D4] select-none">
                    {editingIncidencia
                      ? formatHoraRegistro(editingIncidencia)
                      : 'Automática al grabar'}
                  </div>
                </div>
              </div>

              {/* Selector visual de "Etapa / Área de Ocurrencia *" */}
              <div>
                <label className="text-xs font-bold text-slate-300 block mb-2">
                  Etapa / Área de Ocurrencia <span className="text-amber-400">*</span>
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                  {ETAPAS_PLANTA.map((et) => {
                    const IconComp = et.icon;
                    const isSelected = formEtapa === et.id;
                    return (
                      <button
                        key={et.id}
                        type="button"
                        onClick={() => setFormEtapa(et.id)}
                        className={`flex flex-col items-center justify-center gap-1.5 p-3 rounded-xl border text-center transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-amber-500/15 border-amber-500 text-amber-300 shadow-md shadow-amber-500/10'
                            : 'bg-[#111827] border-[#374151] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                        }`}
                      >
                        <IconComp className={`w-4 h-4 ${isSelected ? 'text-amber-400' : et.color}`} />
                        <span className="text-[11px] font-bold leading-tight">{et.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Campos de texto (2x2) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Ocurrencia (¿Qué sucedió?) <span className="text-amber-400">*</span>
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={formOcurrencia}
                    onChange={(e) => setFormOcurrencia(e.target.value)}
                    placeholder="Describe detalladamente la falla u ocurrencia detectada..."
                    className="w-full bg-[#111827] border border-slate-700/80 rounded-xl p-3 text-xs text-slate-100 focus:outline-none focus:border-amber-500 resize-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Causa / Motivo de la Ocurrencia
                  </label>
                  <textarea
                    rows={3}
                    value={formCausa}
                    onChange={(e) => setFormCausa(e.target.value)}
                    placeholder="Causa raíz identificada o motivo preliminar..."
                    className="w-full bg-[#111827] border border-slate-700/80 rounded-xl p-3 text-xs text-slate-100 focus:outline-none focus:border-amber-500 resize-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Acciones Inmediatas
                  </label>
                  <textarea
                    rows={3}
                    value={formAccionesInmediatas}
                    onChange={(e) => setFormAccionesInmediatas(e.target.value)}
                    placeholder="Medidas de contención o bloqueo aplicadas al instante..."
                    className="w-full bg-[#111827] border border-slate-700/80 rounded-xl p-3 text-xs text-slate-100 focus:outline-none focus:border-amber-500 resize-none"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Acciones Correctivas
                  </label>
                  <textarea
                    rows={3}
                    value={formAccionesCorrectivas}
                    onChange={(e) => setFormAccionesCorrectivas(e.target.value)}
                    placeholder="Reparación definitiva, cambio de repuesto o plan preventivo..."
                    className="w-full bg-[#111827] border border-slate-700/80 rounded-xl p-3 text-xs text-slate-100 focus:outline-none focus:border-amber-500 resize-none"
                  />
                </div>
              </div>

              {/* Fila de responsables y cierre */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end bg-[#111827] border border-[#374151] rounded-xl p-4">
                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Reportado por (Técnica / Personal)
                  </label>
                  <input
                    type="text"
                    value={formReportadoPor}
                    onChange={(e) => setFormReportadoPor(e.target.value)}
                    placeholder="Ej. Rosa Carbajal"
                    className="w-full bg-[#111827] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Responsable
                  </label>
                  <input
                    type="text"
                    list="mto-inc-responsables"
                    value={formResponsable}
                    onChange={(e) => setFormResponsable(e.target.value)}
                    placeholder="Seleccionar o escribir..."
                    className="w-full bg-[#111827] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-amber-500"
                  />
                  <datalist id="mto-inc-responsables">
                    {responsablesCatalogo.map((r) => (
                      <option key={r} value={r} />
                    ))}
                  </datalist>
                </div>

                <div className="flex items-center h-9">
                  <label className="inline-flex items-center gap-2.5 cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={formCerrada}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setFormCerrada(checked);
                        if (checked && !formFechaCierre) {
                          setFormFechaCierre(todayStr);
                        }
                      }}
                      className="w-4 h-4 rounded accent-amber-500 cursor-pointer"
                    />
                    <span className="text-xs font-bold text-slate-200">¿Cerrada?</span>
                  </label>
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-300 block mb-1.5">
                    Fecha de Cierre
                  </label>
                  <input
                    type="date"
                    value={formFechaCierre}
                    disabled={!formCerrada}
                    onChange={(e) => setFormFechaCierre(e.target.value)}
                    className="w-full bg-[#111827] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-100 disabled:opacity-40 focus:outline-none focus:border-amber-500 [color-scheme:dark]"
                  />
                </div>
              </div>

              {/* Sección Evidencias Fotográficas (Opcional - Multiarchivo) */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-300">
                    Evidencias Fotográficas (Opcional - Multiarchivo)
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 text-xs font-bold cursor-pointer transition-all">
                    <Upload className="w-3.5 h-3.5" />
                    <span>+ Subir imágenes</span>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImagesUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                {formEvidencias.length > 0 ? (
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5">
                    {formEvidencias.map((ev) => (
                      <div
                        key={ev.id}
                        className="relative group rounded-xl overflow-hidden border border-slate-700 bg-[#111827] aspect-square"
                      >
                        <img
                          src={ev.dataUrl}
                          alt={ev.name}
                          className="w-full h-full object-cover"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setFormEvidencias((prev) => prev.filter((x) => x.id !== ev.id))
                          }
                          className="absolute top-1 right-1 p-1 rounded-full bg-rose-600 text-white opacity-90 hover:opacity-100 cursor-pointer"
                          title="Quitar imagen"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="p-4 rounded-xl border border-dashed border-[#374151] bg-[#111827]/60 text-center text-xs text-slate-500">
                    No se han adjuntado fotografías todavía.
                  </div>
                )}
              </div>

              {/* Pie del modal: Cancelar y Grabar Incidencia */}
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#374151]">
                <button
                  type="button"
                  onClick={() => setIsFormModalOpen(false)}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 cursor-pointer transition-all"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold shadow-lg shadow-amber-500/20 disabled:opacity-50 cursor-pointer transition-all"
                >
                  {isSaving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4 stroke-[2.5]" />}
                  <span>{isSaving ? 'Grabando...' : 'Grabar Incidencia'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DE VISTA DETALLE DE INCIDENCIA + DERIVAR A TAREA CORRECTIVA */}
      {viewingIncidencia && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setViewingIncidencia(null)}
            className="absolute inset-0 bg-black/75 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-2xl bg-[#111827] border border-[#374151] rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-6 py-4 bg-[#0e172b] border-b border-[#374151] flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2.5">
                  <span className="text-base font-extrabold text-amber-400">
                    {viewingIncidencia.codigo}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-md text-[11px] font-bold bg-[#131e36] border border-sky-500/25 text-sky-300 uppercase">
                    {viewingIncidencia.sede}
                  </span>
                  {viewingIncidencia.estado === 'CERRADA' ? (
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full border bg-emerald-500/10 border-emerald-500/30 text-emerald-400">
                      Cerrada
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 text-[11px] font-bold rounded-full border bg-amber-500/10 border-amber-500/30 text-amber-400">
                      Abierta
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#06B6D4]" />
                    <span>Fecha: <strong className="text-slate-200">{viewingIncidencia.fecha}</strong></span>
                  </span>
                  {viewingIncidencia.turno && (
                    <span>
                      • Turno: <strong className="text-slate-200">{viewingIncidencia.turno}</strong>
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1">
                    • <Clock className="w-3 h-3 text-amber-400" />
                    <span>Suceso: <strong className="text-slate-200 font-mono">{viewingIncidencia.horaSuceso || '—'}</strong></span>
                  </span>
                  <span>
                    • Registro: <strong className="text-[#06B6D4] font-mono">{formatHoraRegistro(viewingIncidencia)}</strong>
                  </span>
                  {viewingIncidencia.fechaCierre && (
                    <span>• Cierre: <strong className="text-emerald-400">{viewingIncidencia.fechaCierre}</strong></span>
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingIncidencia(null)}
                className="p-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4 max-h-[78vh] overflow-y-auto dark-scroll">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-xl bg-[#111827] border border-[#374151]">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Equipo / Máquina
                  </span>
                  <span className="text-xs font-extrabold text-sky-400 mt-1 block">
                    {viewingIncidencia.equipo}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Etapa / Área
                  </span>
                  <div className="mt-1">{renderEtapaBadge(viewingIncidencia.etapa)}</div>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Prioridad
                  </span>
                  <span className="text-xs font-bold text-slate-200 mt-1 block">
                    {viewingIncidencia.prioridad || 'Media'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-xl bg-[#111827] border border-[#374151]">
                  <span className="text-[10px] font-bold uppercase text-amber-400 block mb-1">
                    Ocurrencia (¿Qué sucedió?)
                  </span>
                  <p className="text-xs text-slate-200 whitespace-pre-wrap leading-relaxed">
                    {viewingIncidencia.ocurrencia}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-[#111827] border border-[#374151]">
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-1">
                    Causa / Motivo
                  </span>
                  <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {viewingIncidencia.causa || 'Sin causa registrada.'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-[#111827] border border-[#374151]">
                  <span className="text-[10px] font-bold uppercase text-sky-400 block mb-1">
                    Acciones Inmediatas
                  </span>
                  <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {viewingIncidencia.accionesInmediatas || 'No especificadas.'}
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-[#111827] border border-[#374151]">
                  <span className="text-[10px] font-bold uppercase text-emerald-400 block mb-1">
                    Acciones Correctivas
                  </span>
                  <p className="text-xs text-slate-300 whitespace-pre-wrap leading-relaxed">
                    {viewingIncidencia.accionesCorrectivas || 'No especificadas.'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 p-3.5 rounded-xl bg-[#111827] border border-[#374151] text-xs">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Reportado por
                  </span>
                  <span className="text-slate-200 font-semibold">
                    {viewingIncidencia.reportadoPor || 'Personal de Planta'}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">
                    Responsable Asignado
                  </span>
                  <span className="text-slate-200 font-semibold">
                    {viewingIncidencia.responsable || 'Sin asignar'}
                  </span>
                </div>
              </div>

              {parseEvidencias(viewingIncidencia.evidenciasJson).length > 0 && (
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block mb-2">
                    Evidencias Fotográficas
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {parseEvidencias(viewingIncidencia.evidenciasJson).map((ev) => (
                      <a
                        key={ev.id}
                        href={ev.dataUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="block rounded-xl overflow-hidden border border-slate-700 bg-[#111827] aspect-video"
                      >
                        <img
                          src={ev.dataUrl}
                          alt={ev.name}
                          className="w-full h-full object-cover hover:scale-105 transition-transform"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#374151]">
                <button
                  type="button"
                  onClick={() => handleExportPDF(viewingIncidencia)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-amber-400" />
                  <span>Imprimir Ficha PDF</span>
                </button>

                {!isViewer && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const inc = viewingIncidencia;
                        setViewingIncidencia(null);
                        onDerivarATareaCorrectiva(inc);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/40 text-sky-300 text-xs font-bold cursor-pointer"
                    >
                      <Wrench className="w-3.5 h-3.5" />
                      <span>Derivar a Tarea Correctiva</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const inc = viewingIncidencia;
                        setViewingIncidencia(null);
                        handleOpenEdit(inc);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold cursor-pointer"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      <span>Editar</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL DE CONFIRMACIÓN DE ELIMINACIÓN */}
      {confirmDeleteInc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            onClick={() => setConfirmDeleteInc(null)}
            className="absolute inset-0 bg-black/75 backdrop-blur-xs"
          />
          <div className="relative z-10 w-full max-w-md bg-[#111827] border border-[#374151] rounded-2xl p-6 shadow-2xl text-center">
            <div className="w-12 h-12 rounded-full bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400 mx-auto mb-3">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h4 className="text-base font-extrabold text-white">
              ¿Eliminar Incidencia {confirmDeleteInc.codigo}?
            </h4>
            <p className="text-xs text-slate-400 mt-1.5">
              Esta acción eliminará permanentemente el registro de la incidencia del equipo{' '}
              <span className="text-slate-200 font-bold">{confirmDeleteInc.equipo}</span>.
            </p>
            <div className="grid grid-cols-2 gap-3 mt-5">
              <button
                type="button"
                onClick={() => setConfirmDeleteInc(null)}
                className="py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                className="py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-extrabold text-white cursor-pointer"
              >
                Sí, Eliminar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
