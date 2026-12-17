import { NextRequest, NextResponse } from 'next/server';
import { db } from '@/lib/db';
import fs from 'fs/promises';
import path from 'path';

export async function PUT(
  request: NextRequest, 
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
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
      vencimientoProtocolo,
      archivoNombreInformeTecnico,
      archivoPathInformeTecnico,
      vencimientoInformeTecnico,
      archivoNombreFactura,
      archivoPathFactura,
      vencimientoFactura,
      archivoNombrePresupuesto,
      archivoPathPresupuesto,
      archivoNombreCheckList,
      archivoPathCheckList
    } = body;

    if (name !== undefined && !String(name).trim()) {
      return NextResponse.json({ success: false, error: 'El nombre del documento o máquina no puede estar vacío.' }, { status: 400 });
    }

    const license = await db.license.update({
      where: { id },
      data: {
        name: name !== undefined ? String(name).trim() : undefined,
        entity: entity !== undefined ? (String(entity).trim() || 'POR ESPECIFICAR') : undefined,
        code: code !== undefined ? code : undefined,
        issueDate: issueDate !== undefined ? issueDate : undefined,
        expiryDate: expiryDate !== undefined ? expiryDate : undefined,
        status: status !== undefined ? status : undefined,
        carpetaId: carpetaId !== undefined ? (carpetaId === '' ? null : carpetaId) : undefined,
        details: details !== undefined ? details : undefined,
        archivoNombre: archivoNombre !== undefined ? archivoNombre : undefined,
        archivoPath: archivoPath !== undefined ? archivoPath : undefined,
        archivoNombreCertificado: archivoNombreCertificado !== undefined ? archivoNombreCertificado : undefined,
        archivoPathCertificado: archivoPathCertificado !== undefined ? archivoPathCertificado : undefined,
        vencimientoCertificado: vencimientoCertificado !== undefined ? (vencimientoCertificado === '' ? null : vencimientoCertificado) : undefined,
        archivoNombreProtocolo: archivoNombreProtocolo !== undefined ? archivoNombreProtocolo : undefined,
        archivoPathProtocolo: archivoPathProtocolo !== undefined ? archivoPathProtocolo : undefined,
        vencimientoProtocolo: vencimientoProtocolo !== undefined ? (vencimientoProtocolo === '' ? null : vencimientoProtocolo) : undefined,
        archivoNombreInformeTecnico: archivoNombreInformeTecnico !== undefined ? archivoNombreInformeTecnico : undefined,
        archivoPathInformeTecnico: archivoPathInformeTecnico !== undefined ? archivoPathInformeTecnico : undefined,
        vencimientoInformeTecnico: vencimientoInformeTecnico !== undefined ? (vencimientoInformeTecnico === '' ? null : vencimientoInformeTecnico) : undefined,
        archivoNombreFactura: archivoNombreFactura !== undefined ? archivoNombreFactura : undefined,
        archivoPathFactura: archivoPathFactura !== undefined ? archivoPathFactura : undefined,
        vencimientoFactura: vencimientoFactura !== undefined ? (vencimientoFactura === '' ? null : vencimientoFactura) : undefined,
        archivoNombrePresupuesto: archivoNombrePresupuesto !== undefined ? archivoNombrePresupuesto : undefined,
        archivoPathPresupuesto: archivoPathPresupuesto !== undefined ? archivoPathPresupuesto : undefined,
        archivoNombreCheckList: archivoNombreCheckList !== undefined ? archivoNombreCheckList : undefined,
        archivoPathCheckList: archivoPathCheckList !== undefined ? archivoPathCheckList : undefined
      }
    });

    return NextResponse.json({ success: true, license });
  } catch (error: any) {
    console.error(`Error updating license:`, error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(
  request: NextRequest, 
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  try {
    const license = await db.license.findUnique({
      where: { id }
    });

    if (license) {
      // 1. Delete license from database
      await db.license.delete({
        where: { id }
      });

      // 2. Clean up MTTO physical file from disk
      if (license.archivoPath) {
        try {
          const filePath = path.join(process.cwd(), license.archivoPath);
          await fs.unlink(filePath);
        } catch (err) {
          console.error('Failed to delete MTTO local file:', err);
        }
      }
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error(`Error deleting license ${id}:`, error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
