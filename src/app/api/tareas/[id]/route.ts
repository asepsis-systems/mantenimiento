import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { addFrequency, getPeruTodayStr } from '@/lib/date-utils';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const tarea = await db.tarea.findUnique({
      where: { id }
    });
    if (!tarea) {
      return NextResponse.json({ success: false, error: 'Tarea no encontrada.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, tarea });
  } catch (error: any) {
    console.error('Error fetching task:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const body = await request.json();
    const { 
      responsable, 
      descripcion, 
      estado, 
      itemNumber, 
      fecha, 
      equipo, 
      sede, 
      falla, 
      tipo, 
      repuestos, 
      cantidad,
      frecuenciaMeses,
      esRecurrente,
      fechaUltimaEjecucion,
      proximaEjecucion,
      tareaPadreId,
      fechaCulminado,
      certificadoNombre,
      certificadoPath,
      horaInicio,
      frecuenciaHrs,
      proximoMantenimientoHrs,
      sparePartId,
      cantidadUsada,
      unidadMedida
    } = body;

    // Check if task exists
    const existing = await db.tarea.findUnique({
      where: { id }
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Tarea no encontrada.' }, { status: 404 });
    }

    const updateData: any = {};
    if (responsable !== undefined) {
      if (!responsable.trim()) {
        return NextResponse.json({ success: false, error: 'El responsable no puede estar vacío.' }, { status: 400 });
      }
      updateData.responsable = responsable.trim();

      // Guardar automáticamente el responsable en la tabla de Responsables si no existe
      const cleanResponsable = responsable.trim();
      try {
        const existingResp = await db.responsable.findFirst({
          where: { nombre: cleanResponsable }
        });
        if (!existingResp) {
          await db.responsable.create({
            data: { nombre: cleanResponsable }
          });
        }
      } catch (dbErr) {
        console.error('Error saving automatic responsible:', dbErr);
      }
    }

    if (descripcion !== undefined) {
      if (!descripcion.trim()) {
        return NextResponse.json({ success: false, error: 'La descripción no puede estar vacía.' }, { status: 400 });
      }
      updateData.descripcion = descripcion.trim();
    }

    // Resolviendo la fecha final de la tarea (fecha de registro)
    let finalFecha = existing.fecha;
    if (fecha !== undefined) {
      finalFecha = fecha === '' ? getPeruTodayStr() : fecha;
      updateData.fecha = finalFecha;
      
      // Si la fecha cambió y NO se está especificando manualmente un nuevo itemNumber,
      // recalculamos el correlativo del mes para la nueva fecha de forma automática.
      if (fecha !== existing.fecha && itemNumber === undefined) {
        const actualFecha = finalFecha || getPeruTodayStr();
        const yearMonthStr = actualFecha.substring(0, 7);
        const maxItem = await db.tarea.findFirst({
          where: { fecha: { startsWith: yearMonthStr } },
          orderBy: { itemNumber: 'desc' },
          select: { itemNumber: true }
        });
        updateData.itemNumber = (maxItem?.itemNumber || 0) + 1;
      }
    }

    // Resolviendo los nuevos valores
    let finalFechaCulminado = fechaCulminado !== undefined ? (fechaCulminado === '' ? null : fechaCulminado) : existing.fechaCulminado;
    const finalCertificadoNombre = certificadoNombre !== undefined ? (certificadoNombre === '' ? null : certificadoNombre) : existing.certificadoNombre;
    const finalCertificadoPath = certificadoPath !== undefined ? (certificadoPath === '' ? null : certificadoPath) : existing.certificadoPath;

    if (certificadoNombre !== undefined) updateData.certificadoNombre = finalCertificadoNombre;
    if (certificadoPath !== undefined) updateData.certificadoPath = finalCertificadoPath;

    // Lógica de transición de estado automática:
    // Si no se envió estado explícito y tiene fecha de culminado + certificado, pasa automáticamente a CULMINADO.
    // Si se envió un estado explícito (ej. PENDIENTE o EN_PROCESO), se respeta ese estado.
    let targetEstado = estado !== undefined 
      ? (estado === 'HECHO' || estado === 'CULMINADO' ? 'CULMINADO' : estado)
      : existing.estado;

    if (estado === undefined && finalFechaCulminado && finalCertificadoPath) {
      targetEstado = 'CULMINADO';
    } else if (estado === undefined && existing.estado === 'CULMINADO' && (!finalFechaCulminado || !finalCertificadoPath)) {
      targetEstado = 'PENDIENTE';
    }

    // Si el estado final es CULMINADO, autocompletar la fecha de culminación si no está especificada
    if (targetEstado === 'CULMINADO') {
      if (!finalFechaCulminado) {
        finalFechaCulminado = finalFecha;
      }
    } else {
      // Si el nuevo estado no es CULMINADO, vaciar la fecha de culminación
      finalFechaCulminado = null;
    }

    updateData.fechaCulminado = finalFechaCulminado;
    updateData.estado = targetEstado;

    if (itemNumber !== undefined) {
      updateData.itemNumber = itemNumber === '' ? null : Number(itemNumber);
    }
    
    if (equipo !== undefined) updateData.equipo = equipo === '' ? null : equipo;
    if (sede !== undefined) updateData.sede = sede === '' ? null : sede;
    if (falla !== undefined) updateData.falla = falla === '' ? null : falla;
    if (tipo !== undefined) updateData.tipo = tipo === '' ? null : tipo;
    if (repuestos !== undefined) updateData.repuestos = repuestos === '' ? null : repuestos;
    if (cantidad !== undefined) updateData.cantidad = cantidad === '' ? null : cantidad;

    if (frecuenciaMeses !== undefined) {
      updateData.frecuenciaMeses = frecuenciaMeses === '' ? null : frecuenciaMeses === null ? null : Number(frecuenciaMeses);
    }
    if (esRecurrente !== undefined) {
      updateData.esRecurrente = Boolean(esRecurrente);
    }
    if (fechaUltimaEjecucion !== undefined) {
      updateData.fechaUltimaEjecucion = fechaUltimaEjecucion === '' ? null : fechaUltimaEjecucion;
    }
    if (proximaEjecucion !== undefined) {
      updateData.proximaEjecucion = proximaEjecucion === '' ? null : proximaEjecucion;
    }
    if (tareaPadreId !== undefined) {
      updateData.tareaPadreId = tareaPadreId === '' ? null : tareaPadreId;
    }

    if (horaInicio !== undefined) {
      updateData.horaInicio = horaInicio === '' || horaInicio === null ? null : Number(horaInicio);
    }
    if (frecuenciaHrs !== undefined) {
      updateData.frecuenciaHrs = frecuenciaHrs === '' || frecuenciaHrs === null ? null : Number(frecuenciaHrs);
    }
    if (proximoMantenimientoHrs !== undefined) {
      updateData.proximoMantenimientoHrs = proximoMantenimientoHrs === '' || proximoMantenimientoHrs === null ? null : Number(proximoMantenimientoHrs);
    }

    // Lógica CMMS en base a fecha de culminado y frecuencia, independiente del estado (PENDIENTE o CULMINADO)
    const calcFechaCulminado = finalFechaCulminado;
    const calcFrecuencia = frecuenciaMeses !== undefined 
      ? (frecuenciaMeses === '' ? null : frecuenciaMeses === null ? null : Number(frecuenciaMeses))
      : existing.frecuenciaMeses;
    const calcEsRecurrente = esRecurrente !== undefined 
      ? Boolean(esRecurrente) 
      : existing.esRecurrente;

    if (calcFechaCulminado) {
      updateData.fechaUltimaEjecucion = calcFechaCulminado;
      if (calcFrecuencia !== null && calcFrecuencia !== undefined && calcEsRecurrente !== false) {
        if (proximaEjecucion === undefined) {
          updateData.proximaEjecucion = addFrequency(calcFechaCulminado, Number(calcFrecuencia));
        }
      } else {
        if (proximaEjecucion === undefined) {
          updateData.proximaEjecucion = null;
        }
      }
    } else {
      // Si no hay fecha de culminación, la última ejecución y próxima ejecución se limpian
      if (fechaUltimaEjecucion === undefined) {
        updateData.fechaUltimaEjecucion = null;
      }
      if (proximaEjecucion === undefined) {
        updateData.proximaEjecucion = null;
      }
    }

    let finalRepuestos = repuestos;
    let finalCantidad = cantidad;

    if (sparePartId) {
      const part = await db.sparePart.findUnique({
        where: { id: sparePartId }
      });
      if (!part) {
        return NextResponse.json({ success: false, error: 'El repuesto seleccionado no existe en el inventario.' }, { status: 404 });
      }

      const qtyToUse = Number(cantidadUsada);
      if (isNaN(qtyToUse) || qtyToUse <= 0) {
        return NextResponse.json({ success: false, error: 'La cantidad utilizada debe ser un número mayor a cero.' }, { status: 400 });
      }

      if (part.stock < qtyToUse) {
        return NextResponse.json({ 
          success: false, 
          error: `Stock insuficiente en inventario para "${part.name}". Solicitado: ${qtyToUse}, Disponible: ${part.stock}` 
        }, { status: 400 });
      }

      const locText = [part.almacenado, part.seccion].filter(Boolean).join(' / ');
      const locSuffix = locText ? ` [Ubicación: ${locText}]` : '';
      const brandSuffix = part.marca1 ? ` - Marca: ${part.marca1}` : '';
      const methodSuffix = part.metodo ? ` [Método: ${part.metodo}]` : '';
      
      finalRepuestos = `${part.name} (Cód: ${part.code}${brandSuffix}${methodSuffix}${locSuffix})`;
      finalCantidad = `${qtyToUse} ${unidadMedida || 'unidades'}`;
    }

    if (finalRepuestos !== undefined) updateData.repuestos = finalRepuestos === '' ? null : finalRepuestos;
    if (finalCantidad !== undefined) updateData.cantidad = finalCantidad === '' ? null : finalCantidad;

    const TareaResult = await db.$transaction(async (tx) => {
      if (sparePartId) {
        const qtyToUse = Number(cantidadUsada);
        const part = await tx.sparePart.findUnique({
          where: { id: sparePartId }
        });
        if (!part || part.stock < qtyToUse) {
          throw new Error(`Stock insuficiente para el repuesto "${part?.name || 'Desconocido'}"`);
        }

        await tx.sparePart.update({
          where: { id: sparePartId },
          data: {
            stock: {
              decrement: qtyToUse
            },
            usados: {
              increment: qtyToUse
            }
          }
        });
      }

      const updated = await tx.tarea.update({
        where: { id },
        data: updateData
      });
      return updated;
    });

    // AUTO-GENERACIÓN Y GUARDADO AUTOMÁTICO EN REGISTROS GENERALES SI ESTÁ CULMINADO
    if (
      (TareaResult.estado === 'CULMINADO' || TareaResult.estado === 'HECHO') &&
      (TareaResult.tipo || '').toUpperCase() === 'PREVENTIVO' &&
      Number(TareaResult.frecuenciaMeses) === 12
    ) {
      try {
        const { generateAndSaveExcelConformidad } = await import('../export/excel/route');
        await generateAndSaveExcelConformidad(TareaResult.id);
      } catch (autoErr) {
        console.error('[AUTO-SAVE] Error al generar automáticamente el Excel de conformidad tras actualizar tarea:', autoErr);
      }
    }

    return NextResponse.json({ success: true, tarea: TareaResult });
  } catch (error: any) {
    console.error(`Error updating tarea ${id}:`, error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const existing = await db.tarea.findUnique({
      where: { id }
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Tarea no encontrada.' }, { status: 404 });
    }

    await db.tarea.delete({
      where: { id }
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error(`Error deleting tarea ${id}:`, error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
