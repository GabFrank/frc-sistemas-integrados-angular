import { Component, Inject, OnInit } from '@angular/core';
import { FormControl } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatAutocompleteSelectedEvent } from '@angular/material/autocomplete';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { of } from 'rxjs';
import { catchError, debounceTime, distinctUntilChanged, filter, switchMap, tap } from 'rxjs/operators';
import { NotificacionSnackbarService } from '../../../../notificacion-snackbar.service';
import { DialogosService } from '../../../../shared/components/dialogos/dialogos.service';
import { Cliente } from '../../../personas/clientes/cliente.model';
import { ClienteService } from '../../../personas/clientes/cliente.service';
import { Presentacion } from '../../presentacion/presentacion.model';
import { PrecioPorSucursal } from '../../precio-por-sucursal/precio-por-sucursal.model';
import { PrecioCliente } from '../precio-cliente.model';
import { PrecioClienteService } from '../precio-cliente.service';

export class PrecioClienteDialogData {
  precio: PrecioPorSucursal;
  presentacion: Presentacion;
  /** Nombre del producto, para el encabezado. */
  productoDescripcion?: string;
}

/** Fila ya resuelta: el template no llama funciones (regla del repo). */
interface FilaCliente {
  reserva: PrecioCliente;
  nombre: string;
  detalle: string;
}

/** Sugerencia del buscador, con el texto ya armado. */
interface Sugerencia {
  cliente: Cliente;
  nombre: string;
  detalle: string;
}

/**
 * Clientes habilitados para un precio reservado (SPEC-PRECIO-RESERVADO-CLIENTE). Con al menos uno, el
 * precio solo se cobra por convenio o con factura a esos clientes; sin ninguno vuelve a ser para todos.
 */
@UntilDestroy()
@Component({
  selector: 'app-precio-cliente-dialog',
  templateUrl: './precio-cliente-dialog.component.html',
  styleUrls: ['./precio-cliente-dialog.component.scss'],
})
export class PrecioClienteDialogComponent implements OnInit {
  buscadorControl = new FormControl<string | Sugerencia>('');
  sugerencias: Sugerencia[] = [];
  buscando = false;
  filas: FilaCliente[] = [];
  listaEstado: 'cargando' | 'ok' | 'error' = 'cargando';
  guardando = false;
  /** El cliente elegido en el buscador, que se guarda recién con «Agregar». */
  seleccionado: Sugerencia | null = null;
  /** Hubo algún cambio: al cerrar la ficha recarga las presentaciones para mostrar «Reservado (N)». */
  private huboCambios = false;
  private lecturaLista = 0;

  titulo = '';
  presentacionTexto = '';
  tipoPrecioTexto = '';
  precioTexto: number = null;
  esPrincipal = false;

  constructor(
    @Inject(MAT_DIALOG_DATA) public data: PrecioClienteDialogData,
    private matDialogRef: MatDialogRef<PrecioClienteDialogComponent>,
    private service: PrecioClienteService,
    private clienteService: ClienteService,
    private dialogosService: DialogosService,
    private notificacionService: NotificacionSnackbarService
  ) {}

  ngOnInit(): void {
    this.titulo = this.data.productoDescripcion || 'Precio reservado';
    this.presentacionTexto = this.data.presentacion?.descripcion || 'Presentación';
    this.tipoPrecioTexto = this.data.precio?.tipoPrecio?.descripcion || '';
    this.precioTexto = this.data.precio?.precio ?? null;
    this.esPrincipal = this.data.precio?.principal === true;
    this.cargarLista();
    this.buscadorControl.valueChanges
      .pipe(
        // Escribir de nuevo descarta el cliente elegido: «Agregar» guarda solo uno elegido de la lista.
        tap((v) => {
          if (typeof v === 'string') this.seleccionado = null;
        }),
        filter((v): v is string => typeof v === 'string'),
        debounceTime(350),
        distinctUntilChanged(),
        switchMap((texto) => {
          const t = texto.trim();
          if (t.length < 2) {
            this.buscando = false;
            return of([] as Cliente[]);
          }
          this.buscando = true;
          return this.clienteService.onSearch(t.toUpperCase(), true).pipe(catchError(() => of([] as Cliente[])));
        }),
        untilDestroyed(this)
      )
      .subscribe((clientes) => {
        this.buscando = false;
        const yaEstan = new Set(this.filas.map((f) => Number(f.reserva.cliente?.id)));
        this.sugerencias = (clientes || [])
          .filter((c) => c?.id != null && Number(c.id) !== 0 && !yaEstan.has(Number(c.id)))
          .map((c) => ({ cliente: c, nombre: nombreDe(c), detalle: detalleDe(c) }));
      });
  }

  mostrarSugerencia(s: Sugerencia | string): string {
    return typeof s === 'string' ? s : s?.nombre ?? '';
  }

  onElegir(evento: MatAutocompleteSelectedEvent): void {
    this.seleccionado = evento.option.value ?? null;
  }

  onAgregar(): void {
    const s = this.seleccionado;
    if (s?.cliente?.id == null || this.data.precio?.id == null || this.guardando) return;
    this.guardando = true;
    this.service
      .onReservar(this.data.precio.id, [s.cliente.id])
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (lista) => {
          this.guardando = false;
          this.buscadorControl.setValue('');
          this.seleccionado = null;
          this.sugerencias = [];
          if (lista != null) {
            this.huboCambios = true;
            this.aplicarLista(lista);
          }
        },
        // El error del servidor (precio principal, cliente inexistente) ya lo avisa el servicio.
        error: () => (this.guardando = false),
      });
  }

  onQuitar(fila: FilaCliente): void {
    const ultimo = this.filas.length === 1;
    const texto = ultimo
      ? `Sin clientes, el precio vuelve a ser para todos. ¿Quitar a ${fila.nombre}?`
      : `¿Quitar a ${fila.nombre} de este precio?`;
    this.dialogosService
      .confirm('Quitar cliente', texto)
      .pipe(untilDestroyed(this))
      .subscribe((ok) => {
        if (!ok) return;
        this.service
          .onQuitar(fila.reserva.id)
          .pipe(untilDestroyed(this))
          .subscribe((res) => {
            if (res == null) return;
            this.huboCambios = true;
            this.cargarLista();
          });
      });
  }

  onReintentar(): void {
    this.cargarLista();
  }

  onCerrar(): void {
    this.matDialogRef.close(this.huboCambios);
  }

  private cargarLista(): void {
    if (this.data.precio?.id == null) {
      this.listaEstado = 'ok';
      return;
    }
    const lectura = ++this.lecturaLista;
    this.listaEstado = 'cargando';
    this.service
      .onGetClientes(this.data.precio.id)
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (lista) => {
          if (lectura !== this.lecturaLista) return;
          this.aplicarLista(lista || []);
        },
        error: () => {
          if (lectura !== this.lecturaLista) return;
          this.listaEstado = 'error';
          this.notificacionService.openWarn('No se pudieron cargar los clientes del precio: usá «Reintentar».', 5);
        },
      });
  }

  private aplicarLista(lista: PrecioCliente[]): void {
    this.filas = lista
      .filter((r) => r?.activo !== false)
      .map((r) => ({ reserva: r, nombre: nombreDe(r.cliente), detalle: detalleDe(r.cliente) }));
    this.listaEstado = 'ok';
  }
}

function nombreDe(c: Cliente): string {
  return c?.persona?.nombre || c?.nombre || `Cliente ${c?.id ?? ''}`.trim();
}

function detalleDe(c: Cliente): string {
  const partes = [`ID ${c?.id}`];
  if (c?.codigo) partes.push(`Código ${c.codigo}`);
  return partes.join(' · ');
}
