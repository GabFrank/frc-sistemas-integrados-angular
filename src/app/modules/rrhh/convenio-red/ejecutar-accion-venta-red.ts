import { MatDialog } from '@angular/material/dialog';
import { Observable, of, switchMap } from 'rxjs';
import { AccionVentaRed, VentaRed } from './convenio-red.model';
import { ConvenioRedService } from './convenio-red.service';
import { AccionVentaRedDialogComponent, AccionVentaRedResultado } from './accion-venta-red-dialog/accion-venta-red-dialog.component';

/** Abre el diálogo de la acción y, si se confirma, la manda al central. Devuelve la venta actualizada (null si se cancela o falla). */
export function ejecutarAccionVentaRed(dialog: MatDialog, service: ConvenioRedService, accion: AccionVentaRed,
                                       venta: VentaRed): Observable<VentaRed> {
  return dialog.open(AccionVentaRedDialogComponent, { width: '480px', data: { accion, venta } }).afterClosed().pipe(
    switchMap((r: AccionVentaRedResultado) => r == null ? of(null) : llamar(service, accion, venta.uuid, r))
  );
}

export function llamar(service: ConvenioRedService, accion: AccionVentaRed, uuid: string,
                       r: AccionVentaRedResultado): Observable<VentaRed> {
  switch (accion) {
    case 'RECLAMAR': return service.onReclamar(uuid, r.motivo, r.nota);
    case 'RETIRAR_RECLAMO': return service.onRetirarReclamo(uuid);
    case 'NO_DESCONTAR': return service.onNoDescontar(uuid, r.motivo);
    case 'VINCULAR': return service.onVincular(uuid, r.funcionarioId);
    case 'CORREGIR': return service.onCorregir(uuid, r.monto, r.motivo);
    case 'RECHAZAR_RECLAMO': return service.onRechazarReclamo(uuid, r.evidencia);
  }
}
