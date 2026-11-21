import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import { ensureIncidenciasTable } from '../route';

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureIncidenciasTable();
    const { id } = await context.params;
    const body = await request.json();

    const existingRows = await db.$queryRawUnsafe<any[]>(
      `SELECT * FROM MtoIncidencia WHERE id = ?`,
      id
    );
    if (!existingRows.length) {
      return NextResponse.json(
        { success: false, error: 'Incidencia no encontrada.' },
        { status: 404 }
      );
    }
    const prev = existingRows[0];

    const todayStr = new Date().toISOString().split('T')[0];
    const fecha = body.fecha ?? prev.fecha;
    const turno = body.turno !== undefined ? body.turno : prev.turno;
    const horaSuceso =
      body.horaSuceso !== undefined ? (body.horaSuceso ? String(body.horaSuceso).trim().slice(0, 10) : null) : prev.horaSuceso;
    const sede = body.sede ?? prev.sede;
    const equipo = body.equipo ?? prev.equipo;
    const prioridad = body.prioridad ?? prev.prioridad;
    const etapa = body.etapa ?? prev.etapa;
    const ocurrencia = body.ocurrencia ?? prev.ocurrencia;
    const causa = body.causa !== undefined ? body.causa : prev.causa;
    const accionesInmediatas =
      body.accionesInmediatas !== undefined ? body.accionesInmediatas : prev.accionesInmediatas;
    const accionesCorrectivas =
      body.accionesCorrectivas !== undefined ? body.accionesCorrectivas : prev.accionesCorrectivas;
    const reportadoPor =
      body.reportadoPor !== undefined ? body.reportadoPor : prev.reportadoPor;
    const responsable =
      body.responsable !== undefined ? body.responsable : prev.responsable;

    let estado = prev.estado;
    if (body.estado) {
      estado = body.estado;
    } else if (typeof body.cerrada === 'boolean') {
      estado = body.cerrada ? 'CERRADA' : 'ABIERTA';
    }

    const fechaCierre =
      estado === 'CERRADA'
        ? body.fechaCierre || prev.fechaCierre || todayStr
        : body.fechaCierre !== undefined
        ? body.fechaCierre
        : null;

    const evidenciasJson =
      body.evidencias !== undefined
        ? Array.isArray(body.evidencias)
          ? JSON.stringify(body.evidencias)
          : null
        : prev.evidenciasJson;

    const tareaDerivadaId =
      body.tareaDerivadaId !== undefined ? body.tareaDerivadaId : prev.tareaDerivadaId;

    await db.$executeRawUnsafe(
      `UPDATE MtoIncidencia
       SET fecha = ?, turno = ?, horaSuceso = ?, sede = ?, equipo = ?, prioridad = ?, etapa = ?,
           ocurrencia = ?, causa = ?, accionesInmediatas = ?, accionesCorrectivas = ?,
           reportadoPor = ?, responsable = ?, estado = ?, fechaCierre = ?,
           evidenciasJson = ?, tareaDerivadaId = ?
       WHERE id = ?`,
      fecha,
      turno || null,
      horaSuceso,
      sede,
      equipo,
      prioridad,
      etapa,
      ocurrencia,
      causa || null,
      accionesInmediatas || null,
      accionesCorrectivas || null,
      reportadoPor || null,
      responsable || null,
      estado,
      fechaCierre || null,
      evidenciasJson,
      tareaDerivadaId || null,
      id
    );

    const updatedRows = await db.$queryRawUnsafe<any[]>(
      `SELECT * FROM MtoIncidencia WHERE id = ?`,
      id
    );

    return NextResponse.json({
      success: true,
      incidencia: updatedRows[0]
    });
  } catch (error: any) {
    console.error('Error updating MtoIncidencia:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await ensureIncidenciasTable();
    const { id } = await context.params;
    await db.$executeRawUnsafe(`DELETE FROM MtoIncidencia WHERE id = ?`, id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Error deleting MtoIncidencia:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
