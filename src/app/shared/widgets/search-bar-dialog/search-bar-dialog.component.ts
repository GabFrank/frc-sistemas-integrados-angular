import { SearchBarService, SearchData, SearchDataResult } from './search-bar.service';
import { FormControl } from '@angular/forms';
import { Component, ElementRef, Injector, OnInit } from '@angular/core';
import { MainService } from '../../../main.service';
import { NotificacionSnackbarService } from '../../../notificacion-snackbar.service';
import { MatDialogRef } from '@angular/material/dialog';
import { ROLES } from '../../../modules/personas/roles/roles.enum';
import { UntilDestroy, untilDestroyed } from '@ngneat/until-destroy';
import { BuscadorTextoService } from '../../services/buscador-texto.service';
import { filter, tap } from 'rxjs/operators';
import { switchMapSinCortar } from '../../../commons/core/utils/rxjsUtils';

@UntilDestroy()
@Component({
  selector: 'app-search-bar-dialog',
  templateUrl: './search-bar-dialog.component.html',
  styleUrls: ['./search-bar-dialog.component.scss']
})
export class SearchBarDialogComponent implements OnInit {

  buscarControl = new FormControl('')
  searchDataList: SearchDataResult;
  // Fila resaltada con las flechas, sobre [...componentes, ...productos]; -1 = ninguna
  activo = -1;
  cantidadMenu = 0;
  private mainService: MainService;

  constructor(
    private searchBarService: SearchBarService,
    private matDialogRef: MatDialogRef<SearchBarDialogComponent>,
    private injector: Injector,
    private notificacionService: NotificacionSnackbarService,
    private buscadorTextoService: BuscadorTextoService,
    private elementRef: ElementRef<HTMLElement>
  ) {}

  ngOnInit(): void {
    this.mainService = this.injector.get(MainService);

    this.buscadorTextoService
      .observarTexto(this.buscarControl, () => false)
      .pipe(
        tap(() => this.actualizarMenu()),
        filter(() => !!this.buscarControl.value?.trim()),
        // Si una búsqueda falla, el buscador sigue escuchando lo que se tipea (#390).
        switchMapSinCortar(() =>
          this.searchBarService.onSearch(this.buscarControl.value ?? '')
        ),
        untilDestroyed(this)
      )
      .subscribe((result) => {
        this.searchDataList = {
          componentes: this.componentesPermitidos(this.buscarControl.value ?? ''),
          productos: result.productos ?? [],
        };
        this.cantidadMenu = this.searchDataList.componentes.length;
        // Los productos nuevos reemplazan a los de la búsqueda anterior: un índice sobre ellos ya no vale
        if (this.activo >= this.cantidadMenu) {
          this.activo = -1;
        }
      });

    this.buscarControl.valueChanges
      .pipe(untilDestroyed(this))
      .subscribe((texto) => {
        this.activo = -1;
        if (!texto?.trim()) {
          this.searchDataList = { componentes: [], productos: [] };
          this.cantidadMenu = 0;
        } else {
          this.actualizarMenu();
        }
      });
  }

  private actualizarMenu(): void {
    const texto = this.buscarControl.value ?? '';
    const componentes = this.componentesPermitidos(texto);
    this.searchDataList = {
      componentes,
      productos: this.searchDataList?.productos ?? [],
    };
    this.cantidadMenu = componentes.length;
  }

  onKeydown(event: KeyboardEvent): void {
    const items = [
      ...(this.searchDataList?.componentes ?? []),
      ...(this.searchDataList?.productos ?? []),
    ];
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (items.length === 0) return;
      this.activo = event.key === 'ArrowDown'
        ? Math.min(this.activo + 1, items.length - 1)
        : Math.max(this.activo - 1, 0);
      setTimeout(() =>
        this.elementRef.nativeElement.querySelector('.activo')?.scrollIntoView({ block: 'nearest' })
      );
    } else if (event.key === 'Enter') {
      // repeat: un Enter sostenido abriría la pestaña dos veces; isComposing: IME
      if (event.repeat || event.isComposing) return;
      const item = items[this.activo];
      if (!item) return;
      event.preventDefault();
      this.onClick(item);
    }
  }

  // No ofrecer lo que el usuario no puede abrir
  private componentesPermitidos(texto: string): SearchData[] {
    return this.searchBarService
      .filtrarComponentes(texto)
      .filter((item) => this.hasPermissionToAccess(item));
  }

  hasPermissionToAccess(item: SearchData): boolean {
    // Las pantallas del menu ya llegan filtradas por visibilidad, y el menu vuelve a validar
    // el rol al abrirlas.
    if (item.action) {
      return true;
    }

    const userRoles = this.mainService.usuarioActual?.roles || [];
    
    // Si el usuario es ADMIN, puede acceder a todo
    if (userRoles.includes(ROLES.ADMIN)) {
      return true;
    }
    
    if (item.visibilityRoles && item.visibilityRoles.length > 0) {
      return userRoles.some(role => item.visibilityRoles.includes(role));
    }
    
    // Mantener compatibilidad con la propiedad role legacy
    if (item.role) {
      return userRoles.includes(item.role);
    }
    
    // Si no tiene roles especificados, denegar acceso por defecto (seguridad)
    return false;
  }

  onClick(item: SearchData) {
    if (this.hasPermissionToAccess(item)) {
      this.searchBarService.openTab(item)
      this.matDialogRef.close()
    } else {
      this.notificacionService.openWarn('Ups! No tienes el permiso para acceder.')
    }
  }

}
