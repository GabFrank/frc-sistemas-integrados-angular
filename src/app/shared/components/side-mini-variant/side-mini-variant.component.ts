import { Component, EventEmitter, HostListener, Input, OnInit, Output, OnDestroy } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { ElectronService } from '../../../commons/core/electron/electron.service';
import { Tab } from "../../../layouts/tab/tab.model";
import { TabService } from "../../../layouts/tab/tab.service";
import { MainService } from "../../../main.service";
import { LoginDialogService } from "../../services/login-dialog.service";
import { ListRolesComponent } from '../../../modules/configuracion/roles/list-roles/list-roles.component';
import { FinancieroDashboardComponent } from "../../../modules/financiero/financiero-dashboard/financiero-dashboard.component";
import { ListGastosComponent } from "../../../modules/financiero/gastos/pages/list-gastos/list-gastos.component";
import { GastosDashboardComponent } from "../../../modules/financiero/gastos/pages/gastos-dashboard/gastos-dashboard.component";
import { ListMaletinComponent } from '../../../modules/financiero/maletin/list-maletin/list-maletin.component';
import { ListCajaComponent } from "../../../modules/financiero/pdv/caja/list-caja/list-caja.component";
import { DeliveryDashboardComponent } from '../../../modules/operaciones/delivery/delivery-dashboard/delivery-dashboard.component';
import { ListMovimientoStockComponent } from "../../../modules/operaciones/movimiento-stock/list-movimiento-stock/list-movimiento-stock.component";
import { LucroPorProductoComponent } from '../../../modules/operaciones/venta/reportes/lucro-por-producto/lucro-por-producto.component';
import { LucroPorFuncionarioComponent } from '../../../modules/operaciones/venta/reportes/lucro-por-funcionario/lucro-por-funcionario.component';
import { UltimasCajasDialogComponent } from '../../../modules/pdv/comercial/venta-touch/ultimas-cajas-dialog/ultimas-cajas-dialog.component';
import { VentaTouchComponent } from "../../../modules/pdv/comercial/venta-touch/venta-touch.component";
import { ListClientesComponent } from '../../../modules/personas/clientes/list-clientes/list-clientes.component';
import { ListGrupoConvenioComponent } from '../../../modules/personas/grupo-convenio/list-grupo-convenio/list-grupo-convenio.component';
import { FuncionarioDashboardComponent } from '../../../modules/personas/funcionarios/funcionario-dashboard/funcionario-dashboard.component';
import { ListFuncioarioComponent } from '../../../modules/personas/funcionarios/list-funcioario/list-funcioario.component';
import { ListPreRegistroFuncionarioComponent } from '../../../modules/personas/funcionarios/list-pre-registro-funcionario/list-pre-registro-funcionario.component';
import { ListPersonaComponent } from "../../../modules/personas/persona/list-persona/list-persona.component";
import { ListProveedorComponent } from "../../../modules/personas/proveedor/list-proveedor/list-proveedor.component";
import { ListNotaRemisionComponent } from '../../../modules/financiero/nota-remision/list-nota-remision/list-nota-remision.component';
import { ListNotaCreditoComponent } from '../../../modules/financiero/nota-credito/list-nota-credito/list-nota-credito.component';
import { ROLES } from "../../../modules/personas/roles/roles.enum";
import { ListUsuarioComponent } from "../../../modules/personas/usuarios/list-usuario/list-usuario.component";
import { ListProductoComponent } from "../../../modules/productos/producto/list-producto/list-producto.component";
import { ListStockLoteComponent } from "../../../modules/operaciones/lote/list-stock-lote/list-stock-lote.component";
import { BuscarLoteComponent } from "../../../modules/operaciones/lote/buscar-lote/buscar-lote.component";
import { ListProductoRechazadoComponent } from "../../../modules/operaciones/producto-rechazado/list-producto-rechazado/list-producto-rechazado.component";
import { PendientesLoteComponent } from "../../../modules/operaciones/lote/pendientes-lote/pendientes-lote.component";
import { NotificacionSnackbarService } from '../../../notificacion-snackbar.service';
import { CargandoDialogService } from '../cargando-dialog/cargando-dialog.service';
import { CambioComponent } from './../../../modules/financiero/cambio/cambio.component';
import { InventarioDashboardComponent } from './../../../modules/operaciones/inventario/inventario-dashboard/inventario-dashboard.component';
import { TransferenciaComponent } from './../../../modules/operaciones/transferencia/transferencia.component';
import { CompraDashboardComponent } from "../../../modules/operaciones/compra/compra-dashboard/compra-dashboard.component";
import { ListSolicitudPagoComponent } from "../../../modules/operaciones/solicitud-pago/list-solicitud-pago/list-solicitud-pago.component";
import { ListRetiroComponent } from "../../../modules/financiero/retiro/list-retiro/list-retiro.component";
import { UsuarioService } from "../../../modules/personas/usuarios/usuario.service";
import { InicioSesion } from "../../../modules/configuracion/models/inicio-sesion.model";
import { ListSucursalComponent } from "../../../modules/empresarial/sucursal/list-sucursal/list-sucursal.component";
import { InteligenciaArtificialComponent } from '../../../modules/configuracion/inteligencia-artificial/inteligencia-artificial.component';
import { ListImpresorasComponent } from '../../../modules/configuracion/impresoras/list-impresoras/list-impresoras.component';
import { ListReplicationComponent } from '../../../modules/configuracion/logical-replication/list-replication/list-replication.component';
import { ListReplicationTablesComponent } from '../../../modules/configuracion/logical-replication/list-replication-tables/list-replication-tables.component';
import { MainVentaObservacionComponent } from "../../../modules/operaciones/venta-observacion/main-venta-observacion/main-venta-observacion.component";
import { MainCajaObservacionComponent } from "../../../modules/financiero/pdv/caja-observacion/main-caja-observacion/main-caja-observacion.component";
import { Subscription } from 'rxjs';
import { AnalisisDiferenciaComponent } from '../../../modules/financiero/analisis-diferencia/analisis-diferencia.component';
import { ListTimbradoComponent } from '../../../modules/financiero/timbrado/list-timbrado/list-timbrado.component';
import { ListLoteDeComponent } from '../../../modules/financiero/documento-electronico/lote-de/list-lote-de/list-lote-de.component';
import { ModificacionesComponent } from '../../../modules/operaciones/modificaciones-sistema/modificaciones/modificaciones.component';
import { GraficosComponent } from '../../../modules/grafico/graficos/graficos.component';
import { GenericListVentaComponent } from '../../../modules/operaciones/venta/generic-list-venta/generic-list-venta.component';
import { ListMarcacionComponent } from '../../../modules/administrativo/marcacion/pages/list-marcacion/list-marcacion.component';
import { MarcarHorarioComponent } from '../../../modules/administrativo/marcacion/pages/marcar-horario/marcar-horario.component';
import { VehiculosDashboardComponent } from '../../../modules/activos/dashboard/vehiculos-dashboard/vehiculos-dashboard.component';
import { BienesDashboardComponent } from '../../../modules/activos/dashboard/bienes-dashboard/bienes-dashboard.component';
import { ListTerminalPosComponent } from '../../../modules/financiero/terminal-pos/list-terminal-pos/list-terminal-pos.component';
import { PanelConfiguracionRrhhComponent } from '../../../modules/rrhh/configuracion-rrhh/panel-configuracion-rrhh/panel-configuracion-rrhh.component';
import { ListFeriadoComponent } from '../../../modules/rrhh/feriado/list-feriado/list-feriado.component';
import { ListPenalizacionComponent } from '../../../modules/rrhh/penalizacion/list-penalizacion/list-penalizacion.component';
import { ListHoraExtraComponent } from '../../../modules/rrhh/hora-extra/list-hora-extra/list-hora-extra.component';
import { ListJustificativoComponent } from '../../../modules/rrhh/justificativo/list-justificativo/list-justificativo.component';
import { ListTipoJustificativoComponent } from '../../../modules/rrhh/tipo-justificativo/list-tipo-justificativo/list-tipo-justificativo.component';
import { ListMotivoValeComponent } from '../../../modules/rrhh/motivo-vale/list-motivo-vale/list-motivo-vale.component';
import { ListSolicitudFuncionarioComponent } from '../../../modules/rrhh/solicitud-funcionario/list-solicitud-funcionario/list-solicitud-funcionario.component';
import { ListSolicitudRecuperacionComponent } from '../../../modules/rrhh/recuperacion-contrasena/list-solicitud-recuperacion/list-solicitud-recuperacion.component';
import { ListCargoComponent } from '../../../modules/empresarial/cargo/list-cargo/list-cargo.component';
import { ListLiquidacionConceptoComponent } from '../../../modules/rrhh/liquidacion-concepto/list-liquidacion-concepto/list-liquidacion-concepto.component';
import { ListValeComponent } from '../../../modules/rrhh/vale/list-vale/list-vale.component';
import { ListConvenioRedComponent } from '../../../modules/rrhh/convenio-red/list-convenio-red/list-convenio-red.component';
import { ListPrestamoComponent } from '../../../modules/rrhh/prestamo/list-prestamo/list-prestamo.component';
import { ListVacacionComponent } from '../../../modules/rrhh/vacacion/list-vacacion/list-vacacion.component';
import { ListAguinaldoComponent } from '../../../modules/rrhh/aguinaldo/list-aguinaldo/list-aguinaldo.component';
import { ListBonoComponent } from '../../../modules/rrhh/bono/list-bono/list-bono.component';
import { ListLiquidacionComponent } from '../../../modules/rrhh/liquidacion/list-liquidacion/list-liquidacion.component';
import { LegajoFuncionarioComponent } from '../../../modules/rrhh/legajo/legajo-funcionario/legajo-funcionario.component';
import { DashboardRrhhComponent } from '../../../modules/rrhh/dashboard/dashboard-rrhh.component';
import { ManualRrhhComponent } from '../../../modules/rrhh/manual/manual-rrhh.component';
import { DevolucionComponent } from '../../../modules/operaciones/devolucion/devolucion.component';
import { FormatoTerminalPosComponent } from '../../../modules/financiero/venta-tarjeta/qr-pos/formato-terminal-pos/formato-terminal-pos.component';
import { ListVentaTarjetaComponent } from '../../../modules/financiero/venta-tarjeta/list-venta-tarjeta/list-venta-tarjeta.component';
import { ListSorteoComponent } from '../../../modules/operaciones/sorteo/list-sorteo/list-sorteo.component';
import { ListPrecioEspecialComponent } from '../../../modules/productos/precio-especial/list-precio-especial/list-precio-especial.component';
import { ListComboComponent } from '../../../modules/productos/combo/list-combo/list-combo.component';
import { ListProveedorServicioComponent } from '../../../modules/personas/proveedor-servicio/list-proveedor-servicio/list-proveedor-servicio.component';
import { ConfiguracionVentaTarjetaDialogComponent } from '../../../modules/financiero/venta-tarjeta/configuracion-venta-tarjeta-dialog/configuracion-venta-tarjeta-dialog.component';
import { ConfiguracionCobroComponent } from '../../../modules/financiero/configuracion-cobro/configuracion-cobro.component';
import { FacturaLegalDashboard } from '../../../modules/financiero/factura-legal/factura-legal-dashboard/factura-legal-dashboard.component';
import { ResumenFiscalVentasComponent } from '../../../modules/financiero/factura-legal/resumen-fiscal-ventas/resumen-fiscal-ventas.component';
import { ListCajaVirtualComponent } from '../../../modules/financiero/caja-virtual/list-caja-virtual/list-caja-virtual.component';
import { ListRetiroCasosComponent } from '../../../modules/financiero/retiro/verificacion/list-retiro-casos/list-retiro-casos.component';
import { MonedaComponent } from '../../../modules/financiero/moneda/moneda.component';
import { ConfiguracionMonedaModuloComponent } from '../../../modules/financiero/moneda/configuracion-moneda-modulo/configuracion-moneda-modulo.component';
import { ListOperacionFinancieraComponent } from '../../../modules/financiero/operacion-financiera/list-operacion-financiera/list-operacion-financiera.component';
import { BancoComponent } from '../../../modules/financiero/banco/banco.component';
import { CuentaBancariaComponent } from '../../../modules/financiero/cuenta-bancaria/cuenta-bancaria.component';
import { ChequesDashboardComponent } from '../../../modules/financiero/cheque/cheques-dashboard/cheques-dashboard.component';
import { NavegacionMenuService, PantallaMenu } from './navegacion-menu.service';


interface BaseNavigationItem {
  name: string;
  icon: string;
  isVisible?: boolean;
  visibilityRoles?: string[];
  requiresLocalMode?: boolean;
  requiresServerMode?: boolean;
}

interface ActionNavigationItem extends BaseNavigationItem {
  action: string;
  items?: never;
  isExpanded?: never;
}

interface ParentNavigationItem extends BaseNavigationItem {
  isExpanded: boolean;
  items: (ActionNavigationItem | ParentNavigationItem)[];
  action?: never;
}

type NavigationItem = ActionNavigationItem | ParentNavigationItem;

@Component({
  selector: 'app-side-mini-variant',
  templateUrl: './side-mini-variant.component.html',
  styleUrls: ['./side-mini-variant.component.scss']
})
export class SideMiniVariantComponent implements OnInit, OnDestroy {
  @Input() isExpanded = false;
  @Output() toggleSideNav = new EventEmitter<boolean>();

  private authSubscription: Subscription;
  private abrirSubscription: Subscription;

  navigationItems: NavigationItem[] = [
    {
      name: 'PDV',
      icon: 'point_of_sale',
      isExpanded: false,
      requiresLocalMode: true,
      items: [
        {
          name: 'Punto de Venta',
          icon: 'shopping_cart',
          action: 'pdv-venta-touch',
          visibilityRoles: [ROLES.VENTA_TOUCH]
        },
        {
          name: 'Últimas cajas',
          icon: 'history',
          action: 'pdv-venta-ultimas-cajas',
          visibilityRoles: [ROLES.VENTA_TOUCH]
        }
      ]
    },
    {
      name: 'Compras',
      icon: 'add_shopping_cart',
      isExpanded: false,
      requiresServerMode: false,
      // Sin visibilityRoles, checkItemVisibility devuelve true para todos: el grupo quedaba
      // abierto a cualquier usuario autenticado, incluida Solicitud de pago, que muestra la
      // deuda a proveedores con montos y estados.
      visibilityRoles: [ROLES.ANALISIS_DE_CAJA, ROLES.ANALISIS_FINANCIERO, ROLES.ANALISIS_CONTABLE,
        ROLES.VER_PRECIO_COSTO, ROLES.RECIBIR_PEDIDOS, ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR,
        ROLES.VER_PRODUCTOS, ROLES.EDITAR_PRODUCTOS, ROLES.ADMIN],
      items: [
        {
          name: 'Pendientes de lote', icon: 'pending_actions', action: 'pendientes-lote',
          visibilityRoles: [ROLES.VER_PRODUCTOS, ROLES.EDITAR_PRODUCTOS, ROLES.ADMIN]
        },
        {
          name: 'Compras', icon: 'shopping_basket', action: 'compras-dashboard',
          visibilityRoles: [ROLES.ANALISIS_DE_CAJA, ROLES.ANALISIS_FINANCIERO, ROLES.ANALISIS_CONTABLE,
        ROLES.VER_PRECIO_COSTO, ROLES.RECIBIR_PEDIDOS, ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR]
        },
        {
          name: 'Solicitud de pago', icon: 'payment', action: 'list-solicitud-pago',
          visibilityRoles: [ROLES.ANALISIS_DE_CAJA, ROLES.ANALISIS_FINANCIERO, ROLES.ANALISIS_CONTABLE,
        ROLES.VER_PRECIO_COSTO, ROLES.RECIBIR_PEDIDOS, ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR]
        }
      ]
    },
    {
      name: 'Horarios',
      icon: 'schedule',
      isExpanded: false,
      requiresServerMode: false,
      items: [
        {
          name: 'Marcar horario',
          icon: 'login',
          action: 'marcar-horario'
        }
      ]
    },
    {
      name: 'R.R.H.H.',
      icon: 'groups',
      isExpanded: false,
      requiresServerMode: false,
      visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.RRHH_CONFIG, ROLES.RRHH_LIQUIDAR, ROLES.RRHH_SUCURSAL, ROLES.RRHH_APROBAR, ROLES.ADMIN],
      items: [
        {
          name: 'Manual de uso',
          icon: 'menu_book',
          action: 'manual-rrhh',
          visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.RRHH_LIQUIDAR, ROLES.RRHH_CONFIG, ROLES.ADMIN]
        },
        {
          name: 'Dashboard RRHH',
          icon: 'dashboard',
          action: 'dashboard-rrhh',
          visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
        },
        {
          name: 'Personal',
          icon: 'badge',
          isExpanded: false,
          visibilityRoles: [ROLES.VER_FUNCIONARIOS, ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN],
          items: [
            {
              name: 'Funcionarios',
              icon: 'badge',
              action: 'list-funcionarios',
              visibilityRoles: [ROLES.VER_FUNCIONARIOS, ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Solicitudes de funcionarios',
              icon: 'how_to_reg',
              action: 'solicitudes-funcionarios',
              visibilityRoles: [ROLES.VER_FUNCIONARIOS, ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            }
          ]
        },
        {
          name: 'Asistencia',
          icon: 'fingerprint',
          isExpanded: false,
          visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN],
          items: [
            {
              name: 'Historial de marcaciones',
              icon: 'fingerprint',
              action: 'historial-marcaciones',
              visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Justificativos',
              icon: 'event_note',
              action: 'list-justificativo',
              visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Horas extra',
              icon: 'more_time',
              action: 'list-hora-extra',
              visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Penalizaciones',
              icon: 'gavel',
              action: 'list-penalizacion',
              visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            }
          ]
        },
        {
          name: 'Beneficios',
          icon: 'volunteer_activism',
          isExpanded: false,
          visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.RRHH_LIQUIDAR, ROLES.ADMIN],
          items: [
            {
              name: 'Vacaciones',
              icon: 'beach_access',
              action: 'list-vacacion',
              visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Aguinaldos',
              icon: 'redeem',
              action: 'list-aguinaldo',
              visibilityRoles: [ROLES.RRHH_LIQUIDAR, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Bonos',
              icon: 'card_giftcard',
              action: 'list-bono',
              visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            }
          ]
        },
        {
          name: 'Anticipos',
          icon: 'request_quote',
          isExpanded: false,
          visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN],
          items: [
            {
              name: 'Vales',
              icon: 'request_quote',
              action: 'list-vale',
              visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Préstamos',
              icon: 'payments',
              action: 'list-prestamo',
              visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Red de convenios',
              icon: 'hub',
              action: 'list-convenio-red',
              visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.CONVENIO_ADMIN, ROLES.ADMIN]
            }
          ]
        },
        {
          name: 'Liquidaciones',
          icon: 'receipt_long',
          action: 'list-liquidacion',
          visibilityRoles: [ROLES.RRHH_LIQUIDAR, ROLES.RRHH_VER, ROLES.RRHH_SUCURSAL, ROLES.ADMIN]
        },
        {
          name: 'Pedidos de funcionarios',
          icon: 'inbox',
          action: 'list-solicitud-funcionario',
          visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.RRHH_APROBAR, ROLES.ADMIN]
        },
        {
          name: 'Recuperación de contraseñas',
          icon: 'lock_reset',
          action: 'list-solicitud-recuperacion',
          visibilityRoles: [ROLES.RRHH_APROBAR, ROLES.ADMIN]
        },
        {
          name: 'Configuración',
          icon: 'settings',
          isExpanded: false,
          visibilityRoles: [ROLES.RRHH_GESTIONAR, ROLES.RRHH_CONFIG, ROLES.ADMIN],
          items: [
            {
              name: 'Feriados',
              icon: 'event',
              action: 'list-feriado',
              visibilityRoles: [ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Tipos de justificativo',
              icon: 'rule',
              action: 'list-tipo-justificativo',
              visibilityRoles: [ROLES.RRHH_GESTIONAR, ROLES.RRHH_CONFIG, ROLES.ADMIN]
            },
            {
              name: 'Motivos de vale',
              icon: 'label',
              action: 'list-motivo-vale',
              visibilityRoles: [ROLES.RRHH_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Cargos',
              icon: 'work',
              action: 'list-cargo',
              visibilityRoles: [ROLES.RRHH_GESTIONAR, ROLES.RRHH_CONFIG, ROLES.ADMIN]
            },
            {
              name: 'Conceptos de liquidación',
              icon: 'playlist_add_check',
              action: 'list-liquidacion-concepto',
              visibilityRoles: [ROLES.RRHH_GESTIONAR, ROLES.RRHH_CONFIG, ROLES.ADMIN]
            },
            {
              name: 'Configuración RRHH',
              icon: 'tune',
              action: 'list-configuracion-rrhh',
              visibilityRoles: [ROLES.RRHH_CONFIG, ROLES.ADMIN]
            }
          ]
        }
      ]
    },
    {
      name: 'Operaciones',
      icon: 'business_center',
      isExpanded: false,
      requiresServerMode: false,
      visibilityRoles: [ROLES.VER_TRANSFERENCIA, ROLES.CREAR_TRANSFERENCIA, ROLES.VER_INVENTARIO, ROLES.CREAR_INVENTARIO, ROLES.PARTICIPAR_DEL_INVENTARIO, ROLES.VER_MOVIMIENTO_DE_STOCK, ROLES.ADMIN, ROLES.SOPORTE],
      items: [
        {
          name: 'Gestión de Stock',
          icon: 'inventory',
          isExpanded: false,
          items: [
            {
              name: 'Transferencias',
              icon: 'swap_horiz',
              action: 'list-transferencias',
              visibilityRoles: [ROLES.VER_TRANSFERENCIA]
            },
            {
              name: 'Inventarios',
              icon: 'storage',
              action: 'list-inventario',
              visibilityRoles: [ROLES.VER_INVENTARIO, ROLES.CREAR_INVENTARIO, ROLES.PARTICIPAR_DEL_INVENTARIO]
            },
            {
              name: 'Movimientos',
              icon: 'swap_vert',
              action: 'list-movimiento',
              visibilityRoles: [ROLES.VER_MOVIMIENTO_DE_STOCK, ROLES.VER_INVENTARIO]
            },
            {
              name: 'Devoluciones',
              icon: 'assignment_return',
              action: 'devoluciones',
              visibilityRoles: [ROLES.VER_TRANSFERENCIA]
            }
          ]
        },
        {
          name: 'Venta',
          icon: 'sell',
          isExpanded: false,
          items: [
            {
              name: 'Cajas',
              icon: 'point_of_sale',
              action: 'list-caja',
              visibilityRoles: [ROLES.ANALISIS_DE_CAJA]
            },
            {
              name: 'Ventas',
              icon: 'local_mall',
              action: 'generic-list-venta',
              visibilityRoles: [ROLES.ADMIN, ROLES.ANALISIS_DE_CAJA, ROLES.ANALISIS_DE_VENTA]
            },
            { name: 'Delivery', icon: 'delivery_dining', action: 'delivery-dashboard' }
          ]
        },
        {
          name: 'Observaciones',
          icon: 'visibility',
          isExpanded: false,
          visibilityRoles: [ROLES.ADMIN],
          items: [
            {
              name: 'Observaciones de cajas',
              icon: 'receipt_long',
              action: 'observacion-cajas',
              visibilityRoles: [ROLES.ADMIN]
            },
            {
              name: 'Observaciones de ventas',
              icon: 'shopping_cart_checkout',
              action: 'observacion-ventas',
              visibilityRoles: [ROLES.ADMIN]
            },
            {
              name: 'Modificaciones',
              icon: 'edit',
              action: 'modificaciones',
              visibilityRoles: [ROLES.ADMIN]
            }
          ]
        }
      ]
    },
    {
      name: 'Financiero',
      icon: 'account_balance',
      isExpanded: false,
      requiresServerMode: false,
      // VENTA_TARJETA_COMPLETAR entra aca porque el subgrupo 'Venta con tarjeta' cuelga de este
      // grupo. checkItemVisibility exige el rol en CADA nivel --solo ADMIN hace bypass--, asi que
      // sin esto la mudanza desde 'Reportes y Analisis' le escondia Terminales POS justo al rol
      // que la usa todos los dias.
      visibilityRoles: [ROLES.ANALISIS_DE_CAJA, ROLES.ANALISIS_CONTABLE, ROLES.CAMBIAR_COTIZACION, ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.TESORERIA_CAJA, ROLES.VENTA_TARJETA_COMPLETAR, ROLES.CONFIGURAR_MONEDA],
      items: [
        {
          name: 'Dashboard',
          icon: 'dashboard',
          action: 'finanzas-dashboard',
          visibilityRoles: [ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ANALISIS_DE_CAJA, ROLES.ADMIN]
        },
        {
          name: 'Caja y Operativa',
          icon: 'point_of_sale',
          isExpanded: false,
          visibilityRoles: [ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.TESORERIA_CAJA, ROLES.ANALISIS_DE_CAJA, ROLES.ADMIN],
          items: [
            {
              name: 'Tesorería',
              icon: 'account_balance_wallet',
              action: 'list-caja-virtual',
              visibilityRoles: [ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.TESORERIA_CAJA, ROLES.ADMIN]
            },
            {
              name: 'Operaciones Financieras',
              icon: 'swap_horiz',
              action: 'list-operacion-financiera',
              visibilityRoles: [ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Gastos',
              icon: 'money_off',
              action: 'gastos-dashboard',
              visibilityRoles: [ROLES.ANALISIS_DE_CAJA, ROLES.ADMIN]
            },
            {
              name: 'Retiros',
              icon: 'savings',
              action: 'list-retiros',
              visibilityRoles: [ROLES.ANALISIS_DE_CAJA, ROLES.ADMIN]
            },
            {
              name: 'Control de retiros',
              icon: 'gavel',
              action: 'list-retiro-casos',
              visibilityRoles: [ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ANALISIS_DE_CAJA, ROLES.ADMIN]
            }
          ]
        },
        {
          name: 'Cuentas y Bancos',
          icon: 'account_balance',
          isExpanded: false,
          visibilityRoles: [ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN],
          items: [
            {
              name: 'Cuentas Bancarias',
              icon: 'account_balance',
              action: 'list-cuentas-bancarias',
              visibilityRoles: [ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Bancos',
              icon: 'business',
              action: 'list-bancos',
              visibilityRoles: [ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Cheques',
              icon: 'menu_book',
              action: 'cheques-dashboard',
              visibilityRoles: [ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN]
            }
          ]
        },
        {
          // Las pantallas colgaban de 'Reportes y Análisis' y ninguna es un reporte: son el ABM del
          // aparato con el que se cobra, más la conciliación de cada cobro contra su cupón.
          //
          // Se llamaba 'Venta con tarjeta'. El nombre fue cierto cuando esto era una lista de
          // cobros y dejó de serlo: hoy adentro hay terminales, sus proveedores, el formato con el
          // que se lee cada cupón y la configuración del flujo. 'Gestión de POS' nombra lo que
          // efectivamente hay --los dos tipos de formato vivos ya se llaman «maquinita» y «POS
          // web», y los proveedores son el soporte del POS-- y sigue valiendo si mañana la misma
          // maquinita cobra un QR de billetera.
          name: 'Gestión de POS',
          icon: 'credit_card',
          isExpanded: false,
          visibilityRoles: [ROLES.ADMIN, ROLES.VENTA_TARJETA_COMPLETAR],
          items: [
            // Primera por uso, no por jerarquía: es la única del grupo que abre un rol no-admin, y
            // adonde entra el que concilia todos los días. Las otras cuatro son de configuración.
            {
              name: 'Conciliación de cupones',
              icon: 'fact_check',
              action: 'conciliacion-cupones',
              visibilityRoles: [ROLES.ADMIN, ROLES.VENTA_TARJETA_COMPLETAR]
            },
            {
              name: 'Terminales POS',
              icon: 'contactless',
              action: 'list-terminal-pos',
              visibilityRoles: [ROLES.ADMIN]
            },
            {
              name: 'Formatos de terminal POS',
              icon: 'point_of_sale',
              action: 'formato-terminal-pos',
              visibilityRoles: [ROLES.ADMIN]
            },
            {
              name: 'Proveedores de servicios',
              icon: 'support_agent',
              action: 'list-proveedor-servicio',
              visibilityRoles: [ROLES.ADMIN]
            },
            {
              name: 'Configuración',
              icon: 'tune',
              action: 'configuracion-venta-tarjeta',
              visibilityRoles: [ROLES.ADMIN]
            }
            // 'Formatos de QR de POS' (tabla legacy `formato_qr_pos`) se retiró del menú el
            // 2026-09-16. Desde ese día NADA del flujo la lee --el parseo del cupón pasó a
            // `formato_terminal_pos`, el del ABM de arriba-- y dejarla accesible sólo ofrecía dos
            // pantallas para el mismo concepto, con la de abajo sin efecto sobre nada.
            //
            // El componente y la tabla siguen existiendo a propósito: borrarlos es otro PR, y
            // mientras tanto las filas son el respaldo de cómo estaba configurado cada formato.
          ]
        },
        {
          name: 'Configuración',
          icon: 'settings',
          isExpanded: false,
          visibilityRoles: [ROLES.TESORERIA_GESTIONAR, ROLES.CAMBIAR_COTIZACION, ROLES.CONFIGURAR_MONEDA, ROLES.ADMIN],
          items: [
            {
              name: 'Cotización',
              icon: 'monetization_on',
              action: 'list-cotizacion',
              visibilityRoles: [ROLES.CAMBIAR_COTIZACION, ROLES.ADMIN]
            },
            {
              name: 'Monedas',
              icon: 'paid',
              action: 'list-moneda',
              visibilityRoles: [ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Moneda por módulo',
              icon: 'currency_exchange',
              action: 'configuracion-moneda-modulo',
              visibilityRoles: [ROLES.CONFIGURAR_MONEDA, ROLES.ADMIN]
            },
            {
              name: 'Cobro en PDV',
              icon: 'point_of_sale',
              action: 'configuracion-cobro',
              visibilityRoles: [ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN]
            },
            {
              name: 'Timbrado',
              icon: 'text_snippet',
              action: 'list-timbrado',
              visibilityRoles: [ROLES.ADMIN]
            },
            {
              name: 'Documento electrónico',
              icon: 'qr_code_2',
              action: 'list-lote-de',
              visibilityRoles: [ROLES.ADMIN]
            }
          ]
        },
        {
          name: 'Reportes y Análisis',
          icon: 'analytics',
          isExpanded: false,
          // Sin VENTA_TARJETA_COMPLETAR: estaba solo por 'Terminales POS', que se mudo a 'Venta
          // con tarjeta'. Dejarlo le abriria a ese rol un grupo en el que no puede entrar a nada.
          // ANALISIS_CONTABLE y FACTURACION_*: sin ellos el grupo quedaba oculto para quien solo
          // puede entrar al resumen fiscal o a las notas.
          visibilityRoles: [ROLES.ANALISIS_DE_CAJA, ROLES.ANALISIS_CONTABLE, ROLES.FACTURACION_VER, ROLES.FACTURACION_EMITIR, ROLES.ADMIN],
          items: [
            {
              name: 'Análisis de diferencias',
              icon: 'equalizer',
              action: 'analisis-diferencias',
              visibilityRoles: [ROLES.ADMIN]
            },
            {
              name: 'Lucro por funcionario',
              icon: 'groups',
              action: 'lucro-por-funcionario',
              visibilityRoles: [ROLES.ADMIN]
            },
            {
              name: 'Lucro por producto',
              icon: 'trending_up',
              action: 'lucro-por-producto',
              visibilityRoles: [ROLES.ADMIN]
            },
            {
              name: 'Facturas',
              icon: 'receipt',
              action: 'factura-dashboard',
              visibilityRoles: [ROLES.ANALISIS_DE_CAJA, ROLES.ADMIN]
            },
            {
              name: 'Resumen fiscal de ventas',
              icon: 'request_page',
              action: 'resumen-fiscal-ventas',
              visibilityRoles: [ROLES.ANALISIS_CONTABLE, ROLES.FACTURACION_VER, ROLES.FACTURACION_EMITIR, ROLES.ADMIN]
            },
            {
              name: 'Notas de remisión',
              icon: 'local_shipping',
              action: 'list-nota-remision',
              visibilityRoles: [ROLES.FACTURACION_VER, ROLES.FACTURACION_EMITIR, ROLES.ADMIN]
            },
            {
              name: 'Notas de crédito',
              icon: 'request_quote',
              action: 'list-nota-credito',
              visibilityRoles: [ROLES.FACTURACION_VER, ROLES.FACTURACION_EMITIR, ROLES.ADMIN]
            },
            {
              name: 'Gráficos',
              icon: 'bar_chart',
              action: 'graficos',
              visibilityRoles: [ROLES.ADMIN]
            }
          ]
        },
        {
          name: 'Maletines',
          icon: 'work',
          action: 'list-maletin',
          visibilityRoles: [ROLES.ADMIN]
        }
      ]
    },
    {
      name: 'Productos',
      icon: 'inventory_2',
      isExpanded: false,
      requiresServerMode: false,
      visibilityRoles: [ROLES.VER_PRODUCTOS, ROLES.EDITAR_PRODUCTOS, ROLES.CREAR_PRECIOS, ROLES.EDITAR_PRECIOS, ROLES.VER_PRECIO_COSTO],
      items: [
        {
          name: 'Productos',
          icon: 'category',
          action: 'list-producto',
          visibilityRoles: [ROLES.VER_PRODUCTOS, ROLES.ADMIN]
        },
        {
          name: 'Stock por lotes',
          icon: 'inventory',
          action: 'list-stock-lote',
          visibilityRoles: [ROLES.VER_PRODUCTOS, ROLES.ADMIN]
        },
        {
          name: 'Buscar lote',
          icon: 'manage_search',
          action: 'buscar-lote',
          visibilityRoles: [ROLES.ADMIN, ROLES.ANALISIS_DE_CAJA, ROLES.ANALISIS_DE_VENTA]
        },
        {
          name: 'Productos rechazados',
          icon: 'block',
          action: 'list-producto-rechazado',
          visibilityRoles: [ROLES.VER_PRODUCTOS, ROLES.ADMIN]
        },
        {
          name: 'Promociones',
          icon: 'local_offer',
          action: 'list-precio-especial',
          visibilityRoles: [ROLES.ADMIN, ROLES.CREAR_PRECIOS, ROLES.EDITAR_PRECIOS]
        },
        {
          name: 'Combos',
          icon: 'redeem',
          action: 'list-combo',
          visibilityRoles: [ROLES.ADMIN, ROLES.VER_PRODUCTOS, ROLES.EDITAR_PRODUCTOS]
        },
        {
          name: 'Sorteos',
          icon: 'confirmation_number',
          action: 'list-sorteo',
          visibilityRoles: [ROLES.ADMIN, ROLES.CREAR_PRECIOS, ROLES.EDITAR_PRECIOS]
        }
      ]
    },
    {
      name: 'Bienes',
      icon: 'forest',
      isExpanded: false,
      requiresServerMode: false,
      visibilityRoles: [ROLES.ADMIN],
      items: [
        {
          name: 'Bien',
          icon: 'check_circle',
          action: 'bienes-dashboard',
          visibilityRoles: [ROLES.ADMIN]
        },
        {
          name: 'Vehículos',
          icon: 'directions_car',
          isExpanded: false,
          visibilityRoles: [ROLES.ADMIN],
          items: [
            {
              name: 'Vehículo',
              icon: 'commute',
              action: 'list-vehiculo',
              visibilityRoles: [ROLES.ADMIN]
            }
          ]
        }
      ]
    },
    {
      name: 'Administración',
      icon: 'admin_panel_settings',
      isExpanded: false,
      requiresServerMode: false,
      visibilityRoles: [ROLES.VER_PERSONAS, ROLES.EDITAR_PERSONAS, ROLES.VER_USUARIOS, ROLES.EDITAR_USUARIOS, ROLES.VER_FUNCIONARIOS, ROLES.CREAR_FUNCIONARIOS, ROLES.GRUPOS_CONVENIO],
      items: [
        {
          name: 'Clientes',
          icon: 'person',
          action: 'clientes-dashboard',
          visibilityRoles: [ROLES.VER_PERSONAS]
        },
        {
          name: 'Grupos de convenio',
          icon: 'groups',
          action: 'grupos-convenio',
          visibilityRoles: [ROLES.VER_PERSONAS, ROLES.GRUPOS_CONVENIO]
        },
        {
          name: 'Usuarios',
          icon: 'manage_accounts',
          action: 'list-usuario',
          visibilityRoles: [ROLES.VER_USUARIOS]
        },
        {
          name: 'Personas',
          icon: 'badge',
          action: 'list-persona',
          visibilityRoles: [ROLES.VER_PERSONAS]
        },
        {
          name: 'Proveedores',
          icon: 'local_shipping',
          action: 'list-proveedor'
        },
        {
          name: 'Roles',
          icon: 'admin_panel_settings',
          action: 'list-roles',
          visibilityRoles: [ROLES.SOPORTE]
        }
      ]
    },
    {
      name: 'Empresarial',
      icon: 'business',
      isExpanded: false,
      requiresServerMode: false,
      visibilityRoles: [ROLES.ADMIN],
      items: [
        {
          name: 'Sucursales',
          icon: 'store',
          action: 'list-sucursal',
          visibilityRoles: [ROLES.ADMIN]
        }
      ]
    },
    {
      name: 'Configuración',
      icon: 'settings',
      isExpanded: false,
      requiresServerMode: false,
      visibilityRoles: [ROLES.ADMIN, "CONFIGURACION", ROLES.SOPORTE],
      items: [
        {
          name: 'Impresoras',
          icon: 'print',
          action: 'impresoras',
          visibilityRoles: [ROLES.ADMIN, "CONFIGURACION"]
        },
        {
          name: 'Inteligencia artificial',
          icon: 'smart_toy',
          action: 'inteligencia-artificial',
          visibilityRoles: [ROLES.ADMIN]
        },
        {
          name: 'Replicación Lógica',
          icon: 'sync',
          action: 'logical-replication',
          visibilityRoles: [ROLES.ADMIN]
        },
        {
          name: 'Tablas de Replicación',
          icon: 'table_chart',
          action: 'replication-tables',
          visibilityRoles: [ROLES.ADMIN]
        }
      ]
    }
  ];

  constructor(
    public tabService: TabService,
    public mainService: MainService,
    private matDialog: MatDialog,
    private cargandoDialogService: CargandoDialogService,
    private electronService: ElectronService,
    private notificacionService: NotificacionSnackbarService,
    private usuarioService: UsuarioService,
    private loginDialogService: LoginDialogService,
    private navegacionMenuService: NavegacionMenuService
  ) { }

  ngOnInit(): void {
    this.updateMenuVisibility();
    this.navegacionMenuService.registrarMenu(() => this.pantallasVisibles());
    this.abrirSubscription = this.navegacionMenuService.abrir$.subscribe(action => {
      this.onItemClick(action, undefined, true);
    });
    this.authSubscription = this.mainService.authenticationSub.subscribe(isAuthenticated => {
      if (isAuthenticated) {
        this.updateMenuVisibility();
      } else {
        this.resetMenuVisibility();
      }
    });
    if (this.electronService && this.electronService.isElectron) {
      this.electronService.notificationReceived.subscribe((notification: any) => {
      });
    }
    window.addEventListener('push-path', (event: any) => {
      const path = event.detail;
      if (path) {
        setTimeout(() => {
          this.onItemClick(path, undefined, true);
        }, 500);
      }
    });
    window.addEventListener('notification-action', (event: any) => {
      const action = event.detail;
      if (action) {
        setTimeout(() => {
          this.onItemClick(action, undefined, true);
        }, 500);
      }
    });
  }

  ngOnDestroy(): void {
    if (this.authSubscription) {
      this.authSubscription.unsubscribe();
    }
    if (this.abrirSubscription) {
      this.abrirSubscription.unsubscribe();
    }
  }

  // Hojas del arbol que el usuario ve en el menu, con el mismo criterio que el template
  // (isVisible !== false en cada nivel). Las consume el buscador global.
  private pantallasVisibles(): PantallaMenu[] {
    const pantallas: PantallaMenu[] = [];
    const recorrer = (items: NavigationItem[], ruta: string[]) => {
      for (const item of items) {
        if (item.isVisible === false) {
          continue;
        }
        if ('items' in item && item.items) {
          recorrer(item.items, [...ruta, item.name]);
        } else if (item.action) {
          pantallas.push({ titulo: item.name, ruta: ruta.join(' > '), action: item.action });
        }
      }
    };
    recorrer(this.navigationItems, []);
    return pantallas;
  }
  updateMenuVisibility(): void {
    const isLocal = this.mainService.isLocal();
    const isServer = this.mainService?.isServidor;
    const userRoles = this.mainService.usuarioActual?.roles || [];

    for (const item of this.navigationItems) {
      if (item.requiresLocalMode && !isLocal) {
        item.isVisible = false;
        continue;
      }

      if (item.requiresServerMode && !isServer) {
        item.isVisible = false;
        continue;
      }
      item.isVisible = this.checkItemVisibility(item, userRoles);
      if ('items' in item && item.items) {
        for (const childItem of item.items) {
          childItem.isVisible = this.checkItemVisibility(childItem, userRoles)
            && !(childItem.requiresServerMode && !isServer);

          if ('items' in childItem && childItem.items) {
            for (const grandChild of childItem.items) {
              grandChild.isVisible = this.checkItemVisibility(grandChild, userRoles);
            }
          }
        }
      }
    }
  }
  private checkItemVisibility(item: BaseNavigationItem, userRoles: string[]): boolean {
    if (!item.visibilityRoles || item.visibilityRoles.length === 0) {
      return true;
    }
    if (userRoles.includes(ROLES.ADMIN)) {
      return true;
    }
    return userRoles.some(role => item.visibilityRoles.includes(role));
  }
  resetMenuVisibility(): void {
    const resetItemVisibility = (items: any[]) => {
      for (const item of items) {
        item.isVisible = false;
        if (item.items) {
          resetItemVisibility(item.items);
        }
      }
    };

    resetItemVisibility(this.navigationItems);
  }

  resetMenuExpansion(): void {
    const resetItemExpansion = (items: NavigationItem[]) => {
      for (const item of items) {
        if ('isExpanded' in item) {
          item.isExpanded = false;
        }
        if ('items' in item && item.items) {
          resetItemExpansion(item.items);
        }
      }
    };

    resetItemExpansion(this.navigationItems);
  }

  onSideNavClick(): void {
    if (!this.isExpanded) {
      this.toggleSidenav(true);
    }
  }

  toggleSidenav(expanded: boolean): void {
    this.isExpanded = expanded;
    this.toggleSideNav.emit(this.isExpanded);

    // Resetear el estado de expansión de todos los items cuando se cierra el menú
    if (!expanded) {
      this.resetMenuExpansion();
    }
  }

  @HostListener('document:click', ['$event'])
  handleClickOutside(event: MouseEvent): void {
    const target = event.target as HTMLElement;
    const sidenavElement = document.querySelector('.side-nav-container');

    const isHeaderInteraction = target.closest('.frc-header');
    const isNotificationsPanel = target.closest('.notifications-overlay');

    if (this.isExpanded && sidenavElement && !sidenavElement.contains(target)) {
      if (!isHeaderInteraction && !isNotificationsPanel) {
        this.toggleSidenav(false);
      }
    }
  }
  collapseSiblings(targetSection: any): void {
    const isFirstLevel = this.navigationItems.some(item => item === targetSection);
    if (isFirstLevel) {
      this.navigationItems.forEach(item => {
        if (item !== targetSection && 'isExpanded' in item) {
          item.isExpanded = false;
        }
      });
      return;
    }

    for (const parent of this.navigationItems) {
      if ('items' in parent && parent.items) {
        const isChild = parent.items.some(child => child === targetSection);
        if (isChild) {
          parent.items.forEach(child => {
            if (child !== targetSection && 'isExpanded' in child) {
              child.isExpanded = false;
            }
          });
          break;
        }
      }
    }
  }

  toggleMenuSection(section: any, event: Event): void {
    event.stopPropagation();
    if (this.isExpanded) {
      const willExpand = !section.isExpanded;
      if (willExpand) {
        this.collapseSiblings(section);
      }
      section.isExpanded = willExpand;
    } else {
      this.toggleSidenav(true);
      this.collapseSiblings(section);
      section.isExpanded = true;
    }
  }

  onItemClick(action: string | undefined, event?: Event, fromNotification: boolean = false): void {
    if (event) {
      event.stopPropagation();
    }
    if (!action) {
      return;
    }
    if (!this.isExpanded && !fromNotification) {
      this.toggleSidenav(true);
      return;
    }
    switch (action) {
      case "pdv-venta-touch":
        this.openTabIfAuthorized(ROLES.VENTA_TOUCH, VentaTouchComponent, "Venta");
        break;
      case "pdv-venta-ultimas-cajas":
        if (this.mainService.usuarioActual?.roles.includes(ROLES.VENTA_TOUCH)) {
          this.matDialog.open(UltimasCajasDialogComponent, {
            width: '90%',
            height: '90%',
            disableClose: false
          });
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "list-movimiento":
        this.openTabIfAuthorized(ROLES.VER_INVENTARIO, ListMovimientoStockComponent, "Movimientos");
        break;
      case "list-inventario":
        this.openTabIfAuthorized(ROLES.VER_INVENTARIO, InventarioDashboardComponent, "Inventario");
        break;
      case "list-caja":
        this.openTabIfAuthorized(ROLES.ANALISIS_DE_CAJA, ListCajaComponent, "Cajas");
        break;
      case "generic-list-venta":
        if (this.hasAnyRole([ROLES.ANALISIS_DE_CAJA, ROLES.ANALISIS_DE_VENTA])) {
          this.tabService.addTab(new Tab(GenericListVentaComponent, "Ventas", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "finanzas-dashboard":
        if (this.hasAnyRole([ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ANALISIS_DE_CAJA, ROLES.ADMIN])) {
          this.tabService.addTab(new Tab(FinancieroDashboardComponent, "Financiero", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      // Pestaña con los dos topes del cobro (aumento y descuento).
      case "configuracion-cobro":
        if (this.hasAnyRole([ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN])) {
          this.tabService.addTab(new Tab(ConfiguracionCobroComponent, "Cobro en PDV", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "configuracion-moneda-modulo":
        this.openTabIfAuthorized(ROLES.CONFIGURAR_MONEDA, ConfiguracionMonedaModuloComponent, "Moneda por módulo");
        break;
      case "list-moneda":
        if (this.hasAnyRole([ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN])) {
          this.tabService.addTab(new Tab(MonedaComponent, "Monedas", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "list-gastos":
        this.openTabIfAuthorized(ROLES.ANALISIS_DE_CAJA, ListGastosComponent, "Gastos");
        break;
      case "gastos-dashboard":
        this.openTabIfAuthorized(ROLES.ANALISIS_DE_CAJA, GastosDashboardComponent, "Principal Gastos");
        break;
      case "list-pagos":
        // this.openTabIfAuthorized(ROLES.ANALISIS_DE_CAJA, ListSolicitudPagoComponent, "Lista de solicitudes de pago");
        break;
      case "list-retiro-casos":
        if (this.hasAnyRole([ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ANALISIS_DE_CAJA, ROLES.ADMIN])) {
          this.tabService.addTab(new Tab(ListRetiroCasosComponent, "Control de retiros", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "list-caja-virtual":
        if (this.hasAnyRole([ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.TESORERIA_CAJA, ROLES.ADMIN])) {
          this.tabService.addTab(new Tab(ListCajaVirtualComponent, "Tesorería", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "list-operacion-financiera":
        if (this.hasAnyRole([ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN])) {
          this.tabService.addTab(new Tab(ListOperacionFinancieraComponent, "Operaciones Financieras", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "list-cuentas-bancarias":
        if (this.hasAnyRole([ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN])) {
          this.tabService.addTab(new Tab(CuentaBancariaComponent, "Cuentas Bancarias", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "list-bancos":
        if (this.hasAnyRole([ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN])) {
          this.tabService.addTab(new Tab(BancoComponent, "Bancos", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "cheques-dashboard":
        if (this.hasAnyRole([ROLES.TESORERIA_VER, ROLES.TESORERIA_GESTIONAR, ROLES.ADMIN])) {
          this.tabService.addTab(new Tab(ChequesDashboardComponent, "Cheques", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "list-transferencias":
        this.openTabIfAuthorized(ROLES.VER_TRANSFERENCIA, TransferenciaComponent, "Transferencia");
        break;
      case "list-cotizacion":
        this.openTabIfAuthorized(ROLES.CAMBIAR_COTIZACION, CambioComponent, "Cotizaciónes");
        break;
      case "list-timbrado":
        this.openTabIfAuthorized(ROLES.ADMIN, ListTimbradoComponent, "Timbrado");
        break;
      case "list-roles":
        this.openTabIfAuthorized(ROLES.SOPORTE, ListRolesComponent, "Lista de roles");
        break;
      case "list-maletin":
        this.openTabIfAuthorized(ROLES.ADMIN, ListMaletinComponent, "Maletines");
        break;
      // Las cinco entradas de 'Gestión de POS'. Antes eran una sola --'Terminales POS'-- que
      // abría un dashboard de cuatro botones; el dashboard se eliminó y sus destinos subieron acá.
      // Un índice de cuatro botones entre el menú y la pantalla es un click que no decide nada.
      case "conciliacion-cupones":
        this.openTabIfAuthorized(ROLES.VENTA_TARJETA_COMPLETAR, ListVentaTarjetaComponent, "Conciliación de cupones");
        break;
      case "list-terminal-pos":
        this.openTabIfAuthorized(ROLES.ADMIN, ListTerminalPosComponent, "Terminales POS");
        break;
      case "formato-terminal-pos":
        this.openTabIfAuthorized(ROLES.ADMIN, FormatoTerminalPosComponent, "Formatos de terminal");
        break;
      case "list-proveedor-servicio":
        this.openTabIfAuthorized(ROLES.ADMIN, ListProveedorServicioComponent, "Proveedores de servicios");
        break;
      // Diálogo y no pestaña, como estaba en el dashboard: es una perilla, no una pantalla.
      case "configuracion-venta-tarjeta":
        if (this.hasAnyRole([ROLES.ADMIN])) {
          this.matDialog.open(ConfiguracionVentaTarjetaDialogComponent, {
            width: '560px',
            disableClose: false,
            panelClass: 'custom-dialog-container'
          });
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "delivery-dashboard":
        this.tabService.addTab(new Tab(DeliveryDashboardComponent, "Delivery Dash", null, null));
        break;
      case "lucro-por-funcionario":
        this.tabService.addTab(new Tab(LucroPorFuncionarioComponent, "Lucro por funcionario", null, null));
        break;
      case "lucro-por-producto":
        this.tabService.addTab(new Tab(LucroPorProductoComponent, "Lucro por producto", null, null));
        break;
      case "compras-dashboard":
        this.tabService.addTab(new Tab(CompraDashboardComponent, "Compras", null, null));
        break;
      case "list-solicitud-pago":
        this.tabService.addTab(new Tab(ListSolicitudPagoComponent, "Solicitud de pago", null, null));
        break;
      case "list-configuracion-rrhh":
        this.openTabIfAuthorized(ROLES.RRHH_CONFIG, PanelConfiguracionRrhhComponent, "Configuración RRHH");
        break;
      case "list-feriado":
        this.openTabIfAuthorized(ROLES.RRHH_VER, ListFeriadoComponent, "Feriados");
        break;
      case "list-penalizacion":
        this.openTabIfAuthorized(ROLES.RRHH_VER, ListPenalizacionComponent, "Penalizaciones");
        break;
      case "list-hora-extra":
        this.openTabIfAuthorized(ROLES.RRHH_VER, ListHoraExtraComponent, "Horas extra");
        break;
      case "list-justificativo":
        this.openTabIfAuthorized(ROLES.RRHH_VER, ListJustificativoComponent, "Justificativos");
        break;
      case "list-tipo-justificativo":
        this.openTabIfAuthorized(ROLES.RRHH_GESTIONAR, ListTipoJustificativoComponent, "Tipos de justificativo");
        break;
      case "list-vale":
        this.openTabIfAuthorized(ROLES.RRHH_VER, ListValeComponent, "Vales");
        break;
      case "list-motivo-vale":
        this.openTabIfAuthorized(ROLES.RRHH_GESTIONAR, ListMotivoValeComponent, "Motivos de vale");
        break;
      case "list-solicitud-funcionario":
        this.openTabIfAuthorized([ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.RRHH_APROBAR], ListSolicitudFuncionarioComponent, "Pedidos de funcionarios");
        break;
      case "list-solicitud-recuperacion":
        this.openTabIfAuthorized(ROLES.RRHH_APROBAR, ListSolicitudRecuperacionComponent, "Recuperación de contraseñas");
        break;
      case "list-cargo":
        this.openTabIfAuthorized(ROLES.RRHH_GESTIONAR, ListCargoComponent, "Cargos");
        break;
      case "list-liquidacion-concepto":
        // El backend acepta RRHH CONFIG o RRHH GESTIONAR (LiquidacionConceptoGraphQL), y
        // openTabIfAuthorized solo compara contra un rol: si abriera solo por CONFIG, el
        // item quedaria visible para GESTIONAR y le negaria la pantalla al abrirla.
        if (this.hasAnyRole([ROLES.RRHH_CONFIG, ROLES.RRHH_GESTIONAR])) {
          this.tabService.addTab(new Tab(ListLiquidacionConceptoComponent, "Conceptos de liquidación", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "list-prestamo":
        this.openTabIfAuthorized(ROLES.RRHH_VER, ListPrestamoComponent, "Préstamos");
        break;
      case "list-convenio-red":
        // Red de convenios (#746): el central exige RRHH VER/GESTIONAR o CONVENIO ADMIN para leerla.
        this.openTabIfAuthorized([ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.CONVENIO_ADMIN], ListConvenioRedComponent, "Red de convenios");
        break;
      case "list-vacacion":
        this.openTabIfAuthorized(ROLES.RRHH_VER, ListVacacionComponent, "Vacaciones");
        break;
      case "list-aguinaldo":
        this.openTabIfAuthorized(ROLES.RRHH_LIQUIDAR, ListAguinaldoComponent, "Aguinaldos");
        break;
      case "list-bono":
        this.openTabIfAuthorized(ROLES.RRHH_VER, ListBonoComponent, "Bonos");
        break;
      case "list-liquidacion":
        // Los mismos roles que muestran la entrada: con solo RRHH VER, quien liquida la veía y no entraba.
        this.openTabIfAuthorized([ROLES.RRHH_VER, ROLES.RRHH_LIQUIDAR, ROLES.RRHH_SUCURSAL], ListLiquidacionComponent, "Liquidaciones");
        break;
      case "legajo-funcionario":
        this.openTabIfAuthorized(ROLES.RRHH_VER, LegajoFuncionarioComponent, "Legajo funcionario");
        break;
      case "list-funcionarios":
        // Los mismos roles que muestran la entrada (la lista no pide rol en el central).
        this.openTabIfAuthorized([ROLES.VER_FUNCIONARIOS, ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR], ListFuncioarioComponent, "Funcionarios");
        break;
      case "solicitudes-funcionarios":
        this.openTabIfAuthorized([ROLES.VER_FUNCIONARIOS, ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR], ListPreRegistroFuncionarioComponent, "Solicitudes de funcionarios");
        break;
      case "manual-rrhh":
        if (this.hasAnyRole([ROLES.RRHH_VER, ROLES.RRHH_GESTIONAR, ROLES.RRHH_LIQUIDAR, ROLES.RRHH_CONFIG, ROLES.ADMIN])) {
          this.tabService.addTab(new Tab(ManualRrhhComponent, "Manual de uso RRHH", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "dashboard-rrhh":
        this.openTabIfAuthorized(ROLES.RRHH_VER, DashboardRrhhComponent, "Dashboard RRHH");
        break;
      case "historial-marcaciones":
        this.openTabIfAuthorized(ROLES.RRHH_VER, ListMarcacionComponent, "Historial de marcaciones");
        break;
      case "list-retiros":
        this.openTabIfAuthorized(ROLES.ANALISIS_DE_CAJA, ListRetiroComponent, "Lista de retiros");
        break;
      case "list-nota-credito":
        this.openTabIfAuthorized([ROLES.FACTURACION_VER, ROLES.FACTURACION_EMITIR], ListNotaCreditoComponent, "Notas de crédito");
        break;
      case "list-nota-remision":
        this.openTabIfAuthorized([ROLES.FACTURACION_VER, ROLES.FACTURACION_EMITIR], ListNotaRemisionComponent, "Notas de remisión");
        break;
      case "factura-dashboard":
        this.openTabIfAuthorized(ROLES.ANALISIS_DE_CAJA, FacturaLegalDashboard, "Factura dashboard");
        break;
      case "resumen-fiscal-ventas":
        this.openTabIfAuthorized(
          [ROLES.ANALISIS_CONTABLE, ROLES.FACTURACION_VER, ROLES.FACTURACION_EMITIR],
          ResumenFiscalVentasComponent,
          "Resumen fiscal de ventas"
        );
        break;
      case "analisis-diferencias":
        this.openTabIfAuthorized(ROLES.ADMIN, AnalisisDiferenciaComponent, "Análisis de diferencias");
        break;
      case "list-lote-de":
        this.openTabIfAuthorized(ROLES.ADMIN, ListLoteDeComponent, "Lotes DE");
        break;
      case "list-sucursal":
        this.openTabIfAuthorized(ROLES.ADMIN, ListSucursalComponent, "Lista de sucursales");
        break;
      case "list-persona":
        this.openTabIfAuthorized(ROLES.VER_PERSONAS, ListPersonaComponent, "Personas");
        break;
      case "list-usuario":
        if (this.mainService.usuarioActual?.roles.includes(ROLES.VER_USUARIOS)
          || this.mainService.usuarioActual?.roles.includes(ROLES.ADMIN)) {
          this.tabService.addTab(new Tab(ListUsuarioComponent, "Usuarios", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "grupos-convenio":
        if (this.mainService.usuarioActual?.roles.includes(ROLES.GRUPOS_CONVENIO)
          || this.mainService.usuarioActual?.roles.includes(ROLES.VER_PERSONAS)
          || this.mainService.usuarioActual?.roles.includes(ROLES.ADMIN)) {
          this.tabService.addTab(new Tab(ListGrupoConvenioComponent, "Grupos de convenio", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "clientes-dashboard":
        if (this.mainService.usuarioActual?.roles.includes(ROLES.VER_USUARIOS)
          || this.mainService.usuarioActual?.roles.includes(ROLES.ADMIN)) {
          this.tabService.addTab(new Tab(ListClientesComponent, "Lista de clientes", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "list-producto":
        if (this.mainService.usuarioActual?.roles.includes(ROLES.VER_PRODUCTOS)
          || this.mainService.usuarioActual?.roles.includes(ROLES.ADMIN)) {
          this.tabService.addTab(new Tab(ListProductoComponent, "Lista de productos", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "pendientes-lote": {
        const roles = this.mainService.usuarioActual?.roles || [];
        if (roles.includes(ROLES.ADMIN) || roles.includes(ROLES.VER_PRODUCTOS) || roles.includes(ROLES.EDITAR_PRODUCTOS)) {
          this.tabService.addTab(new Tab(PendientesLoteComponent, "Pendientes de lote", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      }
      case "buscar-lote": {
        const roles = this.mainService.usuarioActual?.roles || [];
        if (roles.includes(ROLES.ADMIN) || (roles.includes(ROLES.VER_PRODUCTOS)
          && (roles.includes(ROLES.ANALISIS_DE_CAJA) || roles.includes(ROLES.ANALISIS_DE_VENTA)))) {
          this.tabService.addTab(new Tab(BuscarLoteComponent, "Buscar lote", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      }
      case "list-stock-lote":
        if (this.mainService.usuarioActual?.roles.includes(ROLES.VER_PRODUCTOS)
          || this.mainService.usuarioActual?.roles.includes(ROLES.ADMIN)) {
          this.tabService.addTab(new Tab(ListStockLoteComponent, "Stock por lotes", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "list-producto-rechazado":
        if (this.mainService.usuarioActual?.roles.includes(ROLES.VER_PRODUCTOS)
          || this.mainService.usuarioActual?.roles.includes(ROLES.ADMIN)) {
          this.tabService.addTab(new Tab(ListProductoRechazadoComponent, "Productos rechazados", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "list-combo":
        this.openTabIfAuthorized([ROLES.VER_PRODUCTOS, ROLES.EDITAR_PRODUCTOS], ListComboComponent, "Combos");
        break;
      case "list-precio-especial":
        this.openTabIfAuthorized([ROLES.CREAR_PRECIOS, ROLES.EDITAR_PRECIOS], ListPrecioEspecialComponent, "Promociones");
        break;
      case "list-sorteo":
        this.openTabIfAuthorized([ROLES.CREAR_PRECIOS, ROLES.EDITAR_PRECIOS], ListSorteoComponent, "Sorteos");
        break;
      case "funcionario-dashboard":
        this.openTabIfAuthorized(ROLES.VER_FUNCIONARIOS, FuncionarioDashboardComponent, "Gestión de funcionarios");
        break;
      case "list-proveedor":
        this.tabService.addTab(new Tab(ListProveedorComponent, "Proveedores", null, null));
        break;
      case "impresoras":
        if (this.mainService.usuarioActual?.roles.includes(ROLES.ADMIN)
          || this.mainService.usuarioActual?.roles.includes("CONFIGURACION")) {
          this.tabService.addTab(new Tab(ListImpresorasComponent, "Impresoras", null, null));
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opción.');
        }
        break;
      case "inteligencia-artificial":
        this.openTabIfAuthorized(ROLES.ADMIN, InteligenciaArtificialComponent, "Inteligencia artificial");
        break;
      case "logical-replication":
        this.openTabIfAuthorized(ROLES.ADMIN, ListReplicationComponent, "Replicación Lógica");
        break;
      case "replication-tables":
        this.openTabIfAuthorized(ROLES.ADMIN, ListReplicationTablesComponent, "Tablas de Replicación");
        break;
      case "observacion-cajas":
        this.openTabIfAuthorized(ROLES.ADMIN, MainCajaObservacionComponent, "Observación de Cajas");
        break;
      case "observacion-ventas":
        this.openTabIfAuthorized(ROLES.ADMIN, MainVentaObservacionComponent, "Observación de Ventas");
        break;
      case "modificaciones":
        if (this.mainService.usuarioActual?.roles.includes(ROLES.ADMIN)) {
          this.openTabIfAuthorized(ROLES.ADMIN, ModificacionesComponent, "Modificaciones");
        } else {
          this.notificacionService.openWarn('No tenés acceso a esta opcion.');
        }
        break;
      case "graficos":
        this.openTabIfAuthorized(ROLES.ADMIN, GraficosComponent, "Gráficos");
        break;
      case "list-vehiculo":
        this.openTabIfAuthorized(ROLES.ADMIN, VehiculosDashboardComponent, "Vehículos");
        break;
      case "bienes-dashboard":
        this.openTabIfAuthorized(ROLES.ADMIN, BienesDashboardComponent, "Bien");
        break;
      case "marcar-horario":
        this.tabService.addTab(new Tab(MarcarHorarioComponent, "Marcar horario", null, null));
        break;
      case "devoluciones":
        this.openTabIfAuthorized(ROLES.VER_TRANSFERENCIA, DevolucionComponent, "Devoluciones");
        break;
    }
  }
  /** `role` acepta una lista cuando la pantalla la habilita más de un rol (ej. ver o emitir). */
  private openTabIfAuthorized(role: string | string[], component: any, title: string): void {
    const roles = Array.isArray(role) ? role : [role];
    if (roles.some(r => this.mainService.usuarioActual?.roles.includes(r))
        || this.mainService.usuarioActual?.roles.includes(ROLES.ADMIN)) {
      this.tabService.addTab(new Tab(component, title, null, null));
    } else {
      this.notificacionService.openWarn('No tenés acceso a esta opción.');
    }
  }

  private hasAnyRole(roleList: string[]): boolean {
    if (!this.mainService.usuarioActual?.roles) return false;
    if (this.mainService.usuarioActual.roles.includes(ROLES.ADMIN)) return true;
    return roleList.some(role => this.mainService.usuarioActual.roles.includes(role));
  }

  async onLogout() {
    let inicioSesion = new InicioSesion();
    Object.assign(inicioSesion, this.mainService.usuarioActual.inicioSesion);
    inicioSesion.horaFin = new Date();
    if (inicioSesion != null && inicioSesion?.sucursal != null) {
      await new Promise((resolve, rejects) => {
        this.usuarioService
          .onSaveInicioSesion(inicioSesion.toInput())
          .subscribe({
            next: (res) => resolve(res),
            // Un cierre rechazado (ej. sesion con sucursal invalida) no debe
            // colgar el logout: onSave ya mostro el error.
            error: () => resolve(null),
          });
      });
    }
    this.mainService.logout();
    this.tabService.removeAllTabs();
    this.toggleSidenav(false);
    this.loginDialogService.openLoginDialog();
  }

  onLogin() {
    this.electronService.relaunch();
  }

  onReiniciar() {
    this.electronService.relaunch();
  }
  isItemVisible(item: any): boolean {
    return item.isVisible !== false;
  }
  hasChildren(item: NavigationItem): boolean {
    return 'items' in item && !!item.items && item.items.length > 0;
  }
  getAction(item: NavigationItem): string | undefined {
    return 'action' in item ? item.action : undefined;
  }
}
