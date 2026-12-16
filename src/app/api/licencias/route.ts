import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const carpetaId = searchParams.get('carpetaId');
    
    const filter: any = {};
    if (carpetaId === 'all') {
      // Return all licenses regardless of folder
    } else if (carpetaId === 'null' || !carpetaId) {
      filter.carpetaId = null;
    } else {
      filter.carpetaId = carpetaId;
    }

    const licenses = await db.license.findMany({
      where: filter,
      orderBy: { expiryDate: 'asc' }
    });
    return NextResponse.json({ success: true, licenses });
  } catch (error: any) {
    console.error('Error fetching licenses:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const {
      name,
      entity,
      code,
      issueDate,
      expiryDate,
      status,
      details,
      carpetaId,
      archivoNombre,
      archivoPath,
      archivoNombreCertificado,
      archivoPathCertificado,
      vencimientoCertificado,
      archivoNombreProtocolo,
      archivoPathProtocolo,
      archivoNombreInformeTecnico,
      archivoPathInformeTecnico,
      archivoNombreFactura,
      archivoPathFactura,
      vencimientoFactura,
      archivoNombrePresupuesto,
      archivoPathPresupuesto,
      archivoNombreCheckList,
      archivoPathCheckList
    } = body;

    if (!name || !String(name).trim()) {
      return NextResponse.json({ success: false, error: 'El nombre del documento o máquina es obligatorio.' }, { status: 400 });
    }

    const license = await db.license.create({
      data: {
        name: String(name).trim(),
        entity: entity && String(entity).trim() ? String(entity).trim() : 'POR ESPECIFICAR',
        code: code || '',
        issueDate: issueDate || '',
        expiryDate: expiryDate || '',
        status: status || 'VIGENTE',
        details: details || null,
        carpetaId: carpetaId || null,
        archivoNombre: archivoNombre || null,
        archivoPath: archivoPath || null,
        archivoNombreCertificado: archivoNombreCertificado || null,
        archivoPathCertificado: archivoPathCertificado || null,
        vencimientoCertificado: vencimientoCertificado || null,
        archivoNombreProtocolo: archivoNombreProtocolo || null,
        archivoPathProtocolo: archivoPathProtocolo || null,
        archivoNombreInformeTecnico: archivoNombreInformeTecnico || null,
        archivoPathInformeTecnico: archivoPathInformeTecnico || null,
        archivoNombreFactura: archivoNombreFactura || null,
        archivoPathFactura: archivoPathFactura || null,
        vencimientoFactura: vencimientoFactura || null,
        archivoNombrePresupuesto: archivoNombrePresupuesto || null,
        archivoPathPresupuesto: archivoPathPresupuesto || null,
        archivoNombreCheckList: archivoNombreCheckList || null,
        archivoPathCheckList: archivoPathCheckList || null
      }
    });

    return NextResponse.json({ success: true, license, data: license });
  } catch (error: any) {
    console.error('Error creating license:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
