import { Component, OnInit, ViewEncapsulation, OnDestroy, ViewChild, ChangeDetectorRef, AfterViewInit, NgZone } from "@angular/core";
import { MatDrawerContainer } from "@angular/material/sidenav";
import { Router } from "@angular/router";
import { TabService } from "../tab/tab.service";
import { Tab } from "../tab/tab.model";
import { MatDialog } from "@angular/material/dialog";
import { MatTabGroup } from "@angular/material/tabs";
import { CloseTabPopupComponent } from "./close-tab-popup.component";
import { WindowInfoService } from "../../shared/services/window-info.service";
import { MainService } from "../../main.service";
import { ROLES } from "../../modules/personas/roles/roles.enum";

import {
  MarcarNotificacionLeidaGQL
} from "../../modules/notificaciones/graphql/notificacionMutations.gql";
import { NotificacionesTableroService } from "../../modules/notificaciones/services/notificaciones-tablero.service";
import { UntilDestroy, untilDestroyed } from "@ngneat/until-destroy";
import { NotificacionPersonalizadaComponent } from "../../modules/notificaciones/components/notificacion-personalizada/notificacion-personalizada.component";
import { FormControl, FormGroup } from "@angular/forms";
import { timer } from "rxjs";
import { NotificacionSnackbarService } from "../../notificacion-snackbar.service";
import { avisoTrasMutacion, RECARGA_TRAS_CORTE_MS } from "../../commons/core/utils/graphqlErrorUtils";
import { NOVEDADES } from "../../shared/novedades/novedades.data";
import { Novedades } from "../../shared/novedades/novedades.model";
import { NovedadesDialogComponent } from "../../shared/novedades/novedades-dialog.component";
import { electronBridge } from "../../commons/core/electron/electron-bridge";

@UntilDestroy()
@Component({
  selector: "app-default",
  templateUrl: "./default.component.html",
  styleUrls: ["./default.component.scss"],
  encapsulation: ViewEncapsulation.None,
})
export class DefaultComponent implements OnInit, OnDestroy, AfterViewInit {

  @ViewChild(MatTabGroup) matTabGroup: MatTabGroup;
  @ViewChild("drawerContainer") drawerContainer: MatDrawerContainer;

  readonly sidenavCollapsedWidth = 60;
  readonly sidenavExpandedWidth = 250;
  private readonly sidenavTransitionMs = 300;

  sideBarOpen = false;
  notificationsOpen = false;
  /** «Crear Notificación»: el central solo deja enviarla a un administrador. */
  esAdmin = false;
  /** Notas de la versión instalada (las mete release.yml en beta/stable); null en alpha y dev. */
  novedades: Novedades | null = NOVEDADES;
  private dejarDeEscucharNovedades: (() => void) | undefined;

  tabs = new Array<Tab>();

  fechaFormGroup: FormGroup;
  fechaInicioControl: FormControl<Date | null>;
  fechaFinControl: FormControl<Date | null>;
  today: Date;

  selectedTab: number;
  onTabClose: false;
  closeTab?: false;
  res = true;

  constructor(
    private tabService: TabService,
    public dialog: MatDialog,
    public windowInfo: WindowInfoService,
    private mainService: MainService,
    private cdr: ChangeDetectorRef,
    private marcarNotificacionLeidaGQL: MarcarNotificacionLeidaGQL,
    private notificacionesTableroService: NotificacionesTableroService,
    private notificacionService: NotificacionSnackbarService,
    private router: Router,
    private ngZone: NgZone
  ) {
    this.today = new Date();
    this.today.setHours(23, 59, 59, 999);

    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    ayer.setHours(0, 0, 0, 0);

    const hoy = new Date();
    hoy.setHours(23, 59, 59, 999);

    this.fechaInicioControl = new FormControl<Date | null>(ayer);
    this.fechaFinControl = new FormControl<Date | null>(hoy);

    this.fechaFormGroup = new FormGroup({
      inicio: this.fechaInicioControl,
      fin: this.fechaFinControl
    });
  }
  /**
   * Una vez por versión y por usuario en esta PC. Se marca vista al abrir, no al cerrar:
   * authenticationSub emite varias veces por sesión y si no se apilarían diálogos.
   */
  private mostrarNovedades(): void {
    const id = this.mainService.usuarioActual?.id;
    if (!this.novedades || id == null) return;
    const clave = `novedades-vista-${id}`;
    if (localStorage.getItem(clave) === this.novedades.version) return;
    localStorage.setItem(clave, this.novedades.version);
    this.abrirNovedades();
  }

  /**
   * Menú nativo «Actualizacion → Version: X». El menú lo ve cualquiera (no conoce la sesión):
   * el rol se decide acá. A un ADMIN se las abre aunque ya las haya visto.
   */
  verNovedades(): void {
    if (!this.esAdmin) {
      this.notificacionService.openWarn("SOLO LOS ADMINISTRADORES PUEDEN VER LAS NOVEDADES.");
    } else if (!this.novedades) {
      this.notificacionService.openWarn("ESTA VERSIÓN NO TIENE NOVEDADES PARA MOSTRAR.");
    } else {
      this.abrirNovedades();
    }
  }

  private abrirNovedades(): void {
    this.dialog.open(NovedadesDialogComponent, {
      data: this.novedades,
      width: "760px",
      maxWidth: "95vw",
      autoFocus: false,
    });
  }

  crearNotificacion(): void {
    const dialogRef = this.dialog.open(NotificacionPersonalizadaComponent, {
      width: '800px',
      maxWidth: '95vw',
      autoFocus: false,
      restoreFocus: true,
      panelClass: 'notificacion-dialog-panel'
    });

    dialogRef
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((result) => {
        if (result) {
          console.log('Notificación a enviar:', result);
        }
      });
  }

  marcarTodasComoLeidas(): void {
    this.notificacionesTableroService.marcarTodasComoLeidas()
      .pipe(untilDestroyed(this))
      .subscribe({
        next: (res) => {
          // El central atrapa la excepción y devuelve false: antes quedaba en silencio (#501)
          if (res === false) {
            this.notificacionService.openWarn("No se pudieron marcar las notificaciones como leídas.");
          }
        },
        // Sin respuesta pudo aplicarse: se avisa (el corte por tiempo ya lo avisó el link) y se refresca después
        error: (e) => {
          const aviso = avisoTrasMutacion(e, "se marcaron como leídas");
          if (aviso != null) {
            this.notificacionService.openWarn(aviso, 8);
          }
          timer(RECARGA_TRAS_CORTE_MS).pipe(untilDestroyed(this)).subscribe(() => {
            this.notificacionesTableroService.refrescarTodas();
            this.notificacionesTableroService.actualizarConteo();
          });
        },
      });
  }



  ngAfterViewInit(): void {
    this.updateDrawerLayout();
  }

  ngOnInit(): void {
    // El IPC de Electron llega fuera de la zona de Angular: sin run() el diálogo no se dibuja.
    this.dejarDeEscucharNovedades = electronBridge()?.on("open-novedades", () =>
      this.ngZone.run(() => this.verNovedades())
    );
    this.mainService.authenticationSub
      .pipe(untilDestroyed(this))
      .subscribe((res) => {
        // En cada emisión: el layout vive antes del login y entre sesiones de distintos usuarios.
        this.esAdmin = !!res && this.mainService.tieneAlgunRol([ROLES.ADMIN]);
        if (this.esAdmin) this.mostrarNovedades();
        if (res) {
          this.tabService.tabSub
            .pipe(untilDestroyed(this))
            .subscribe((tabs) => {
              this.tabs = tabs;
              const newIndex = tabs.findIndex((tab) => tab.active);
              this.selectedTab = newIndex;
              if (newIndex >= 0 && this.matTabGroup) {
                this.matTabGroup.selectedIndex = newIndex;
                this.cdr.detectChanges();
              } else if (newIndex >= 0) {
                setTimeout(() => {
                  if (this.matTabGroup) {
                    this.matTabGroup.selectedIndex = newIndex;
                    this.cdr.detectChanges();
                  }
                }, 0);
              }
            });
        } else {
          this.sideBarOpen = false;
          this.notificationsOpen = false;
        }
      });
  }
  tabChanged(event): void {
    this.tabService.tabChanged(event.index);
  }

  indiceCambiado(index: number): void {
    this.tabService.sincronizarActiva(index);
  }

  removeTab(index: number): void {
    this.openDialog(index);
  }

  toggleSideNav(): void {
    this.sideBarOpen = !this.sideBarOpen;
    this.onSideNavLayoutChange();
  }

  setSideNav(isExpanded: boolean): void {
    this.sideBarOpen = isExpanded;
    this.onSideNavLayoutChange();
  }

  private onSideNavLayoutChange(): void {
    this.updateDrawerLayout();
    setTimeout(() => this.updateDrawerLayout(), this.sidenavTransitionMs);
  }

  private updateDrawerLayout(): void {
    this.drawerContainer?.updateContentMargins();
    this.cdr.detectChanges();
    this.windowInfo.notifyLayoutChange();
    window.dispatchEvent(new Event("resize"));
  }



  openNotifications(): void {
    this.notificationsOpen = !this.notificationsOpen;

    if (this.notificationsOpen) {
      const tokenFcm = localStorage.getItem("pushToken");
      if (tokenFcm) {
        this.notificacionesTableroService.setTokenFcm(tokenFcm);
        this.aplicarFiltroFechas();
      }
    }
  }

  aplicarFiltroFechas(): void {
    const fechaInicio = this.fechaInicioControl.value;
    const fechaFin = this.fechaFinControl.value;

    let fechaInicioStr: string | null = null;
    let fechaFinStr: string | null = null;

    if (fechaInicio) {
      const inicio = new Date(fechaInicio);
      inicio.setHours(0, 0, 0, 0);
      fechaInicioStr = inicio.toISOString();
    }

    if (fechaFin) {
      const fin = new Date(fechaFin);
      const ahora = new Date();
      if (fin.toDateString() === ahora.toDateString()) {
        fin.setHours(23, 59, 59, 999);
      } else {
        fin.setHours(23, 59, 59, 999);
      }
      fechaFinStr = fin.toISOString();
    }

    this.notificacionesTableroService.actualizarFiltroFechas(fechaInicioStr, fechaFinStr);
  }

  limpiarFiltroFechas(): void {
    const ayer = new Date();
    ayer.setDate(ayer.getDate() - 1);
    ayer.setHours(0, 0, 0, 0);

    const hoy = new Date();
    hoy.setHours(23, 59, 59, 999);

    this.fechaInicioControl.setValue(ayer);
    this.fechaFinControl.setValue(hoy);

    this.aplicarFiltroFechas();
  }

  openDialog(index): void {
    const dialogRef = this.dialog.open(CloseTabPopupComponent, {
      width: "250px",
      autoFocus: false,
      restoreFocus: true,
      data: { res: this.res },
    });

    dialogRef
      .afterClosed()
      .pipe(untilDestroyed(this))
      .subscribe((result) => {
        if (result) {
          this.tabService.removeTab(index);
        }
      });
  }

  ngOnDestroy(): void {
    this.dejarDeEscucharNovedades?.();
  }
}