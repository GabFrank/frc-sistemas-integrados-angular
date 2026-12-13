import { resumirRespuestaSifen } from './resumen-respuesta-sifen';

const NS = 'xmlns:ns2="http://ekuatia.set.gov.py/sifen/xsd"';
const sobre = (body: string) =>
  `<?xml version="1.0" encoding="UTF-8"?>
<env:Envelope xmlns:env="http://www.w3.org/2003/05/soap-envelope"><env:Header/><env:Body>${body}</env:Body></env:Envelope>`;
const documento = (estado: string, cod: string, msg: string) =>
  `<ns2:gResProcLote><ns2:id>0180099482500100101114752202604221248194150</ns2:id><ns2:dEstRes>${estado}</ns2:dEstRes>` +
  `<ns2:gResProc><ns2:dCodRes>${cod}</ns2:dCodRes><ns2:dMsgRes>${msg}</ns2:dMsgRes></ns2:gResProc></ns2:gResProcLote>`;
const consulta = (docs: string, cod = '0362', msg = 'Procesamiento de lote {1078608212202491317} concluido') =>
  sobre(`<ns2:rResEnviConsLoteDe ${NS}><ns2:dFecProc>2026-04-22T19:26:26-03:00</ns2:dFecProc>` +
    `<ns2:dCodResLot>${cod}</ns2:dCodResLot><ns2:dMsgResLot>${msg}</ns2:dMsgResLot>${docs}</ns2:rResEnviConsLoteDe>`);

describe('resumirRespuestaSifen', () => {
  it('envío: código y mensaje del lote, con entidades', () => {
    const xml = sobre(`<ns2:rResEnviLoteDe ${NS}><ns2:dFecProc>2026-09-18T16:15:56-03:00</ns2:dFecProc>` +
      `<ns2:dCodRes>0300</ns2:dCodRes><ns2:dMsgRes>Lote recibido con &#233;xito</ns2:dMsgRes>` +
      `<ns2:dProtConsLote>107860821105914746</ns2:dProtConsLote></ns2:rResEnviLoteDe>`);
    expect(resumirRespuestaSifen(xml)).toBe('0300 · Lote recibido con éxito');
  });

  it('consulta: código del lote y conteo, nunca el dCodRes de un documento', () => {
    const xml = consulta(documento('Aprobado', '0260', 'Aprobado') +
      documento('Rechazado', '1002', 'Documento electronico duplicado'));
    expect(resumirRespuestaSifen(xml)).toBe('0362 · 1 aprobado, 1 rechazado');
  });

  it('cuenta «Aprobado con observación» como aprobado', () => {
    const xml = consulta(documento('Aprobado', '0260', 'Aprobado') +
      documento('Aprobado con observación', '0260', 'Extemporáneo'));
    expect(resumirRespuestaSifen(xml)).toBe('0362 · 2 aprobados, 0 rechazados');
  });

  it('consulta sin documentos (0361): mensaje del lote', () => {
    const xml = consulta('', '0361', 'Lote {123} en procesamiento');
    expect(resumirRespuestaSifen(xml)).toBe('0361 · Lote {123} en procesamiento');
  });

  it('sin prefijo o con otro prefijo', () => {
    const sinPrefijo = '<rResEnviLoteDe xmlns="http://ekuatia.set.gov.py/sifen/xsd">' +
      '<dCodRes>0301</dCodRes><dMsgRes>Lote no encolado</dMsgRes></rResEnviLoteDe>';
    expect(resumirRespuestaSifen(sinPrefijo)).toBe('0301 · Lote no encolado');
    const otro = consulta(documento('Rechazado', '0160', 'XML malformado')).replace(/ns2:/g, 'x:').replace('xmlns:ns2', 'xmlns:x');
    expect(resumirRespuestaSifen(otro)).toBe('0362 · 0 aprobados, 1 rechazado');
  });

  it('SOAP Fault: texto recortado', () => {
    const xml = sobre('<env:Fault><env:Code><env:Value>env:Receiver</env:Value></env:Code>' +
      '<env:Reason><env:Text xml:lang="es">Error interno del servidor de SIFEN al procesar la solicitud del contribuyente</env:Text></env:Reason></env:Fault>');
    const r = resumirRespuestaSifen(xml);
    expect(r).toContain('env:Receiver Error interno');
    expect(r.length).toBeLessThanOrEqual(81);
  });

  it('HTML bien formado y texto plano: recortado', () => {
    expect(resumirRespuestaSifen('<html><body><p>The requested URL was rejected</p></body></html>'))
      .toBe('The requested URL was rejected');
    expect(resumirRespuestaSifen('Connection refused')).toBe('Connection refused');
  });

  it('vacío o null: guion', () => {
    expect(resumirRespuestaSifen(null)).toBe('-');
    expect(resumirRespuestaSifen('  ')).toBe('-');
  });
});
