import { Component, Inject, OnInit } from '@angular/core';
import { FormControl, FormGroup, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { DateAdapter } from '@angular/material/core';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { FechaPyDateAdapter } from '../../../../shared/utils/fecha-py-date-adapter';
import { dateToString } from '../../../../commons/core/utils/dateUtils';
import { erroresDeRechazo } from '../../../../commons/core/utils/graphqlErrorUtils';
import { esTimeoutDeLink } from '../../../../shared/services/timeout-link';
import { NotificacionColor, NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { ProveedorService } from '../../../personas/proveedor/proveedor.service';
import { MonedaService } from '../../moneda/moneda.service';
import { ChequeService } from '../cheque.service';
import { ChequeAnulacionService } from '../cheque-anulacion.service';
import { Cheque, EdicionChequeInput, EstadoCheque } from '../cheque.model';

export interface EditarChequeDialogData {
  cheque: Cheque;
}

type ProveedorCheque = { id: number; persona?: { id?: number; nombre?: string } };

const ESTADOS: Record<string, string> = {
  DIFERIDO: 'diferido', EMITIDO: 'pendiente de cobro', COBRADO: 'cobrado', ANULADO: 'anulado',
};

/**
 * Corrige un cheque mal cargado sin anularlo (central #786): número, monto, beneficiario, proveedor, concepto y fechas.
 * Las reglas las aplica el central; acá solo se bloquea lo que el central va a rechazar, para no hacer perder el tiempo.
 * Si el número nuevo ya lo tiene otro cheque se muestra cuál es y se elige: anularlo (o liberar su número, si ya estaba
 * anulado), intercambiar los números o elegir otro. Cierra con el cheque guardado, o con null si no se guardó nada.
 */
@UntilDestroy()
@Component({
  selector: 'app-editar-cheque-dialog',
  templateUrl: './editar-cheque-dialog.component.html',
  styleUrls: ['./editar-cheque-dialog.component.scss'],
  // dd/mm/aaaa tipeado: el NativeDateAdapter lo leería como mes/día.
  providers: [{ provide: DateAdapter, useClass: FechaPyDateAdapter }],
})
export class EditarChequeDialogComponent implements OnInit {
  cheque: Cheque;
  titulo: string;

  numeroControl = new FormControl<number | null>(null, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]);
  totalControl = new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]);
  beneficiarioControl = new FormControl('');
  conceptoControl = new FormControl('');
  fechaEmisionControl = new FormControl<Date | null>(null);
  fechaPagoControl = new FormControl<Date | null>(null);
  form = new FormGroup({
    numero: this.numeroControl,
    total: this.totalControl,
    beneficiario: this.beneficiarioControl,
    concepto: this.conceptoControl,
    fechaEmision: this.fechaEmisionControl,
    fechaPago: this.fechaPagoControl,
  });

  proveedor: ProveedorCheque | null = null;
  diferido = false;
  /** Por qué no se puede cambiar el monto / el proveedor / las fechas (null = se puede). */
  avisoMonto: string | null = null;
  avisoProveedor: string | null = null;
  avisoFechas: string | null = null;
  monedaSimbolo = 'Gs.';
  currencyOpts: any;
  guardando = false;

  /** El cheque que ya tiene el número elegido, y qué se puede hacer con él. */
  otro: Cheque | null = null;
  otroBeneficiario = '';
  otroMonto = '';
  otroEstado = '';
  otroAnulado = false;
  /** Se puede anular desde acá: pendiente y suelto (un cobrado o uno de un pago no se anulan sueltos). */
  otroAnulable = false;
  otroMotivoNoAnulable: string | null = null;
  /** La edición que espera la decisión sobre el otro cheque. */
  private pendiente: EdicionChequeInput | null = null;

  private fechaEmisionOriginal: Date | null = null;

  constructor(
    private dialogRef: MatDialogRef<EditarChequeDialogComponent, Cheque | boolean | null>,
    @Inject(MAT_DIALOG_DATA) public data: EditarChequeDialogData,
    private chequeService: ChequeService,
    private chequeAnulacion: ChequeAnulacionService,
    private proveedorService: ProveedorService,
    private monedaService: MonedaService,
    private notificacion: NotificacionSnackbarService,
  ) {}

  ngOnInit(): void {
    const c = this.data.cheque;
    this.cheque = c;
    this.titulo = 'Editar cheque Nº ' + (c.numero ?? '');
    this.diferido = !!c.diferido;
    this.monedaSimbolo = c.moneda?.simbolo || 'Gs.';
    this.currencyOpts = { ...this.monedaService.currencyOptionsMontoPositivo(c.moneda ?? { decimales: 0 } as any, { allowZero: false }), prefix: '' };
    this.proveedor = c.proveedor || null;
    this.fechaEmisionOriginal = c.fechaEntrega ? new Date(c.fechaEntrega) : (c.creadoEn ? new Date(c.creadoEn) : null);

    this.numeroControl.setValue(c.numero ?? null);
    this.totalControl.setValue(c.total ?? null);
    this.beneficiarioControl.setValue(c.beneficiario || c.proveedor?.persona?.nombre || '');
    this.conceptoControl.setValue(c.concepto || '');
    this.fechaEmisionControl.setValue(this.fechaEmisionOriginal);
    this.fechaPagoControl.setValue(c.fechaPago ? new Date(c.fechaPago) : null);

    const cobrado = c.estado === EstadoCheque.COBRADO;
    if (cobrado) {
      this.avisoMonto = 'Ya se cobró: el monto no se cambia.';
      this.avisoFechas = 'Ya se cobró: las fechas no se cambian.';
    } else if (c.pagoId) {
      this.avisoMonto = 'Es del pago #' + c.pagoId + ': el monto se corrige desde el pago.';
    }
    if (c.pagoId) this.avisoProveedor = 'Es del pago #' + c.pagoId + ': el proveedor sale del pago.';
    if (this.avisoMonto) this.totalControl.disable();
    if (this.avisoFechas) { this.fechaEmisionControl.disable(); this.fechaPagoControl.disable(); }
    if (this.diferido && !this.avisoFechas) this.fechaPagoControl.setValidators(Validators.required);

    // Cambiar el número vuelve a preguntar por el conflicto.
    this.numeroControl.valueChanges.pipe(untilDestroyed(this)).subscribe(() => this.limpiarConflicto());
  }

  buscarProveedor() {
    this.proveedorService.onSearchProveedorPorTexto(null).pipe(untilDestroyed(this)).subscribe(p => {
      if (!p) return;
      this.proveedor = { id: p.id, persona: { id: p.persona?.id, nombre: p.persona?.nombre } };
      this.beneficiarioControl.setValue(p.persona?.nombre || '');
    });
  }

  /** Suelta el proveedor; el beneficiario queda como texto libre. */
  quitarProveedor() {
    this.proveedor = null;
  }

  onGuardar() {
    if (this.form.invalid || this.guardando) return;
    const edicion = this.armarEdicion();
    if (!edicion) {
      this.notificacion.openWarn('No hay cambios para guardar.', 3);
      return;
    }
    if (edicion.numero == null) {
      this.enviar(edicion);
      return;
    }
    // El número nuevo: antes de guardar, ver si ya lo tiene otro cheque.
    this.guardando = true;
    this.chequeService.onChequeEnNumero(this.cheque.id, edicion.numero).pipe(untilDestroyed(this)).subscribe({
      next: otro => {
        this.guardando = false;
        if (!otro) { this.enviar(edicion); return; }
        this.mostrarConflicto(otro, edicion);
      },
      error: e => {
        this.guardando = false;
        this.notificacion.openWarn(e?.message || 'No se pudo verificar el número.', 5);
      },
    });
  }

  /** El otro cheque deja el número: si ya estaba anulado solo se libera; si no, se anula con su motivo. */
  onAnularOtro() {
    if (!this.pendiente || !this.otro) return;
    const edicion: EdicionChequeInput = { ...this.pendiente, conflicto: 'ANULAR_OTRO' };
    if (this.otroAnulado) {
      this.enviar(edicion);
      return;
    }
    const otro = this.otro;
    const fila = { ...otro, beneficiario: this.otroBeneficiario } as Cheque;
    this.chequeAnulacion.pedirMotivo([fila], 'Se anula para que el cheque Nº ' + (this.cheque.numero ?? '')
      + ' quede con el número ' + edicion.numero + '. Su monto deja de estar reservado.')
      .pipe(untilDestroyed(this)).subscribe(anulacion => {
        if (!anulacion) return;
        this.enviar({ ...edicion, anulacionOtro: { motivo: anulacion.motivo, observacion: anulacion.observacion } },
          () => this.chequeAnulacion.imprimirComprobantes([otro]));
      });
  }

  onIntercambiar() {
    if (!this.pendiente) return;
    this.enviar({ ...this.pendiente, conflicto: 'INTERCAMBIAR' });
  }

  /** Vuelve al formulario para poner otro número. */
  onOtroNumero() {
    this.limpiarConflicto();
  }

  onCancelar() {
    this.dialogRef.close(null);
  }

  /** Solo lo que cambió; null si no cambió nada. */
  private armarEdicion(): EdicionChequeInput | null {
    const c = this.cheque;
    const e: EdicionChequeInput = { chequeId: c.id };
    let hay = false;

    const numero = this.numeroControl.value != null ? Number(this.numeroControl.value) : null;
    if (numero != null && numero !== Number(c.numero)) { e.numero = numero; hay = true; }

    if (this.totalControl.enabled) {
      const total = this.totalControl.value != null ? Number(this.totalControl.value) : null;
      if (total != null && total !== Number(c.total)) { e.total = total; hay = true; }
    }

    const beneficiario = (this.beneficiarioControl.value || '').trim().toUpperCase();
    if (beneficiario !== (c.beneficiario || '').trim().toUpperCase()) { e.beneficiario = beneficiario; hay = true; }

    if (!c.pagoId && (this.proveedor?.id ?? null) !== (c.proveedor?.id ?? null)) {
      if (this.proveedor) e.proveedorId = this.proveedor.id; else e.quitarProveedor = true;
      hay = true;
    }

    const concepto = (this.conceptoControl.value || '').trim().toUpperCase();
    if (concepto !== (c.concepto || '').trim().toUpperCase()) { e.concepto = concepto; hay = true; }

    if (this.fechaEmisionControl.enabled && this.fechaEmisionControl.value) {
      const nueva = new Date(this.fechaEmisionControl.value);
      if (!this.fechaEmisionOriginal || dia(nueva) !== dia(this.fechaEmisionOriginal)) {
        // El día nuevo con la hora de la emisión original.
        if (this.fechaEmisionOriginal) {
          nueva.setHours(this.fechaEmisionOriginal.getHours(), this.fechaEmisionOriginal.getMinutes(), this.fechaEmisionOriginal.getSeconds());
        }
        e.fechaEmision = dateToString(nueva, 'yyyy-MM-dd HH:mm:ss');
        hay = true;
      }
    }

    if (this.diferido && this.fechaPagoControl.enabled && this.fechaPagoControl.value) {
      const nueva = new Date(this.fechaPagoControl.value);
      if (!c.fechaPago || dia(nueva) !== dia(new Date(c.fechaPago))) {
        e.fechaPago = dateToString(nueva, 'yyyy-MM-dd');
        hay = true;
      }
    }
    return hay ? e : null;
  }

  private mostrarConflicto(otro: Cheque, edicion: EdicionChequeInput) {
    this.pendiente = edicion;
    this.otro = otro;
    this.otroBeneficiario = otro.beneficiario || otro.proveedor?.persona?.nombre || 'sin beneficiario';
    this.otroMonto = (otro.moneda?.simbolo || '') + ' ' + (otro.total || 0).toLocaleString('es-PY');
    this.otroEstado = ESTADOS[otro.estado] || String(otro.estado || '').toLowerCase();
    this.otroAnulado = otro.estado === EstadoCheque.ANULADO;
    const pendiente = otro.estado === EstadoCheque.DIFERIDO || otro.estado === EstadoCheque.EMITIDO;
    this.otroAnulable = this.otroAnulado || (pendiente && !otro.pagoId);
    this.otroMotivoNoAnulable = this.otroAnulable ? null
      : otro.pagoId ? 'Es del pago #' + otro.pagoId + ': se anula desde el pago.'
        : 'Ya se cobró: no se anula.';
  }

  private limpiarConflicto() {
    this.otro = null;
    this.pendiente = null;
  }

  private enviar(edicion: EdicionChequeInput, despues?: () => void) {
    this.guardando = true;
    this.chequeService.onEditar(edicion).pipe(untilDestroyed(this)).subscribe({
      next: r => {
        this.guardando = false;
        if (r == null) {
          this.notificacion.openWarn('No se pudo confirmar la edición: se vuelve a leer la lista para verificarla.', 6);
          this.dialogRef.close(true);
          return;
        }
        this.notificacion.notification$.next({ texto: 'Cheque guardado', color: NotificacionColor.success, duracion: 3 });
        if (despues) despues();
        this.dialogRef.close(r);
      },
      error: err => {
        this.guardando = false;
        const rechazo = erroresDeRechazo(err);
        if (rechazo) {
          this.notificacion.openWarn(rechazo[0]?.message || err?.message || 'No se pudo guardar el cheque.', 6);
          return;
        }
        // Sin respuesta: el central pudo haberla aplicado. Se cierra y se relee la lista.
        if (!esTimeoutDeLink(err)) this.notificacion.openWarn('No se pudo confirmar la edición: se vuelve a leer la lista para verificarla.', 6);
        this.dialogRef.close(true);
      },
    });
  }
}

/** El día, sin la hora. */
function dia(d: Date): string {
  return dateToString(d, 'yyyy-MM-dd');
}
