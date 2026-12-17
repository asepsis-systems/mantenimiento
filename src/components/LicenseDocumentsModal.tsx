'use client';

import React, { useEffect, useState } from 'react';
import {
  X,
  FileText,
  Upload,
  Trash2,
  Eye,
  Download,
  Calendar,
  Check,
  Loader2,
  AlertCircle,
  Save,
} from 'lucide-react';

export type CoreDocType = 'certificado' | 'protocolo' | 'informeTecnico' | 'factura';

export interface CoreLicenseItem {
  id: string;
  name: string;
  entity: string;
  code: string | null;
  issueDate: string;
  expiryDate: string;
  status: string;
  details: string | null;
  carpetaId: string | null;
  archivoNombreCertificado: string | null;
  archivoPathCertificado: string | null;
  vencimientoCertificado: string | null;
  archivoNombreProtocolo: string | null;
  archivoPathProtocolo: string | null;
  vencimientoProtocolo: string | null;
  archivoNombreInformeTecnico: string | null;
  archivoPathInformeTecnico: string | null;
  vencimientoInformeTecnico: string | null;
  archivoNombreFactura: string | null;
  archivoPathFactura: string | null;
  vencimientoFactura: string | null;
}

const CORE_DOC_CONFIGS: Array<{
  key: CoreDocType;
  label: string;
  nameField: keyof CoreLicenseItem;
  pathField: keyof CoreLicenseItem;
  expiryField: keyof CoreLicenseItem;
}> = [
  {
    key: 'certificado',
    label: 'CERTIFICADO',
    nameField: 'archivoNombreCertificado',
    pathField: 'archivoPathCertificado',
    expiryField: 'vencimientoCertificado',
  },
  {
    key: 'protocolo',
    label: 'PROTOCOLO',
    nameField: 'archivoNombreProtocolo',
    pathField: 'archivoPathProtocolo',
    expiryField: 'vencimientoProtocolo',
  },
  {
    key: 'informeTecnico',
    label: 'INFORME TÉCNICO',
    nameField: 'archivoNombreInformeTecnico',
    pathField: 'archivoPathInformeTecnico',
    expiryField: 'vencimientoInformeTecnico',
  },
  {
    key: 'factura',
    label: 'FACTURA',
    nameField: 'archivoNombreFactura',
    pathField: 'archivoPathFactura',
    expiryField: 'vencimientoFactura',
  },
];

function toIsoDate(val?: string | null): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return trimmed.substring(0, 10);
  const parts = trimmed.split('/');
  if (parts.length === 3) {
    const [dd, mm, yyyy] = parts;
    if (dd && mm && yyyy && yyyy.length === 4) {
      return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
    }
  }
  return '';
}

function isoToDisplay(iso: string): string {
  if (!iso) return '';
  const parts = iso.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return iso;
}

function getExpiryBadge(isoDate: string): { variant: 'active' | 'dueSoon' | 'expired'; label: string } | null {
  if (!isoDate) return null;
  const parts = isoDate.split('-');
  if (parts.length !== 3) return null;
  const target = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  if (Number.isNaN(target.getTime())) return null;
  const now = new Date();
  const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.ceil((target.getTime() - todayLocal.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) {
    const abs = Math.abs(diffDays);
    return { variant: 'expired', label: `Venció hace ${abs} día${abs === 1 ? '' : 's'}` };
  }
  if (diffDays <= 30) {
    return { variant: 'dueSoon', label: `Vence en ${diffDays} día${diffDays === 1 ? '' : 's'}` };
  }
  return { variant: 'active', label: 'Activo' };
}

interface LicenseDocumentsModalProps {
  isOpen: boolean;
  machineName: string;
  sedeLabel: string;
  sectionLabel: string;
  license: CoreLicenseItem | null;
  isViewer: boolean;
  onEnsureLicense: (machineName: string) => Promise<CoreLicenseItem | null>;
  onPreview: (licenseId: string, filename: string | null, docType: CoreDocType) => void;
  onRefresh: () => Promise<void>;
  onClose: () => void;
}

export const LicenseDocumentsModal: React.FC<LicenseDocumentsModalProps> = ({
  isOpen,
  machineName,
  sedeLabel,
  sectionLabel,
  license,
  isViewer,
  onEnsureLicense,
  onPreview,
  onRefresh,
  onClose,
}) => {
  const [localLicense, setLocalLicense] = useState<CoreLicenseItem | null>(license);
  const [dateInputs, setDateInputs] = useState<Record<CoreDocType, string>>({
    certificado: '',
    protocolo: '',
    informeTecnico: '',
    factura: '',
  });
  const [savingDateDoc, setSavingDateDoc] = useState<CoreDocType | null>(null);
  const [savedDateDoc, setSavedDateDoc] = useState<CoreDocType | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState<CoreDocType | null>(null);
  const [deletingDoc, setDeletingDoc] = useState<CoreDocType | null>(null);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setLocalLicense(license);
    setDateInputs({
      certificado: toIsoDate(license?.vencimientoCertificado),
      protocolo: toIsoDate(license?.vencimientoProtocolo),
      informeTecnico: toIsoDate(license?.vencimientoInformeTecnico),
      factura: toIsoDate(license?.vencimientoFactura),
    });
    setSavedDateDoc(null);
    setErrorMsg('');
  }, [isOpen, license, machineName]);

  if (!isOpen) return null;

  const ensureActiveLicense = async (): Promise<CoreLicenseItem | null> => {
    if (localLicense?.id) return localLicense;
    const created = await onEnsureLicense(machineName);
    if (created) {
      setLocalLicense(created);
    }
    return created;
  };

  const handleSaveExpiry = async (docType: CoreDocType, overrideIso?: string) => {
    const cfg = CORE_DOC_CONFIGS.find((c) => c.key === docType);
    if (!cfg) return;

    setSavingDateDoc(docType);
    setErrorMsg('');
    try {
      const target = await ensureActiveLicense();
      if (!target) {
        throw new Error('No se pudo inicializar el registro del equipo.');
      }

      const isoValue = overrideIso !== undefined ? overrideIso : dateInputs[docType];
      const displayValue = isoValue ? isoToDisplay(isoValue) : null;

      const res = await fetch(`/api/licencias/${target.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          [cfg.expiryField]: displayValue,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Error al guardar la fecha de vencimiento.');
      }

      if (data.license) {
        setLocalLicense(data.license);
      }
      if (overrideIso !== undefined) {
        setDateInputs((prev) => ({ ...prev, [docType]: overrideIso }));
      }
      setSavedDateDoc(docType);
      setTimeout(() => {
        setSavedDateDoc((prev) => (prev === docType ? null : prev));
      }, 2200);

      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message || 'No se pudo guardar la fecha de vencimiento.');
    } finally {
      setSavingDateDoc(null);
    }
  };

  const handleUploadDoc = async (docType: CoreDocType, file: File | null) => {
    if (!file) return;
    if (file.size > 100 * 1024 * 1024) {
      setErrorMsg('El archivo excede el límite máximo permitido de 100MB.');
      return;
    }

    setUploadingDoc(docType);
    setErrorMsg('');
    try {
      const target = await ensureActiveLicense();
      if (!target) {
        throw new Error('No se pudo inicializar el registro del equipo.');
      }

      const fd = new FormData();
      fd.append('file', file);
      fd.append('id', target.id);
      fd.append('docType', docType);
      fd.append('sede', sedeLabel);
      const currentIso = dateInputs[docType];
      if (currentIso) {
        fd.append('expiryDate', isoToDisplay(currentIso));
      }

      const res = await fetch('/api/licencias/upload', {
        method: 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Error al subir el documento.');
      }

      if (data.license) {
        setLocalLicense(data.license);
      }
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al subir el documento.');
    } finally {
      setUploadingDoc(null);
    }
  };

  const handleDeleteDoc = async (docType: CoreDocType) => {
    if (!localLicense?.id) return;
    if (!confirm('¿Está seguro de eliminar este archivo?')) return;

    setDeletingDoc(docType);
    setErrorMsg('');
    try {
      const res = await fetch(
        `/api/licencias/archivo?id=${encodeURIComponent(localLicense.id)}&type=${encodeURIComponent(docType)}`,
        { method: 'DELETE' }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Error al eliminar el archivo.');
      }

      const cfg = CORE_DOC_CONFIGS.find((c) => c.key === docType);
      if (cfg) {
        setLocalLicense((prev) =>
          prev
            ? {
                ...prev,
                [cfg.nameField]: null,
                [cfg.pathField]: null,
              }
            : prev
        );
      }
      await onRefresh();
    } catch (err: any) {
      setErrorMsg(err.message || 'Error al eliminar el archivo.');
    } finally {
      setDeletingDoc(null);
    }
  };

  const loadedDocsCount = CORE_DOC_CONFIGS.filter((cfg) => Boolean(localLicense?.[cfg.nameField])).length;

  return (
    <div className="fixed inset-0 z-50 bg-[#111827]/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#182232] rounded-3xl border border-slate-700/80 shadow-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden text-slate-100 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#1F2937] to-[#263346] border-b border-[#374151] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h3 className="font-extrabold text-white text-base sm:text-lg truncate">
              Documentos — {machineName}
            </h3>
            <div className="flex flex-wrap items-center gap-2 mt-1 text-xs">
              <span className="px-2 py-0.5 rounded-md bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-bold text-[10px] uppercase">
                {sectionLabel}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-slate-800 border border-slate-700 text-slate-300 font-bold text-[10px] uppercase">
                Sede: {sedeLabel}
              </span>
              <span className="text-slate-400 text-[11px] font-medium">
                {loadedDocsCount} de 4 documentos cargados
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white transition-colors cursor-pointer shrink-0"
            title="Cerrar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {CORE_DOC_CONFIGS.map((cfg) => {
              const fileName = (localLicense?.[cfg.nameField] as string | null) || null;
              const storedExpiryIso = toIsoDate(localLicense?.[cfg.expiryField] as string | null);
              const currentExpiryIso = dateInputs[cfg.key];
              const isDateDirty = currentExpiryIso !== storedExpiryIso;
              const badge = getExpiryBadge(currentExpiryIso);

              const badgeStyle =
                badge?.variant === 'expired'
                  ? 'bg-rose-500/10 text-rose-400 border-rose-500/25'
                  : badge?.variant === 'dueSoon'
                  ? 'bg-amber-500/10 text-amber-300 border-amber-500/25'
                  : 'bg-sky-500/10 text-sky-400 border-sky-500/25';

              const isUploading = uploadingDoc === cfg.key;
              const isDeleting = deletingDoc === cfg.key;
              const isSavingDate = savingDateDoc === cfg.key;
              const isJustSaved = savedDateDoc === cfg.key;

              return (
                <div
                  key={cfg.key}
                  className="p-4 rounded-2xl bg-[#111827] border border-[#374151] hover:border-slate-600 transition-colors flex flex-col justify-between gap-3.5"
                >
                  {/* Card Header */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText className={`w-4 h-4 shrink-0 ${fileName ? 'text-cyan-400' : 'text-slate-500'}`} />
                      <h4 className="text-xs font-extrabold uppercase tracking-wider text-white truncate">
                        {cfg.label}
                      </h4>
                    </div>
                    {badge && (
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold shrink-0 ${badgeStyle}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            badge.variant === 'expired'
                              ? 'bg-rose-500'
                              : badge.variant === 'dueSoon'
                              ? 'bg-amber-400'
                              : 'bg-sky-400'
                          }`}
                        />
                        <span>{badge.label}</span>
                      </span>
                    )}
                  </div>

                  {/* File Area */}
                  <div className="space-y-2">
                    {fileName && localLicense?.id ? (
                      <div className="p-2.5 rounded-xl bg-[#1F2937] border border-slate-700/80 space-y-2">
                        <div className="text-xs font-semibold text-cyan-300 truncate" title={fileName}>
                          {fileName}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onPreview(localLicense.id, fileName, cfg.key)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/30 text-cyan-300 text-[11px] font-bold transition-colors cursor-pointer"
                          >
                            <Eye className="w-3 h-3" />
                            <span>Ver</span>
                          </button>
                          <a
                            href={`/api/licencias/archivo?id=${encodeURIComponent(localLicense.id)}&type=${encodeURIComponent(cfg.key)}`}
                            download={fileName}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold transition-colors"
                          >
                            <Download className="w-3 h-3" />
                            <span>Descargar</span>
                          </a>
                          {!isViewer && (
                            <>
                              <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-[11px] font-bold transition-colors cursor-pointer">
                                {isUploading ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : (
                                  <Upload className="w-3 h-3" />
                                )}
                                <span>{isUploading ? 'Subiendo...' : 'Reemplazar'}</span>
                                <input
                                  type="file"
                                  accept=".pdf,.jpg,.jpeg,.png,.gif,.doc,.docx,.xls,.xlsx"
                                  className="hidden"
                                  disabled={isUploading}
                                  onChange={(e) => {
                                    const f = e.target.files?.[0] || null;
                                    handleUploadDoc(cfg.key, f);
                                    e.target.value = '';
                                  }}
                                />
                              </label>
                              <button
                                type="button"
                                disabled={isDeleting}
                                onClick={() => handleDeleteDoc(cfg.key)}
                                className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-400 transition-colors cursor-pointer ml-auto disabled:opacity-50"
                                title="Eliminar archivo"
                              >
                                {isDeleting ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="w-3.5 h-3.5" />
                                )}
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-[#1F2937]/50 border border-dashed border-slate-700 flex items-center justify-between gap-2">
                        <span className="text-[11px] text-slate-400">Sin documento cargado</span>
                        {!isViewer && (
                          <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/40 text-sky-300 text-[11px] font-bold transition-colors cursor-pointer shrink-0">
                            {isUploading ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span>{isUploading ? 'Subiendo...' : 'Subir archivo'}</span>
                            <input
                              type="file"
                              accept=".pdf,.jpg,.jpeg,.png,.gif,.doc,.docx,.xls,.xlsx"
                              className="hidden"
                              disabled={isUploading}
                              onChange={(e) => {
                                const f = e.target.files?.[0] || null;
                                handleUploadDoc(cfg.key, f);
                                e.target.value = '';
                              }}
                            />
                          </label>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Editable Expiry Date */}
                  <div className="pt-2.5 border-t border-white/5 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-cyan-400" />
                        <span>Fecha de vencimiento</span>
                      </label>
                      {isJustSaved && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-400">
                          <Check className="w-3 h-3" />
                          Guardado
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="date"
                        value={currentExpiryIso}
                        disabled={isViewer || isSavingDate}
                        onChange={(e) =>
                          setDateInputs((prev) => ({
                            ...prev,
                            [cfg.key]: e.target.value,
                          }))
                        }
                        className="flex-1 bg-[#1F2937] border border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs font-semibold text-slate-200 focus:outline-none focus:border-cyan-500 disabled:opacity-60 [color-scheme:dark]"
                      />

                      {!isViewer && currentExpiryIso && (
                        <button
                          type="button"
                          disabled={isSavingDate}
                          onClick={() => handleSaveExpiry(cfg.key, '')}
                          className="p-1.5 rounded-xl bg-slate-800 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-500/30 text-slate-400 hover:text-rose-300 transition-colors cursor-pointer disabled:opacity-50"
                          title="Quitar fecha de vencimiento"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}

                      {!isViewer && (
                        <button
                          type="button"
                          disabled={isSavingDate || !isDateDirty}
                          onClick={() => handleSaveExpiry(cfg.key)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all cursor-pointer disabled:cursor-not-allowed ${
                            isDateDirty
                              ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white shadow-sm shadow-emerald-600/20'
                              : 'bg-slate-800/60 border-slate-700/60 text-slate-500'
                          }`}
                          title="Guardar fecha de vencimiento"
                        >
                          {isSavingDate ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Save className="w-3.5 h-3.5" />
                          )}
                          <span>Guardar</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-[#374151] bg-[#141d2b] flex items-center justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-bold transition-colors cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};
