import { jsPDF } from 'jspdf';
import { ReportePeriodoLinea } from './convenio-red.model';

const fmt = (n: any) => (Math.round(+n || 0)).toLocaleString('es-PY');

/** PDF del reporte del período (empresa que descuenta en planilla manual): una línea por funcionario y el total. */
export function reportePeriodoPdf(empresa: string, periodo: string, lineas: ReportePeriodoLinea[], impreso = new Date()): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const x = { doc: 14, nombre: 44, desc: 130, reint: 157, neto: 184 };
  let y = 16;
  doc.setFontSize(13);
  doc.text('Red de convenios - Compras de funcionarios', x.doc, y);
  y += 7;
  doc.setFontSize(10);
  doc.text(`Empresa donde compraron: ${empresa || '-'}    Período: ${periodo}`, x.doc, y);
  y += 5;
  doc.text(`Impreso: ${impreso.toLocaleString('es-PY')}`, x.doc, y);
  y += 8;
  const encabezado = () => {
    doc.setFont(undefined, 'bold');
    doc.text('Documento', x.doc, y);
    doc.text('Funcionario', x.nombre, y);
    doc.text('Descontado', x.desc, y, { align: 'right' });
    doc.text('Reintegro', x.reint, y, { align: 'right' });
    doc.text('Neto', x.neto, y, { align: 'right' });
    doc.setFont(undefined, 'normal');
    y += 2;
    doc.line(x.doc, y, 196, y);
    y += 5;
  };
  encabezado();
  let tDesc = 0, tReint = 0, tNeto = 0;
  for (const l of lineas || []) {
    if (y > 280) { doc.addPage(); y = 16; encabezado(); }
    doc.text(String(l.documento ?? ''), x.doc, y);
    doc.text(String(l.nombre ?? '').substring(0, 45), x.nombre, y);
    doc.text(fmt(l.descontado), x.desc, y, { align: 'right' });
    doc.text(fmt(l.reintegro), x.reint, y, { align: 'right' });
    doc.text(fmt(l.neto), x.neto, y, { align: 'right' });
    tDesc += +l.descontado || 0; tReint += +l.reintegro || 0; tNeto += +l.neto || 0;
    y += 6;
  }
  if (y > 280) { doc.addPage(); y = 16; }
  doc.line(x.doc, y - 4, 196, y - 4);
  doc.setFont(undefined, 'bold');
  doc.text(`Total (${(lineas || []).length} funcionarios)`, x.doc, y);
  doc.text(fmt(tDesc), x.desc, y, { align: 'right' });
  doc.text(fmt(tReint), x.reint, y, { align: 'right' });
  doc.text(fmt(tNeto), x.neto, y, { align: 'right' });
  return doc;
}
