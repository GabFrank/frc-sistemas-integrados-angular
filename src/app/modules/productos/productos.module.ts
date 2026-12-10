import { ReasignarLoteDialogComponent } from './producto/reasignar-lote-dialog/reasignar-lote-dialog.component';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FlexLayoutModule } from 'ngx-flexible-layout';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { ProductoComponent } from './producto/edit-producto/producto.component';
import { ListProductoComponent } from './producto/list-producto/list-producto.component';
import { PdvSearchProductoDialogComponent } from './producto/pdv-search-producto-dialog/pdv-search-producto-dialog.component';
import { AddFamiliaDialogComponent } from './familia/add-familia-dialog/add-familia-dialog.component';
import { AddSubfamiliaDialogComponent } from './sub-familia/add-subfamilia-dialog/add-subfamilia-dialog.component';
import { MaterialModule } from '../../commons/core/material.module';
import { SharedModule } from '../../shared/shared.module';
import { AdicionarPresentacionComponent } from './presentacion/adicionar-presentacion/adicionar-presentacion.component';
import { AdicionarCodigoDialogComponent } from './codigo/adicionar-codigo-dialog/adicionar-codigo-dialog.component';
import { AdicionarPrecioDialogComponent } from './precio-por-sucursal/adicionar-precio-dialog/adicionar-precio-dialog.component';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { PrintLabelDialogComponent } from './producto/list-producto/print-label-dialog/print-label-dialog.component';
import { AjustarStockDialogComponent } from './producto/ajustar-stock-dialog/ajustar-stock-dialog.component';
import { AjustarStockLoteDialogComponent } from './producto/ajustar-stock-lote-dialog/ajustar-stock-lote-dialog.component';
import { AjustarCostoDialogComponent } from './producto/ajustar-costo-dialog/ajustar-costo-dialog.component';
import { GestionProveedoresProductoDialogComponent } from './producto/gestion-proveedores-producto-dialog/gestion-proveedores-producto-dialog.component';
import { GestionProductosProveedorDialogComponent } from './producto-proveedor/gestion-productos-proveedor-dialog/gestion-productos-proveedor-dialog.component';
import { ConteoRapidoLotesDialogComponent } from './producto/conteo-rapido-lotes-dialog/conteo-rapido-lotes-dialog.component';
import { LotesProductoDialogComponent } from './producto/lotes-producto-dialog/lotes-producto-dialog.component';
import { PrecioEspecialDialogComponent } from './precio-especial/precio-especial-dialog/precio-especial-dialog.component';
import { PrecioClienteDialogComponent } from './precio-cliente/precio-cliente-dialog/precio-cliente-dialog.component';
import { ListComboComponent } from './combo/list-combo/list-combo.component';
import { ComboDialogComponent } from './combo/combo-dialog/combo-dialog.component';
import { ComboVentasDialogComponent } from './combo/combo-ventas-dialog/combo-ventas-dialog.component';
import { ListPrecioEspecialComponent } from './precio-especial/list-precio-especial/list-precio-especial.component';
import { SugerenciasImagenPanelComponent } from './presentacion/sugerencias-imagen-panel/sugerencias-imagen-panel.component';



@NgModule({
  declarations: [
    ListProductoComponent,
    ProductoComponent,
    PdvSearchProductoDialogComponent,
    AddFamiliaDialogComponent,
    AddSubfamiliaDialogComponent,
    AdicionarPresentacionComponent,
    AdicionarCodigoDialogComponent,
    AdicionarPrecioDialogComponent,
    PrintLabelDialogComponent,
    AjustarStockDialogComponent,
    AjustarStockLoteDialogComponent,
    AjustarCostoDialogComponent,
    GestionProveedoresProductoDialogComponent,
    GestionProductosProveedorDialogComponent,
    LotesProductoDialogComponent,
    ConteoRapidoLotesDialogComponent,
    ReasignarLoteDialogComponent,
    PrecioEspecialDialogComponent,
    PrecioClienteDialogComponent,
    ListPrecioEspecialComponent,
    ListComboComponent,
    ComboDialogComponent,
    ComboVentasDialogComponent,
    SugerenciasImagenPanelComponent
  ],
  imports: [
    CommonModule,
    FlexLayoutModule,
    ReactiveFormsModule,
    FormsModule,
    MaterialModule,
    SharedModule
  ],
  providers: [
    { provide: MAT_DIALOG_DATA, useValue: {} },
    { provide: MatDialogRef, useValue: {} }
  ],
  exports: [
    GestionProductosProveedorDialogComponent
  ]
})
export class ProductoModule { }
