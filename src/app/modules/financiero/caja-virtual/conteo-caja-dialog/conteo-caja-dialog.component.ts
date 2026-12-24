import { Component, Inject, OnInit, ViewChild } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { BilleteContado, CajaVirtual, PedidoDeConteo } from '../caja-virtual.model';
import { CajaVirtualService } from '../caja-virtual.service';
import { Moneda } from '../../moneda/moneda.model';
import { MonedaBillete } from '../../moneda/moneda-billetes/moneda-billetes.model';
import { MonedaBilletesService } from '../../moneda/moneda-billetes/moneda-billetes.service';
import { MainService } from '../../../../main.service';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { NotificacionSnackbarService, NotificacionColor } from '../../../../notificacion-snackbar.service';
import { ROLES } from '../../../personas/roles/roles.enum';
import { erroresDeRechazo } from '../../../../commons/core/utils/graphqlErrorUtils';
import { esRechazoPorSaldo } from '../../rechazo-por-saldo';
import { nuevaClaveIdempotencia } from '../../../../commons/core/utils/claveIdempotencia';
import { esTimeoutDeLink } from '../../../../shared/services/timeout-link';
import { GrillaConteoComponent } from '../../../../shared/components/grilla-conteo/grilla-conteo.component';

export interface ConteoCajaDialogData {
  cajaVirtual: CajaVirtual;
  moneda: Moneda;
  /**
   * Saldo que el sistema tiene registrado para (caja, moneda) — contra esto se calcula la diferencia.
   * `null` = no se pudo cargar: se puede contar, pero no ajustar contra un saldo desconocido (#390).
   */
  saldoSistema: number | null;
  /** Color de la card que abrió el diálogo, para que el diálogo se lea como continuación de ella. */
  color?: string;
}

/** Borrador del conteo en localStorage, hasta que se guarda en el central. Se indexa por VALOR y no por id de billete:
 *  el id puede cambiar si se recrea la denominación, el valor no. */
interface ConteoGuardado {
  cantidades: { [valor: string]: number };
  actualizadoEn: string;
}

@UntilDestroy({ checkProperties: true })
@Component({
  selector: 'app-conteo-caja-dialog',
  templateUrl: './conteo-caja-dialog.component.html',
  styleUrls: ['./conteo-caja-dialog.component.scss']
})
export class ConteoCajaDialogComponent implements OnInit {

  @ViewChild(GrillaConteoComponent) grilla: GrillaConteoComponent;

  /** digitsInfo del pipe number para los valores de denominación. */
  formato = '1.0-2';
  total = 0;
  diferencia = 0;
  /** Etiqueta y color de la diferencia, precalculados (no se llaman funciones desde el HTML). */
  diferenciaLabel = '';
  diferenciaColor = '#b0bec5';
  hayDiferencia = false;
  /** Sin saldo del sistema no hay diferencia que calcular ni AJUSTE que postear. */
  sinSaldoSistema = false;
  /** La grilla no cargó las denominaciones: su total 0 no es un conteo, no se ajusta contra eso (#390). */
  grillaNoCargo = false;
  /** Hay billetes para contar: falso mientras cargan o si la moneda no tiene ninguno activo. */
  hayDenominaciones = false;

  /** Decimales de la moneda: define el redondeo de la diferencia y el formato mostrado. */
  private decimales = 2;

  cargando = true;
  guardando = false;
  puedeGestionar = false;
  actualizadoEn: string = null;

  /** El pedido que quedó sin respuesta. Mientras exista solo se puede reenviarlo o cerrar. */
  private pedidoPendiente: PedidoDeConteo | null = null;
  /** Espejos de `pedidoPendiente` para el template (campos, no getters). */
  hayPendiente = false;
  pendienteDescripcion = '';

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: ConteoCajaDialogData,
    private dialogRef: MatDialogRef<ConteoCajaDialogComponent>,
    private monedaBilletesService: MonedaBilletesService,
    private cajaVirtualService: CajaVirtualService,
    private dialogosService: DialogosService,
    private notificacion: NotificacionSnackbarService,
    public mainService: MainService
  ) {}

  ngOnInit(): void {
    this.puedeGestionar = this.mainService.tieneAlgunRol([ROLES.TESORERIA_GESTIONAR]);
    const m = this.data.moneda;
    this.decimales = m?.decimales != null
      ? m.decimales
      : ((m?.denominacion || '').toUpperCase().includes('GUARAN') ? 0 : 2);
    this.formato = `1.0-${this.decimales}`;
    // Sin saldo del sistema, el resumen dice «No disponible» desde el inicio (no espera a la grilla).
    if (this.data.saldoSistema == null) { this.recalcular(); }
    const guardado = this.leerGuardado();
    this.cantidadesGuardadas = guardado?.cantidades || {};
    this.actualizadoEn = guardado?.actualizadoEn || null;
    this.cargando = false;
  }

  /** Clave de persistencia local: una por (caja, moneda). */
  private get storageKey(): string {
    return `frc.conteo-caja-virtual.${this.data.cajaVirtual?.id}.${this.data.moneda?.id}`;
  }

  /** Cantidades con las que arranca la grilla, recuperadas de localStorage. */
  cantidadesGuardadas: { [valor: string]: number } = {};

  /** La grilla avisa cuánto sumó; acá se compara contra el saldo del sistema. */
  onTotalChange(total: number) {
    this.total = total;
    this.hayDenominaciones = this.grilla?.filas.length > 0;
    this.recalcular();
  }

  /** La grilla avisa qué cantidades hay cargadas; acá se persisten. */
  onCantidadesChange(cantidades: { [valor: string]: number }) {
    this.cantidadesGuardadas = cantidades;
    this.guardarLocal();
  }

  private leerGuardado(): ConteoGuardado {
    try {
      const raw = localStorage.getItem(this.storageKey);
      return raw ? JSON.parse(raw) as ConteoGuardado : null;
    } catch {
      return null;
    }
  }

  /** Persiste el conteo en cada cambio: cerrar el diálogo no debe perderlo. */
  private guardarLocal() {
    const payload: ConteoGuardado = {
      cantidades: this.cantidadesGuardadas,
      actualizadoEn: new Date().toISOString(),
    };
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(payload));
      this.actualizadoEn = payload.actualizadoEn;
    } catch {
      // Cuota llena / modo privado: el conteo sigue usable en memoria, solo no sobrevive.
    }
  }

  private recalcular() {
    this.sinSaldoSistema = this.data.saldoSistema == null;
    if (this.sinSaldoSistema) {
      this.diferencia = 0;
      this.hayDiferencia = false;
      this.diferenciaLabel = 'Saldo del sistema no disponible';
      this.diferenciaColor = '#b0bec5';
      return;
    }
    const sistema = this.data.saldoSistema || 0;
    // Redondear a los decimales de la moneda: restar dos doubles deja basura binaria
    // (3339.78 - 3300 = 39.780000000000002) que terminaría posteada como cantidad del AJUSTE.
    const f = Math.pow(10, this.decimales);
    this.diferencia = Math.round((this.total - sistema) * f) / f;
    this.hayDiferencia = Math.abs(this.diferencia) > 0.005;
    if (!this.hayDiferencia) {
      this.diferenciaLabel = 'Sin diferencia';
      this.diferenciaColor = '#81c784';
    } else if (this.diferencia > 0) {
      this.diferenciaLabel = 'Sobrante';
      this.diferenciaColor = '#64b5f6';
    } else {
      this.diferenciaLabel = 'Faltante';
      this.diferenciaColor = '#ff8a80';
    }
  }

  onLimpiar() {
    this.dialogosService.confirm(
      'Limpiar conteo', '¿Borrar todas las cantidades cargadas?', null, null, true, 'Sí, limpiar', 'No'
    ).pipe(untilDestroyed(this)).subscribe(res => {
      if (res !== true) return;
      this.grilla?.limpiar();
    });
  }

  onCopiarTotal() {
    const texto = String(this.total);
    const ok = (msg: string) => this.notificacion.notification$.next(
      { texto: msg, color: NotificacionColor.success, duracion: 2 });
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(texto)
        .then(() => ok('Total copiado'))
        .catch(() => this.copiarFallback(texto));
    } else {
      this.copiarFallback(texto);
    }
  }

  /** Electron viejo / contexto sin permiso de clipboard: input temporal + execCommand. */
  private copiarFallback(texto: string) {
    try {
      const el = document.createElement('textarea');
      el.value = texto;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      this.notificacion.notification$.next({ texto: 'Total copiado', color: NotificacionColor.success, duracion: 2 });
    } catch {
      this.notificacion.notification$.next({ texto: 'No se pudo copiar', color: NotificacionColor.warn, duracion: 3 });
    }
  }

  /** Guarda el conteo, haya o no diferencia. No toca el saldo de la caja. */
  onGuardarConteo() {
    if (!this.puedeEnviar()) return;
    const pedido = this.armarPedido(false);
    if (pedido.billetes.length) { this.enviar(pedido, false); return; }
    // La grilla abre en cero y un conteo guardado no se borra: el cero se confirma.
    this.dialogosService.confirm(
      'Guardar conteo en cero', 'No cargaste ningún billete: se guardará que la caja está vacía.', null, null, true, 'Sí, está vacía', 'No'
    ).pipe(untilDestroyed(this)).subscribe(res => {
      if (res !== true || this.guardando) return;
      this.enviar(pedido, false);
    });
  }

  /**
   * Guarda el conteo y pide el ajuste. Se manda el saldo que se veía y lo contado: la diferencia la calcula el central
   * contra el saldo real, y deja el saldo exactamente en lo contado (franco-system-backend-servidor#376).
   */
  onCrearAjuste() {
    if (!this.hayDiferencia || !this.puedeEnviar()) return;
    const simbolo = this.data.moneda?.simbolo || '';
    const signo = this.diferencia > 0 ? '+' : '';
    const pedido = this.armarPedido(true);
    this.dialogosService.confirm(
      'Crear ajuste por conteo',
      `Se registrará un AJUSTE de ${signo}${this.fmt(this.diferencia)} ${simbolo} para dejar el saldo del sistema igual al conteo.`,
      `Sistema: ${this.fmt(pedido.saldoEsperado)} ${simbolo} · Contado: ${this.fmt(pedido.contado)} ${simbolo}`,
      null, true, 'Sí, ajustar', 'No'
    ).pipe(untilDestroyed(this)).subscribe(res => {
      if (res !== true || this.guardando) return;
      this.enviar(pedido, false);
    });
  }

  private puedeEnviar(): boolean {
    return this.puedeGestionar && !this.sinSaldoSistema && !this.grillaNoCargo && this.hayDenominaciones
      && !!this.grilla && !this.grilla.cargando && !this.guardando && !this.hayPendiente;
  }

  private armarPedido(ajustar: boolean): PedidoDeConteo {
    return {
      cajaVirtualId: this.data.cajaVirtual.id,
      monedaId: this.data.moneda.id,
      saldoEsperado: this.data.saldoSistema,
      billetes: this.billetesVisibles(),
      contado: this.total,
      ajustar,
      claveIdempotencia: nuevaClaveIdempotencia(),
    };
  }

  /**
   * Salen de las filas de la grilla y no de `cantidadesGuardadas`: el borrador puede traer una denominación ya
   * desactivada, que no se ve ni suma. Agrupados por valor, por si la moneda tiene dos denominaciones iguales.
   */
  private billetesVisibles(): BilleteContado[] {
    const porValor = new Map<number, number>();
    this.grilla.filas.filter(f => f.cantidad > 0)
      .forEach(f => porValor.set(f.valor, (porValor.get(f.valor) || 0) + f.cantidad));
    return Array.from(porValor, ([valor, cantidad]) => ({ valor, cantidad }));
  }

  /**
   * Reenvía el pedido que quedó sin respuesta, idéntico y con su misma clave: si el central ya lo había guardado
   * devuelve ese conteo, y si no, lo guarda ahora. Nunca dos.
   */
  reenviar() {
    if (!this.pedidoPendiente || this.guardando) return;
    this.enviar(this.pedidoPendiente, true);
  }

  private enviar(pedido: PedidoDeConteo, esReenvio: boolean) {
    this.guardando = true;
    // Mientras se guarda no se cierra (ni Esc ni clic afuera): la caja no se refrescaría.
    this.dialogRef.disableClose = true;
    // El aviso de éxito es propio (más específico); el de error lo da onSaveCustom.
    this.cajaVirtualService.onGuardarConteo(pedido, { avisarExito: false }).pipe(untilDestroyed(this)).subscribe({
      next: r => {
        this.guardando = false;
        if (r == null) { this.quedoSinConfirmar(pedido, true); return; }
        this.dialogRef.disableClose = false;
        this.borrarLocal();
        this.notificacion.notification$.next({
          texto: pedido.ajustar ? 'Conteo guardado y saldo ajustado' : 'Conteo guardado',
          color: NotificacionColor.success, duracion: 3,
        });
        this.dialogRef.close(true);
      },
      error: err => {
        this.guardando = false;
        const rechazo = erroresDeRechazo(err);
        if (rechazo) {
          // El motivo ya lo mostró onSaveCustom. Si el rechazo es por el saldo (cambió, o ya coincide con lo contado), el
          // que se ve acá quedó viejo y otro intento volvería a rechazarse: se cierra para que la caja relea. También
          // si era un reenvío: el primer envío pudo haberse aplicado. El borrador sigue guardado. Los demás dejan corregir.
          this.pedidoPendiente = null;
          this.hayPendiente = false;
          this.dialogRef.disableClose = false;
          if (esReenvio || esRechazoPorSaldo(rechazo)) this.dialogRef.close(true);
          return;
        }
        // El corte del link ya avisó que pudo haberse aplicado.
        this.quedoSinConfirmar(pedido, !esTimeoutDeLink(err) || esReenvio);
      }
    });
  }

  /**
   * El conteo pudo haberse guardado. El diálogo queda abierto solo para reenviarlo (seguro, por la clave) o cerrar:
   * no se vuelve a la grilla, porque un pedido nuevo saldría con otra clave. `disableClose` sigue en true: Esc y el
   * clic afuera cerrarían sin que la caja se relea.
   */
  private quedoSinConfirmar(pedido: PedidoDeConteo, avisar: boolean) {
    this.pedidoPendiente = pedido;
    this.hayPendiente = true;
    this.pendienteDescripcion = `${this.fmt(pedido.contado)} ${this.data.moneda?.simbolo || ''}`.trim();
    if (avisar) {
      this.notificacion.openWarn(
        'No se pudo confirmar si el conteo se guardó: podés reintentar sin riesgo de guardarlo dos veces.', 8);
    }
  }

  /** Cierra con el conteo sin confirmar. Cierra con `true` para que la caja relea el saldo; el borrador queda. */
  cerrarSinConfirmar() {
    if (this.guardando) return;
    this.dialogRef.close(true);
  }

  /** Ya está en el central: el próximo conteo empieza en cero. */
  private borrarLocal() {
    try {
      localStorage.removeItem(this.storageKey);
    } catch {
      // Sin acceso a localStorage tampoco había borrador.
    }
  }

  /** Formato es-PY con los decimales de la moneda (el mensaje de confirmación no pasa por pipes). */
  private fmt(n: number): string {
    return (n || 0).toLocaleString('es-PY', {
      minimumFractionDigits: 0,
      maximumFractionDigits: this.decimales,
    });
  }

  onCancelar() {
    this.dialogRef.close(false);
  }
}
