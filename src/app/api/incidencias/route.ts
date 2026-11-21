import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import crypto from 'crypto';

let tableInitialized = false;

function getLimaTimeInfo() {
  const now = new Date();
  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Lima',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(now);
  const hh = timeParts.find((p) => p.type === 'hour')?.value || '00';
  const mm = timeParts.find((p) => p.type === 'minute')?.value || '00';
  const hourNum = parseInt(hh, 10);
  const defaultTurno =
    hourNum >= 6 && hourNum < 14
      ? 'Mañana'
      : hourNum >= 14 && hourNum < 22
      ? 'Tarde'
      : 'Noche';

  const dateParts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);

  return { horaRegistro: `${hh}:${mm}`, defaultTurno, todayLima: dateParts };
}

export async function ensureIncidenciasTable() {
  if (tableInitialized) return;
  await db.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS MtoIncidencia (
      id VARCHAR(64) NOT NULL PRIMARY KEY,
      codigo VARCHAR(32) NOT NULL,
      fecha VARCHAR(20) NOT NULL,
      turno VARCHAR(20) NULL,
      horaSuceso VARCHAR(10) NULL,
      horaRegistro VARCHAR(10) NULL,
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

  // Safe auto-migration for existing tables
  const extraCols = [
    `ALTER TABLE MtoIncidencia ADD COLUMN turno VARCHAR(20) NULL AFTER fecha`,
    `ALTER TABLE MtoIncidencia ADD COLUMN horaSuceso VARCHAR(10) NULL AFTER turno`,
    `ALTER TABLE MtoIncidencia ADD COLUMN horaRegistro VARCHAR(10) NULL AFTER horaSuceso`
  ];
  for (const sql of extraCols) {
    try {
      await db.$executeRawUnsafe(sql);
    } catch {
      // Column already exists
    }
  }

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
      turno,
      horaSuceso,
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
    const { horaRegistro, defaultTurno, todayLima } = getLimaTimeInfo();
    const incFecha = fecha || todayLima;
    const incTurno = turno || defaultTurno;
    const incHoraSuceso = horaSuceso ? String(horaSuceso).trim().slice(0, 10) : null;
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
    const finalFechaCierre = cerrada ? (fechaCierre || todayLima) : (fechaCierre || null);
    const evidenciasJson = Array.isArray(evidencias) ? JSON.stringify(evidencias) : null;

    await db.$executeRawUnsafe(
      `INSERT INTO MtoIncidencia (
        id, codigo, fecha, turno, horaSuceso, horaRegistro, sede, equipo, prioridad, etapa,
        ocurrencia, causa, accionesInmediatas, accionesCorrectivas,
        reportadoPor, responsable, estado, fechaCierre, evidenciasJson
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id,
      codigo,
      incFecha,
      incTurno,
      incHoraSuceso,
      horaRegistro,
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
