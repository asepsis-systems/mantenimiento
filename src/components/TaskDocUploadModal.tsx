'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Folder,
  FileText,
  Upload,
  CheckCircle2,
  X,
  RefreshCw,
  Eye,
  Calendar,
  Loader2,
  AlertCircle,
  PlusCircle,
} from 'lucide-react';
import { TaskModal } from '@/components/TaskModal';
import { addFrequency } from '@/lib/date-utils';
import {
  LICENSE_SECTIONS,
  LicenseSectionName,
  TASK_SYNC_DOC_TYPES,
  SyncDocTypeKey,
  EQUIPOS_PLACEHOLDERS,
  normalizeFolderKey,
  normalizeTextKey,
  inferSectionFromTask,
} from '@/lib/licencias-sync';
import { normalizeSede } from '@/config/sedes';

interface TaskSummary {
  id: string;
  equipo?: string | null;
  sede?: string | null;
  fecha?: string | null;
  fechaCulminado?: string | null;
  frecuenciaMeses?: number | null;
  proximaEjecucion?: string | null;
  esRecurrente?: boolean;
}

interface LicenseRecord {
  id: string;
  name: string;
  details: string | null;
  carpetaId: string | null;
  archivoNombreCertificado?: string | null;
  archivoNombreProtocolo?: string | null;
  archivoNombreInformeTecnico?: string | null;
  archivoNombreFactura?: string | null;
  archivoNombrePresupuesto?: string | null;
  vencimientoCertificado?: string | null;
  vencimientoProtocolo?: string | null;
  vencimientoInformeTecnico?: string | null;
  vencimientoFactura?: string | null;
  vencimientoPresupuesto?: string | null;
}

interface CarpetaRecord {
  id: string;
  nombre: string;
}

interface DocSlotState {
  file: File | null;
  customName: string;
  expiryDate: string; // YYYY-MM-DD
}

interface TaskDocUploadModalProps {
  isOpen: boolean;
  task: TaskSummary | null;
  onClose: () => void;
  onSuccess: (updatedTarea: any, summaryMsg: string) => void;
  onError: (msg: string) => void;
  onPreviewFile: (fileName: string, originalName?: string) => void;
}

const CREATE_NEW_VALUE = '__CREATE_NEW__';

function createInitialDocSlots(defaultExpiry: string): Record<SyncDocTypeKey, DocSlotState> {
  return {
    certificado: { file: null, customName: '', expiryDate: defaultExpiry },
    protocolo: { file: null, customName: '', expiryDate: defaultExpiry },
    informeTecnico: { file: null, customName: '', expiryDate: defaultExpiry },
    factura: { file: null, customName: '', expiryDate: '' },
    presupuesto: { file: null, customName: '', expiryDate: '' },
  };
}

function getLicenseSede(lic: LicenseRecord): string {
  if (lic.details) {
    try {
      const parsed = JSON.parse(lic.details);
      const norm = normalizeSede(parsed.sede);
      if (norm) return norm;
    } catch {}
  }
  const upper = (lic.name || '').toUpperCase();
  if (upper.includes('TRUJILLO')) return 'TRUJILLO';
  if (upper.includes('COCHERA')) return 'COCHERA';
  return 'LIMA';
}

export const TaskDocUploadModal: React.FC<TaskDocUploadModalProps> = ({
  isOpen,
  task,
  onClose,
  onSuccess,
  onError,
  onPreviewFile,
}) => {
  const [selectedSection, setSelectedSection] = useState<LicenseSectionName>('EQUIPOS');
  const [activeDocType, setActiveDocType] = useState<SyncDocTypeKey>('certificado');
  const [docSlots, setDocSlots] = useState<Record<SyncDocTypeKey, DocSlotState>>(() =>
    createInitialDocSlots('')
  );

  const [carpetas, setCarpetas] = useState<CarpetaRecord[]>([]);
  const [allLicenses, setAllLicenses] = useState<LicenseRecord[]>([]);
  const [historyFiles, setHistoryFiles] = useState<any[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(false);

  // Target record inside the selected section: either license ID, "placeholder:<name>", or CREATE_NEW_VALUE
  const [selectedTargetValue, setSelectedTargetValue] = useState<string>(CREATE_NEW_VALUE);
  const [newRecordName, setNewRecordName] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [localError, setLocalError] = useState<string>('');

  // Compute default expiry date from task preventive info (YYYY-MM-DD)
  const defaultExpiryIso = useMemo(() => {
    if (!task) return '';
    if (task.proximaEjecucion) return task.proximaEjecucion.substring(0, 10);
    if (task.frecuenciaMeses && task.esRecurrente !== false) {
      const base = task.fechaCulminado || task.fecha;
      if (base) return addFrequency(base, task.frecuenciaMeses);
    }
    return '';
  }, [task]);

  // Reset & fetch Licencias catalog + task history whenever modal opens
  useEffect(() => {
    if (!isOpen || !task) return;

    const inferredSection = inferSectionFromTask(task.equipo);
    setSelectedSection(inferredSection);
    setActiveDocType('certificado');
    setDocSlots(createInitialDocSlots(defaultExpiryIso));
    setNewRecordName((task.equipo || '').split('|')[0].trim().toUpperCase());
    setLocalError('');
    setHistoryFiles([]);

    let cancelled = false;
    const loadData = async () => {
      setLoadingCatalog(true);
      try {
        const [histRes, carpRes, licRes] = await Promise.all([
          fetch(`/api/tareas/archivo?id=${encodeURIComponent(task.id)}&list=true`),
          fetch('/api/licencias/carpetas'),
          fetch('/api/licencias?carpetaId=all'),
        ]);
        const [histData, carpData, licData] = await Promise.all([
          histRes.json().catch(() => ({ success: false })),
          carpRes.json().catch(() => ({ success: false })),
          licRes.json().catch(() => ({ success: false })),
        ]);

        if (cancelled) return;
        if (histData.success) setHistoryFiles(histData.files || []);
        if (carpData.success) setCarpetas(carpData.carpetas || []);
        if (licData.success) setAllLicenses(licData.licenses || []);
      } catch (err) {
        console.error('Error cargando catálogo de Licencias y Permisos:', err);
      } finally {
        if (!cancelled) setLoadingCatalog(false);
      }
    };
    loadData();

    return () => {
      cancelled = true;
    };
  }, [isOpen, task?.id, defaultExpiryIso]);

  // Options for the currently selected section
  const sectionTargetOptions = useMemo(() => {
    const folder = carpetas.find(
      (c) => normalizeFolderKey(c.nombre) === normalizeFolderKey(selectedSection)
    );

    const sectionLicenses = allLicenses.filter((lic) => {
      if (folder) return lic.carpetaId === folder.id;
      return selectedSection === 'EQUIPOS' ? lic.carpetaId === null : false;
    });

    const opts: Array<{
      value: string;
      label: string;
      sede: string;
      license?: LicenseRecord;
      isPlaceholder?: boolean;
    }> = sectionLicenses.map((lic) => ({
      value: lic.id,
      label: lic.name,
      sede: getLicenseSede(lic),
      license: lic,
    }));

    if (selectedSection === 'EQUIPOS') {
      const existingNorms = new Set(sectionLicenses.map((l) => normalizeTextKey(l.name)));
      EQUIPOS_PLACEHOLDERS.forEach((phName) => {
        if (!existingNorms.has(normalizeTextKey(phName))) {
          const upper = phName.toUpperCase();
          const phSede = upper.includes('TRUJILLO')
            ? 'TRUJILLO'
            : upper.includes('COCHERA')
            ? 'COCHERA'
            : 'LIMA';
          opts.push({
            value: `placeholder:${phName}`,
            label: phName,
            sede: phSede,
            isPlaceholder: true,
          });
        }
      });
    }

    opts.sort((a, b) =>
      a.label.localeCompare(b.label, 'es', { numeric: true, sensitivity: 'base' })
    );
    return opts;
  }, [carpetas, allLicenses, selectedSection]);

  // Auto-select matching machine/record whenever section or catalog updates
  useEffect(() => {
    if (!isOpen || !task) return;
    const taskPrimaryEquipo = (task.equipo || '').split('|')[0].trim();
    const taskNorm = normalizeTextKey(taskPrimaryEquipo);
    const taskSede = normalizeSede(task.sede) || 'LIMA';

    if (taskNorm) {
      // Exact normalized match preferring same sede
      const exactMatches = sectionTargetOptions.filter(
        (opt) => normalizeTextKey(opt.label) === taskNorm
      );
      if (exactMatches.length > 0) {
        const sameSede = exactMatches.find((m) => m.sede === taskSede);
        setSelectedTargetValue((sameSede || exactMatches[0]).value);
        return;
      }

      // Partial match (e.g. "AUTOCLAVE V1" vs "V1")
      const partialMatches = sectionTargetOptions.filter((opt) => {
        const optNorm = normalizeTextKey(opt.label);
        return (
          optNorm.length >= 3 &&
          taskNorm.length >= 3 &&
          (optNorm.includes(taskNorm) || taskNorm.includes(optNorm))
        );
      });
      if (partialMatches.length > 0) {
        const sameSede = partialMatches.find((m) => m.sede === taskSede);
        setSelectedTargetValue((sameSede || partialMatches[0]).value);
        return;
      }
    }

    // Fallback: create new with task equipo name (or section name)
    setSelectedTargetValue(CREATE_NEW_VALUE);
    setNewRecordName((taskPrimaryEquipo || selectedSection).toUpperCase());
  }, [isOpen, task?.id, selectedSection, sectionTargetOptions]);

  const selectedTargetOption = useMemo(
    () => sectionTargetOptions.find((o) => o.value === selectedTargetValue) || null,
    [sectionTargetOptions, selectedTargetValue]
  );

  const resolvedTargetName = useMemo(() => {
    if (selectedTargetValue === CREATE_NEW_VALUE) {
      return newRecordName.trim().toUpperCase();
    }
    return selectedTargetOption?.label || '';
  }, [selectedTargetValue, newRecordName, selectedTargetOption]);

  const stagedEntries = useMemo(() => {
    return TASK_SYNC_DOC_TYPES.filter((dt) => docSlots[dt.key].file !== null).map((dt) => ({
      docType: dt,
      slot: docSlots[dt.key],
    }));
  }, [docSlots]);

  const activeDocMeta = useMemo(
    () => TASK_SYNC_DOC_TYPES.find((d) => d.key === activeDocType) || TASK_SYNC_DOC_TYPES[0],
    [activeDocType]
  );

  const activeSlot = docSlots[activeDocType];

  const handleFileChange = (docKey: SyncDocTypeKey, file: File | null) => {
    if (file && file.size > 100 * 1024 * 1024) {
      setLocalError('El archivo excede el límite máximo permitido de 100MB.');
      return;
    }
    setLocalError('');
    setDocSlots((prev) => {
      const current = prev[docKey];
      const nextCustomName =
        file && !current.customName.trim() ? file.name : !file ? '' : current.customName;
      return {
        ...prev,
        [docKey]: {
          ...current,
          file,
          customName: nextCustomName,
        },
      };
    });
  };

  const handleSubmit = async () => {
    if (!task) return;
    if (stagedEntries.length === 0) {
      setLocalError('Selecciona al menos un archivo en alguno de los tipos de documento.');
      return;
    }
    if (selectedTargetValue === CREATE_NEW_VALUE && !newRecordName.trim()) {
      setLocalError('Ingresa el nombre del registro/máquina para Licencias y Permisos.');
      return;
    }

    setLocalError('');
    setIsSubmitting(true);
    try {
      const existingCount = historyFiles.length;
      if (existingCount + stagedEntries.length > 10) {
        throw new Error(
          `Esta tarea ya tiene ${existingCount} archivos. El límite máximo es 10 archivos por tarea.`
        );
      }

      const targetLicenseId =
        selectedTargetOption && !selectedTargetOption.isPlaceholder
          ? selectedTargetOption.value
          : '';
      const targetLicenseName = resolvedTargetName;

      const syncedLabels: string[] = [];
      let latestTarea: any = null;

      for (const { docType, slot } of stagedEntries) {
        if (!slot.file) continue;
        const formData = new FormData();
        formData.append('file', slot.file);
        formData.append('id', task.id);
        formData.append('customName', slot.customName.trim() || slot.file.name);
        formData.append('syncSection', selectedSection);
        formData.append('docType', docType.key);
        if (targetLicenseId) {
          formData.append('licenseId', targetLicenseId);
        }
        if (targetLicenseName) {
          formData.append('licenseName', targetLicenseName);
        }
        if (slot.expiryDate) {
          formData.append('expiryDate', slot.expiryDate);
        }

        const res = await fetch('/api/tareas/upload', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          throw new Error(data.error || `Error al subir ${docType.label}`);
        }
        latestTarea = data.tarea;
        if (data.syncedLicense) {
          syncedLabels.push(data.syncedLicense.docLabel);
        }
      }

      // Fetch refreshed task if needed
      if (!latestTarea) {
        const res = await fetch(`/api/tareas/${task.id}`);
        const data = await res.json();
        if (res.ok && data.success) latestTarea = data.tarea;
      }

      const syncSummary =
        syncedLabels.length > 0
          ? `Documento(s) subidos y sincronizados con Licencias y Permisos (${selectedSection} → ${targetLicenseName}: ${syncedLabels.join(', ')}).`
          : 'Documento(s) cargados con éxito.';

      onSuccess(latestTarea, syncSummary);
      onClose();
    } catch (err: any) {
      const msg = err.message || 'Error al subir y sincronizar documentos.';
      setLocalError(msg);
      onError(msg);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!task) return null;

  return (
    <TaskModal
      isOpen={isOpen}
      title="Subir y Sincronizar Documentos"
      onClose={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div className="space-y-5 text-slate-200">
        {localError && (
          <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
            <span>{localError}</span>
          </div>
        )}

        {/* PASO 1: SECCIÓN + REGISTRO DESTINO */}
        <div className="space-y-3 p-4 rounded-2xl bg-[#111827]/80 border border-[#374151]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[11px] font-extrabold flex items-center justify-center">
                1
              </span>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
                Escoger Sección (Licencias y Permisos)
              </h4>
            </div>
            {loadingCatalog && (
              <span className="inline-flex items-center gap-1.5 text-[10px] text-slate-400">
                <Loader2 className="w-3 h-3 animate-spin text-sky-400" />
                Cargando...
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {LICENSE_SECTIONS.map((section) => {
              const isActive = selectedSection === section;
              const activeClass =
                section === 'EQUIPOS'
                  ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white border-cyan-400/50 shadow-lg shadow-cyan-500/20'
                  : section === 'ELÉCTRICO'
                  ? 'bg-gradient-to-r from-pink-600 to-rose-600 text-white border-pink-400/50 shadow-lg shadow-pink-500/20'
                  : section === 'PLANTA'
                  ? 'bg-gradient-to-r from-amber-600 to-yellow-600 text-white border-amber-400/50 shadow-lg shadow-amber-500/20'
                  : 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white border-emerald-400/50 shadow-lg shadow-emerald-500/20';

              const iconColor = isActive
                ? 'text-white'
                : section === 'EQUIPOS'
                ? 'text-cyan-400'
                : section === 'ELÉCTRICO'
                ? 'text-pink-400'
                : section === 'PLANTA'
                ? 'text-amber-400'
                : 'text-emerald-400';

              return (
                <button
                  key={section}
                  type="button"
                  onClick={() => setSelectedSection(section)}
                  className={`flex items-center justify-center gap-1.5 rounded-2xl border px-2.5 py-3 text-[11px] font-extrabold transition-all cursor-pointer ${
                    isActive
                      ? activeClass
                      : 'bg-[#1F2937] border-slate-700/80 text-slate-300 hover:bg-[#263346] hover:text-white'
                  }`}
                >
                  <Folder className={`w-4 h-4 shrink-0 ${iconColor}`} />
                  <span className="truncate">{section}</span>
                </button>
              );
            })}
          </div>

          {/* Equipo / Registro destino dentro de la sección */}
          <div className="pt-2 space-y-2">
            <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block">
              Registro / Máquina destino en {selectedSection}
            </label>
            <select
              value={selectedTargetValue}
              onChange={(e) => setSelectedTargetValue(e.target.value)}
              className="w-full bg-[#1F2937] border border-slate-700/80 rounded-xl px-3.5 py-2.5 text-xs font-semibold text-slate-200 focus:outline-none focus:border-sky-500 cursor-pointer"
            >
              {sectionTargetOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label} ({opt.sede}){opt.isPlaceholder ? ' — se creará automáticamente' : ''}
                </option>
              ))}
              <option value={CREATE_NEW_VALUE}>
                + Crear nuevo registro en {selectedSection}...
              </option>
            </select>

            {selectedTargetValue === CREATE_NEW_VALUE && (
              <div className="flex items-center gap-2">
                <PlusCircle className="w-4 h-4 text-sky-400 shrink-0" />
                <input
                  type="text"
                  value={newRecordName}
                  onChange={(e) => setNewRecordName(e.target.value)}
                  placeholder={`Nombre del nuevo registro en ${selectedSection} (ej. ${task.equipo || 'PLANTA LIMA'})`}
                  className="w-full bg-[#1F2937] border border-sky-500/40 rounded-xl px-3 py-2 text-xs font-semibold text-white placeholder-slate-500 focus:outline-none focus:border-sky-400"
                />
              </div>
            )}
          </div>
        </div>

        {/* PASO 2: ESCOGER TIPO DE DOCUMENTO */}
        <div className="space-y-3 p-4 rounded-2xl bg-[#111827]/80 border border-[#374151]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-sky-500/20 border border-sky-500/40 text-sky-300 text-[11px] font-extrabold flex items-center justify-center">
                2
              </span>
              <h4 className="text-xs font-extrabold uppercase tracking-wider text-white">
                Escoger Tipo de Documento
              </h4>
            </div>
            <span className="text-[10px] text-slate-400">
              Puedes adjuntar 1 o varios tipos a la vez
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {TASK_SYNC_DOC_TYPES.map((dt) => {
              const isSelected = activeDocType === dt.key;
              const isStaged = docSlots[dt.key].file !== null;
              const existingLicFile = selectedTargetOption?.license
                ? (selectedTargetOption.license as any)[dt.nameField]
                : null;

              return (
                <button
                  key={dt.key}
                  type="button"
                  onClick={() => setActiveDocType(dt.key)}
                  className={`relative flex flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-center transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-sky-500/20 border-sky-400 text-white shadow-md shadow-sky-500/15'
                      : isStaged
                      ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/15'
                      : 'bg-[#1F2937] border-slate-700/80 text-slate-300 hover:bg-[#263346] hover:text-white'
                  }`}
                >
                  <span className="text-[10px] font-extrabold tracking-wide leading-tight">
                    {dt.label}
                  </span>
                  {isStaged ? (
                    <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-400">
                      <CheckCircle2 className="w-2.5 h-2.5" />
                      Listo
                    </span>
                  ) : existingLicFile ? (
                    <span
                      className="text-[9px] text-amber-400/90 font-semibold truncate max-w-full"
                      title={`En Licencias: ${existingLicFile}`}
                    >
                      Reemplazar
                    </span>
                  ) : (
                    <span className="text-[9px] text-slate-500 font-medium">Vacío</span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Zona de carga para el tipo activo */}
          <div className="pt-2 space-y-3 border-t border-white/5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                <span>Archivo para {activeDocMeta.label}</span>
              </span>
              {selectedTargetOption?.license &&
                (selectedTargetOption.license as any)[activeDocMeta.nameField] && (
                  <span className="text-[10px] text-amber-400 font-medium truncate max-w-[240px]">
                    Actual en Licencias:{' '}
                    {(selectedTargetOption.license as any)[activeDocMeta.nameField]}
                  </span>
                )}
            </div>

            <div className="flex items-center gap-2">
              <input
                key={activeDocType}
                type="file"
                id={`sync-doc-file-${activeDocType}`}
                accept=".pdf,.jpg,.jpeg,.png,.gif,.doc,.docx,.xls,.xlsx"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  handleFileChange(activeDocType, file);
                  e.target.value = '';
                }}
              />
              <label
                htmlFor={`sync-doc-file-${activeDocType}`}
                className={`flex-1 flex items-center justify-center gap-2 py-3 px-4 rounded-xl border border-dashed text-xs font-bold cursor-pointer transition-all ${
                  activeSlot.file
                    ? 'bg-emerald-500/10 border-emerald-500/50 text-emerald-300 hover:bg-emerald-500/15'
                    : 'bg-[#1F2937] border-slate-600 text-slate-300 hover:border-sky-400 hover:text-white'
                }`}
              >
                <Upload className="w-4 h-4 shrink-0" />
                <span className="truncate">
                  {activeSlot.file
                    ? activeSlot.file.name
                    : `Seleccionar archivo para ${activeDocMeta.label} (PDF, JPG, PNG, DOC, XLS)`}
                </span>
              </label>
              {activeSlot.file && (
                <button
                  type="button"
                  onClick={() => handleFileChange(activeDocType, null)}
                  className="p-3 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 cursor-pointer"
                  title="Quitar archivo"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Nombre del Archivo
                </label>
                <input
                  type="text"
                  value={activeSlot.customName}
                  onChange={(e) =>
                    setDocSlots((prev) => ({
                      ...prev,
                      [activeDocType]: { ...prev[activeDocType], customName: e.target.value },
                    }))
                  }
                  placeholder={`Ej. ${activeDocMeta.shortLabel} ${resolvedTargetName || ''}`}
                  className="w-full bg-[#1F2937] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-sky-500"
                />
              </div>

              <div>
                <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-1 flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-sky-400" />
                  <span>Vencimiento en Licencias (Opcional)</span>
                </label>
                <input
                  type="date"
                  value={activeSlot.expiryDate}
                  onChange={(e) =>
                    setDocSlots((prev) => ({
                      ...prev,
                      [activeDocType]: { ...prev[activeDocType], expiryDate: e.target.value },
                    }))
                  }
                  className="w-full bg-[#1F2937] border border-slate-700/80 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-sky-500 [color-scheme:dark]"
                />
              </div>
            </div>

            {/* Chips de archivos listos para subir */}
            {stagedEntries.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase mr-1">
                  Listos para subir:
                </span>
                {stagedEntries.map(({ docType, slot }) => (
                  <span
                    key={docType.key}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 text-[10px] font-bold"
                  >
                    <span>
                      {docType.label}: {slot.file?.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleFileChange(docType.key, null)}
                      className="text-emerald-200 hover:text-rose-300 cursor-pointer"
                      title="Quitar"
                    >
                      ✕
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Banner de confirmación de sincronización */}
        <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/25 flex items-start gap-2.5 text-[11px] text-sky-200">
          <RefreshCw className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-white">Sincronización con Licencias y Permisos: </span>
            <span>
              Se guardará en esta tarea y se reflejará automáticamente en{' '}
              <strong className="text-sky-300">{selectedSection}</strong> →{' '}
              <strong className="text-sky-300">{resolvedTargetName || 'Sin definir'}</strong> →{' '}
              <strong className="text-sky-300">
                {stagedEntries.length > 0
                  ? stagedEntries.map((e) => e.docType.label).join(', ')
                  : activeDocMeta.label}
              </strong>
              .
            </span>
          </div>
        </div>

        {/* Historial existente en esta tarea */}
        {historyFiles.length > 0 && (
          <div className="space-y-2">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              Documentos ya adjuntos en esta tarea ({historyFiles.length})
            </span>
            <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1 dark-scroll">
              {historyFiles.map((f: any) => {
                const fileName = (f.path || '').split('/').pop();
                return (
                  <div
                    key={f.id}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#111827] border border-[#374151] text-xs"
                  >
                    <span className="truncate text-slate-300 font-medium pr-2" title={f.originalName}>
                      {f.originalName}
                    </span>
                    <button
                      type="button"
                      onClick={() => onPreviewFile(fileName, f.originalName)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-[10px] font-bold shrink-0 cursor-pointer"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Ver</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Botones */}
        <div className="flex items-center justify-end gap-3 pt-2 border-t border-white/5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2.5 rounded-xl hover:bg-white/5 border border-white/10 text-xs font-bold text-slate-400 hover:text-white transition-all cursor-pointer disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSubmitting || stagedEntries.length === 0}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white text-xs font-extrabold disabled:opacity-50 transition-all shadow-lg shadow-cyan-600/20 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Subiendo y sincronizando...</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                <span>
                  Subir y Sincronizar
                  {stagedEntries.length > 1 ? ` (${stagedEntries.length})` : ''}
                </span>
              </>
            )}
          </button>
        </div>
      </div>
    </TaskModal>
  );
};
