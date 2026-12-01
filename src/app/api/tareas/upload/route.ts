import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { saveStorageFile } from '@/lib/storage';
import { addFrequency, getPeruTodayStr } from '@/lib/date-utils';
import {
  LICENSE_DOC_FIELD_MAP,
  LICENSE_SECTIONS,
  normalizeFolderKey,
  normalizeTextKey,
  isoToDisplayDate,
} from '@/lib/licencias-sync';
import { normalizeSede } from '@/config/sedes';
import path from 'path';

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const id = formData.get('id') as string | null;

    if (!file) {
      return NextResponse.json({ success: false, error: 'No se ha proporcionado ningún archivo.' }, { status: 400 });
    }

    // Validar límite máximo de 100MB (100 * 1024 * 1024 bytes)
    if (file.size > 100 * 1024 * 1024) {
      return NextResponse.json({ success: false, error: 'El archivo excede el límite máximo permitido de 100MB.' }, { status: 400 });
    }

    if (!id) {
      return NextResponse.json({ success: false, error: 'Falta especificar el ID de la tarea.' }, { status: 400 });
    }

    // Verificar existencia de la tarea
    const existing = await db.tarea.findUnique({
      where: { id }
    });

    if (!existing) {
      return NextResponse.json({ success: false, error: 'Tarea no encontrada.' }, { status: 404 });
    }

    // Validar límite máximo de 10 archivos en el historial de la tarea
    const existingCount = await db.tareaArchivo.count({
      where: { tareaId: id }
    });
    if (existingCount >= 10) {
      return NextResponse.json(
        { success: false, error: 'Esta tarea ya cuenta con el límite máximo de 10 archivos en su historial. Elimina algunos para continuar.' },
        { status: 400 }
      );
    }

    const customName = (formData.get('customName') as string | null)?.trim() || '';
    const syncSectionRaw = (formData.get('syncSection') as string | null)?.trim() || '';
    const docTypeRaw = (formData.get('docType') as string | null)?.trim() || '';
    const licenseIdParam = (formData.get('licenseId') as string | null)?.trim() || '';
    const licenseNameParam = (formData.get('licenseName') as string | null)?.trim() || '';
    const expiryDateParam = (formData.get('expiryDate') as string | null)?.trim() || '';

    // Validar tipo de documento si se envía para sincronización
    const docMeta = docTypeRaw ? LICENSE_DOC_FIELD_MAP[docTypeRaw] : null;
    if (docTypeRaw && !docMeta) {
      return NextResponse.json({ success: false, error: 'Tipo de documento no válido.' }, { status: 400 });
    }

    const originalName = file.name;
    const origExt = path.extname(originalName);
    let displayName = customName || (docMeta ? `${docMeta.label} - ${originalName}` : originalName);
    if (origExt && !displayName.toLowerCase().endsWith(origExt.toLowerCase())) {
      displayName = `${displayName}${origExt}`;
    }

    // 1. Almacenamiento para la tarea (organizado por sede y módulo)
    const { relativePath: certificateRelativePath } = await saveStorageFile({
      file,
      module: 'certificados',
      sede: existing.sede,
      entityId: id,
      subType: docTypeRaw || 'certificado'
    });

    // Transición automática de estado si la tarea ya tiene fecha de culminación
    let targetEstado = existing.estado;
    let fechaUltimaEjecucion = existing.fechaUltimaEjecucion;
    let proximaEjecucion = existing.proximaEjecucion;

    const hasFechaCulminado = !!existing.fechaCulminado;
    if (hasFechaCulminado) {
      targetEstado = 'CULMINADO';
      fechaUltimaEjecucion = existing.fechaCulminado;
      if (existing.frecuenciaMeses !== null && existing.esRecurrente) {
        proximaEjecucion = addFrequency(existing.fechaCulminado!, existing.frecuenciaMeses);
      }
    }

    const updatedTarea = await db.tarea.update({
      where: { id },
      data: {
        certificadoNombre: displayName,
        certificadoPath: certificateRelativePath,
        estado: targetEstado,
        fechaUltimaEjecucion,
        proximaEjecucion
      }
    });

    try {
      await db.tareaArchivo.create({
        data: {
          tareaId: id,
          originalName: displayName,
          path: certificateRelativePath
        }
      });
    } catch (err) {
      console.error('No se pudo crear el registro de archivo en la BD:', err);
    }

    // 2. Sincronización automática con Licencias y Permisos
    let syncedLicense: { id: string; name: string; section: string; docType: string; docLabel: string } | null = null;

    if (syncSectionRaw && docMeta) {
      try {
        const matchedSection =
          LICENSE_SECTIONS.find((s) => normalizeFolderKey(s) === normalizeFolderKey(syncSectionRaw)) || 'EQUIPOS';

        // Buscar o crear la carpeta de sección (EQUIPOS / ELÉCTRICO / PLANTA)
        const allCarpetas = await db.licenciaCarpeta.findMany();
        let sectionFolder = allCarpetas.find(
          (c) => normalizeFolderKey(c.nombre) === normalizeFolderKey(matchedSection)
        );
        if (!sectionFolder) {
          sectionFolder = await db.licenciaCarpeta.create({
            data: { nombre: matchedSection }
          });
        }

        // Determinar el registro de Licencia destino
        let targetLicense = licenseIdParam
          ? await db.license.findUnique({ where: { id: licenseIdParam } })
          : null;

        const fallbackName = (licenseNameParam || existing.equipo || matchedSection).trim();

        if (!targetLicense) {
          const sectionLicenses = await db.license.findMany({
            where: { carpetaId: sectionFolder.id }
          });
          const targetKey = normalizeTextKey(fallbackName);
          targetLicense =
            sectionLicenses.find((l) => normalizeTextKey(l.name) === targetKey) || null;
        }

        const todayPeruDisplay = isoToDisplayDate(getPeruTodayStr());
        const formattedExpiry = expiryDateParam
          ? isoToDisplayDate(expiryDateParam)
          : proximaEjecucion
          ? isoToDisplayDate(proximaEjecucion)
          : '';
        const normalizedSede = normalizeSede(existing.sede) || 'LIMA';

        if (!targetLicense) {
          targetLicense = await db.license.create({
            data: {
              name: fallbackName.toUpperCase(),
              entity: existing.responsable || 'POR ESPECIFICAR',
              code: 'S/N',
              issueDate: todayPeruDisplay,
              expiryDate: formattedExpiry || todayPeruDisplay,
              status: 'VIGENTE',
              details: JSON.stringify({
                equipo: fallbackName.toUpperCase(),
                marca: '',
                modelo: '',
                serie: '',
                capacidad: '',
                estado: 'OPERATIVO',
                sede: normalizedSede,
                procesos: '',
                garantia: ''
              }),
              carpetaId: sectionFolder.id
            }
          });
        }

        // Guardar copia dedicada en el módulo de licencias (independiente de la tarea)
        const licSaved = await saveStorageFile({
          file,
          module: 'licencias',
          sede: normalizedSede,
          entityId: targetLicense.id,
          subType: docTypeRaw
        });

        const licenseUpdateData: Record<string, any> = {
          [docMeta.nameField]: displayName,
          [docMeta.pathField]: licSaved.relativePath,
        };
        if (formattedExpiry) {
          licenseUpdateData[docMeta.expiryField] = formattedExpiry;
        }
        if (!targetLicense.carpetaId) {
          licenseUpdateData.carpetaId = sectionFolder.id;
        }

        const updatedLic = await db.license.update({
          where: { id: targetLicense.id },
          data: licenseUpdateData
        });

        syncedLicense = {
          id: updatedLic.id,
          name: updatedLic.name,
          section: matchedSection,
          docType: docTypeRaw,
          docLabel: docMeta.label,
        };
      } catch (syncErr) {
        console.error('[SYNC-LICENCIAS] Error al sincronizar documento con Licencias y Permisos:', syncErr);
      }
    }

    return NextResponse.json({ success: true, tarea: updatedTarea, syncedLicense });
  } catch (error: any) {
    console.error('Error in task certificate upload API:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
