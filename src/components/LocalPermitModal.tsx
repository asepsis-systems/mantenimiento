'use client';

import React, { useEffect, useState } from 'react';
import { X, Upload, Building2, Calendar, FileText, AlertCircle, Loader2 } from 'lucide-react';
import { SEDE_OPTIONS, normalizeSede } from '@/config/sedes';

export interface LocalPermitLicense {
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
  archivoNombreFactura: string | null;
  archivoPathFactura: string | null;
}

interface LocalPermitModalProps {
  isOpen: boolean;
  editingLicense: LocalPermitLicense | null;
  defaultSede: string;
  ensureSectionFolderId: () => Promise<string>;
  onClose: () => void;
  onSaved: (folderId?: string) => Promise<void>;
}

const PERMIT_PRESETS = [
  'Certificado ITSE',
  'Licencia de Funcionamiento',
  'Certificado de Fumigación',
  'Certificado de Extintores',
  'Pozo a Tierra',
  'Contrato de Alquiler',
];

function displayToIsoDate(val?: string | null): string {
  if (!val) return '';
  const trimmed = val.trim();
  if (!trimmed || trimmed.toUpperCase() === 'INDETERMINADA') return '';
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

function isoToDisplayDate(val: string): string {
  if (!val) return '';
  const parts = val.split('-');
  if (parts.length === 3) {
    return `${parts[2]}/${parts[1]}/${parts[0]}`;
  }
  return val;
}

export const LocalPermitModal: React.FC<LocalPermitModalProps> = ({
  isOpen,
  editingLicense,
  defaultSede,
  ensureSectionFolderId,
  onClose,
  onSaved,
}) => {
  const [name, setName] = useState('');
  const [entity, setEntity] = useState('');
  const [code, setCode] = useState('');
  const [sede, setSede] = useState('COCHERA');
  const [direccion, setDireccion] = useState('');
  const [titular, setTitular] = useState('');
  const [notas, setNotas] = useState('');
  const [issueDateIso, setIssueDateIso] = useState('');
  const [expiryDateIso, setExpiryDateIso] = useState('');
  const [isIndeterminada, setIsIndeterminada] = useState(false);

  const [docFile, setDocFile] = useState<File | null>(null);
  const [facturaFile, setFacturaFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setError('');
    setDocFile(null);
    setFacturaFile(null);

    if (editingLicense) {
      let parsed: Record<string, string> = {};
      if (editingLicense.details) {
        try {
          parsed = JSON.parse(editingLicense.details);
        } catch {}
      }

      setName(editingLicense.name || '');
      setEntity(editingLicense.entity === 'POR ESPECIFICAR' ? '' : editingLicense.entity || '');
      setCode(editingLicense.code === 'S/N' ? '' : editingLicense.code || '');
      setSede(normalizeSede(parsed.sede) || 'COCHERA');
      setDireccion(parsed.direccion || '');
      setTitular(parsed.titular || '');
      setNotas(parsed.notas || '');
      setIssueDateIso(displayToIsoDate(editingLicense.issueDate));

      const rawExp = editingLicense.expiryDate || editingLicense.vencimientoCertificado || '';
      if (rawExp.trim().toUpperCase() === 'INDETERMINADA') {
        setIsIndeterminada(true);
        setExpiryDateIso('');
      } else {
        setIsIndeterminada(false);
        setExpiryDateIso(displayToIsoDate(rawExp));
      }
    } else {
      const initSede = defaultSede && defaultSede !== 'TODAS' ? normalizeSede(defaultSede) || 'COCHERA' : 'COCHERA';
      setName('');
      setEntity('');
      setCode('');
      setSede(initSede);
      setDireccion('');
      setTitular('');
      setNotas('');
      setIssueDateIso('');
      setExpiryDateIso('');
      setIsIndeterminada(false);
    }
  }, [isOpen, editingLicense, defaultSede]);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('El nombre del documento o permiso es obligatorio.');
      return;
    }

    setSaving(true);
    setError('');

    try {
      const carpetaId = await ensureSectionFolderId();
      const formattedIssue = issueDateIso ? isoToDisplayDate(issueDateIso) : '';
      const formattedExpiry = isIndeterminada
        ? 'Indeterminada'
        : expiryDateIso
        ? isoToDisplayDate(expiryDateIso)
        : '';

      const detailsObj = {
        tipoRegistro: 'PERMISO_LOCAL',
        sede: normalizeSede(sede) || 'COCHERA',
        direccion: direccion.trim(),
        titular: titular.trim(),
        notas: notas.trim(),
      };

      const payload = {
        name: name.trim(),
        entity: entity.trim() || 'POR ESPECIFICAR',
        code: code.trim(),
        issueDate: formattedIssue,
        expiryDate: formattedExpiry,
        vencimientoCertificado: isIndeterminada ? null : formattedExpiry || null,
        status: 'VIGENTE',
        details: JSON.stringify(detailsObj),
        carpetaId,
      };

      const url = editingLicense ? `/api/licencias/${editingLicense.id}` : '/api/licencias';
      const method = editingLicense ? 'PUT' : 'POST';

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.error || 'No se pudo guardar el documento.');
      }

      const savedLicenseId: string | undefined = data.license?.id || editingLicense?.id;

      // Upload attached main PDF / image if selected
      if (savedLicenseId && docFile) {
        const fd = new FormData();
        fd.append('file', docFile);
        fd.append('id', savedLicenseId);
        fd.append('docType', 'certificado');
        fd.append('sede', detailsObj.sede);
        if (formattedExpiry && !isIndeterminada) {
          fd.append('expiryDate', formattedExpiry);
        }
        const upRes = await fetch('/api/licencias/upload', { method: 'POST', body: fd });
        const upData = await upRes.json();
        if (!upRes.ok || !upData.success) {
          throw new Error(upData.error || 'Se guardó el registro, pero falló la subida del documento.');
        }
      }

      // Upload attached invoice / receipt if selected
      if (savedLicenseId && facturaFile) {
        const fd = new FormData();
        fd.append('file', facturaFile);
        fd.append('id', savedLicenseId);
        fd.append('docType', 'factura');
        fd.append('sede', detailsObj.sede);
        const upRes = await fetch('/api/licencias/upload', { method: 'POST', body: fd });
        const upData = await upRes.json();
        if (!upRes.ok || !upData.success) {
          throw new Error(upData.error || 'Se guardó el registro, pero falló la subida de la factura.');
        }
      }

      await onSaved(carpetaId);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al guardar el permiso.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#111827]/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#182232] rounded-3xl border border-slate-700/80 shadow-2xl p-6 w-full max-w-2xl max-h-[92vh] overflow-y-auto text-slate-100 animate-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-[#374151] mb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-white text-base">
                {editingLicense ? 'Editar Permiso / Documento de Local' : 'Nuevo Permiso / Documento de Local'}
              </h3>
              <p className="text-[11px] text-slate-400">
                Licencias municipales, ITSE, cochera, fumigación y autorizaciones legales.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !saving && onClose()}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Quick Presets */}
          {!editingLicense && (
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1.5">
                Sugerencias rápidas
              </span>
              <div className="flex flex-wrap gap-1.5">
                {PERMIT_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setName(preset);
                      if (preset === 'Licencia de Funcionamiento') {
                        setIsIndeterminada(true);
                        setExpiryDateIso('');
                      }
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-all cursor-pointer ${
                      name === preset
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                        : 'bg-[#1F2937] border-slate-700/80 text-slate-300 hover:border-emerald-500/40 hover:text-white'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Row 1: Documento + Sede */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="sm:col-span-2 space-y-1">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Documento / Permiso *
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Certificado ITSE"
                required
                className="w-full bg-[#1F2937] border border-slate-700/80 rounded-xl py-2.5 px-3 text-slate-100 text-xs font-semibold focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Sede</label>
              <select
                value={sede}
                onChange={(e) => setSede(e.target.value)}
                className="w-full bg-[#1F2937] border border-slate-700/80 rounded-xl py-2.5 px-3 text-slate-100 text-xs font-semibold focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                {SEDE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Entidad + N° Código */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Entidad Emisora
              </label>
              <input
                type="text"
                value={entity}
                onChange={(e) => setEntity(e.target.value)}
                placeholder="Ej. Municipalidad de Jesús María"
                className="w-full bg-[#1F2937] border border-slate-700/80 rounded-xl py-2.5 px-3 text-slate-100 text-xs font-medium focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                N° Certificado / Código
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Ej. 1553-2026"
                className="w-full bg-[#1F2937] border border-slate-700/80 rounded-xl py-2.5 px-3 text-slate-100 text-xs font-medium focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Row 3: Dirección + Titular */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Dirección / Ubicación
              </label>
              <input
                type="text"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
                placeholder="Ej. Jr. Huamachuco N° 1752 - Jesús María"
                className="w-full bg-[#1F2937] border border-slate-700/80 rounded-xl py-2.5 px-3 text-slate-100 text-xs font-medium focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                Titular / Solicitante (Opcional)
              </label>
              <input
                type="text"
                value={titular}
                onChange={(e) => setTitular(e.target.value)}
                placeholder="Ej. INVSER A&L S.A.C."
                className="w-full bg-[#1F2937] border border-slate-700/80 rounded-xl py-2.5 px-3 text-slate-100 text-xs font-medium focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {/* Row 4: Fechas Emisión y Vencimiento */}
          <div className="p-3.5 rounded-2xl bg-[#111827]/70 border border-[#374151] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-emerald-400" />
                  <span>Fecha de Emisión</span>
                </label>
                <input
                  type="date"
                  value={issueDateIso}
                  onChange={(e) => setIssueDateIso(e.target.value)}
                  className="w-full bg-[#1F2937] border border-slate-700/80 rounded-xl py-2 px-3 text-slate-100 text-xs font-medium focus:outline-none focus:border-emerald-500 [color-scheme:dark]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1">
                  <Calendar className="w-3 h-3 text-amber-400" />
                  <span>Fecha de Vencimiento</span>
                </label>
                <input
                  type="date"
                  value={expiryDateIso}
                  disabled={isIndeterminada}
                  onChange={(e) => setExpiryDateIso(e.target.value)}
                  className="w-full bg-[#1F2937] border border-slate-700/80 rounded-xl py-2 px-3 text-slate-100 text-xs font-medium focus:outline-none focus:border-emerald-500 disabled:opacity-40 [color-scheme:dark]"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-300 font-medium cursor-pointer select-none">
              <input
                type="checkbox"
                checked={isIndeterminada}
                onChange={(e) => {
                  setIsIndeterminada(e.target.checked);
                  if (e.target.checked) setExpiryDateIso('');
                }}
                className="rounded border-slate-600 bg-[#1F2937] text-emerald-500 focus:ring-emerald-500/30"
              />
              <span>Vigencia indeterminada (sin fecha de vencimiento)</span>
            </label>
          </div>

          {/* Row 5: Archivos opcionales */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-3 rounded-2xl bg-[#111827]/70 border border-[#374151] space-y-2">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-cyan-400" />
                <span>Documento PDF / Imagen</span>
              </label>
              <input
                type="file"
                id="local-permit-doc-file"
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  if (f && f.size > 100 * 1024 * 1024) {
                    setError('El archivo excede el límite máximo de 100MB.');
                    return;
                  }
                  setDocFile(f);
                  e.target.value = '';
                }}
              />
              <label
                htmlFor="local-permit-doc-file"
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed text-xs font-bold cursor-pointer transition-all ${
                  docFile
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                    : 'bg-[#1F2937] border-slate-600 text-slate-300 hover:border-cyan-400 hover:text-white'
                }`}
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {docFile
                    ? docFile.name
                    : editingLicense?.archivoNombreCertificado
                    ? `Reemplazar (${editingLicense.archivoNombreCertificado})`
                    : 'Adjuntar Documento'}
                </span>
              </label>
            </div>

            <div className="p-3 rounded-2xl bg-[#111827]/70 border border-[#374151] space-y-2">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-amber-400" />
                <span>Factura / Recibo (Opcional)</span>
              </label>
              <input
                type="file"
                id="local-permit-factura-file"
                accept=".pdf,.jpg,.jpeg,.png,.doc,.docx"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  if (f && f.size > 100 * 1024 * 1024) {
                    setError('El archivo excede el límite máximo de 100MB.');
                    return;
                  }
                  setFacturaFile(f);
                  e.target.value = '';
                }}
              />
              <label
                htmlFor="local-permit-factura-file"
                className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border border-dashed text-xs font-bold cursor-pointer transition-all ${
                  facturaFile
                    ? 'bg-emerald-500/15 border-emerald-500/50 text-emerald-300'
                    : 'bg-[#1F2937] border-slate-600 text-slate-300 hover:border-amber-400 hover:text-white'
                }`}
              >
                <Upload className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">
                  {facturaFile
                    ? facturaFile.name
                    : editingLicense?.archivoNombreFactura
                    ? `Reemplazar (${editingLicense.archivoNombreFactura})`
                    : 'Adjuntar Comprobante'}
                </span>
              </label>
            </div>
          </div>

          {/* Notas */}
          <div className="space-y-1">
            <label className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Observaciones (Opcional)
            </label>
            <textarea
              rows={2}
              value={notas}
              onChange={(e) => setNotas(e.target.value)}
              placeholder="Ej. Nivel de riesgo medio, renovación cada 2 años..."
              className="w-full bg-[#1F2937] border border-slate-700/80 rounded-xl py-2 px-3 text-slate-100 text-xs focus:outline-none focus:border-emerald-500 resize-none"
            />
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-2.5 pt-3 border-t border-[#374151]">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl border border-white/10 text-slate-400 hover:text-white hover:bg-white/5 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-xs font-extrabold shadow-lg shadow-emerald-600/20 transition-all cursor-pointer disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              <span>{saving ? 'Guardando...' : editingLicense ? 'Guardar Cambios' : 'Guardar Permiso'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
