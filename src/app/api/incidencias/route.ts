import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import crypto from 'crypto';

let tableInitialized = false;

export async function ensureIncidenciasTable() {
  if (tableInitialized) return;
  await db.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS MtoIncidencia (
      id VARCHAR(64) NOT NULL PRIMARY KEY,
      codigo VARCHAR(32) NOT NULL,
      fecha VARCHAR(20) NOT NULL,
      sede VARCHAR(50) NOT NULL DEFAULT 'Lima',
      equipo VARCHAR(255) NOT NULL,
      prioridad VARCHAR(30) NOT NULL DEFAULT 'Media',
      etapa VARCHAR(80) NOT NULL,
      ocurrencia TEXT NOT NULL,
      causa TEXT NULL,
      accionesInmediatas TEXT NULL,
      accionesCorrectivas TEXT NULL,
      reportadoPor VARCHAR(150) NULL,
      responsable VARCHAR(150) NULL,
      estado VARCHAR(30) NOT NULL DEFAULT 'ABIERTA',
      fechaCierre VARCHAR(20) NULL,
      evidenciasJson LONGTEXT NULL,
      tareaDerivadaId VARCHAR(64) NULL,
      createdAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
      updatedAt DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
  tableInitialized = true;
}

export async function GET() {
  try {
    await ensureIncidenciasTable();
    const rows = await db.$queryRawUnsafe<any[]>(
      `SELECT * FROM MtoIncidencia ORDER BY createdAt DESC`
    );
    return NextResponse.json({ success: true, incidencias: rows });
  } catch (error: any) {
    console.error('Error fetching MtoIncidencia:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    await ensureIncidenciasTable();
    const body = await request.json();
    const {
      fecha,
      sede,
      equipo,
      prioridad,
      etapa,
      ocurrencia,
      causa,
      accionesInmediatas,
      accionesCorrectivas,
      reportadoPor,
      responsable,
      cerrada,
      fechaCierre,
      evidencias
    } = body;

    if (!sede || !equipo || !etapa || !ocurrencia) {
      return NextResponse.json(
        { success: false, error: 'Sede, Equipo, Etapa y Ocurrencia son obligatorios.' },
        { status: 400 }
      );
    }

    const id = crypto.randomUUID();
    const todayStr = new Date().toISOString().split('T')[0];
    const incFecha = fecha || todayStr;
    const yearStr = incFecha.substring(0, 4) || String(new Date().getFullYear());

    // Calculate next sequential code INC-MTO-YYYY-NNN
    const existingRows = await db.$queryRawUnsafe<any[]>(
      `SELECT codigo FROM MtoIncidencia WHERE codigo LIKE ? ORDER BY codigo DESC LIMIT 1`,
      `INC-MTO-${yearStr}-%`
    );

    let nextNum = 1;
    if (existingRows.length > 0 && existingRows[0].codigo) {
      const parts = String(existingRows[0].codigo).split('-');
      const lastSeq = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(lastSeq)) {
        nextNum = lastSeq + 1;
      }
    }
    const codigo = `INC-MTO-${yearStr}-${String(nextNum).padStart(3, '0')}`;
    const estado = cerrada ? 'CERRADA' : 'ABIERTA';
    const finalFechaCierre = cerrada ? (fechaCierre || todayStr) : (fechaCierre || null);
    const evidenciasJson = Array.isArray(evidencias) ? JSON.stringify(evidencias) : null;

    await db.$executeRawUnsafe(
      `INSERT INTO MtoIncidencia (
        id, codigo, fecha, sede, equipo, prioridad, etapa,
        ocurrencia, causa, accionesInmediatas, accionesCorrectivas,
        reportadoPor, responsable, estado, fechaCierre, evidenciasJson
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      codigo,
      incFecha,
      sede,
      equipo,
      prioridad || 'Media',
      etapa,
      ocurrencia,
      causa || null,
      accionesInmediatas || null,
      accionesCorrectivas || null,
      reportadoPor || null,
      responsable || null,
      estado,
      finalFechaCierre,
      evidenciasJson
    );

    const createdRows = await db.$queryRawUnsafe<any[]>(
      `SELECT * FROM MtoIncidencia WHERE id = ?`,
      id
    );

    return NextResponse.json({
      success: true,
      incidencia: createdRows[0]
    });
  } catch (error: any) {
    console.error('Error creating MtoIncidencia:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
