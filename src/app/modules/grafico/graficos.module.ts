import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule } from '@angular/forms';
import { GraficosComponent } from './graficos/graficos.component';
import { MaterialModule } from '../../commons/core/material.module';
import { SharedModule } from '../../shared/shared.module';
import { NgxEchartsModule } from 'ngx-echarts';
import { GraficosRoutingModule } from './graficos-routing.module';
import { ProductoModule } from '../productos/productos.module';

import { VentaFuncionarioComponent } from './venta-funcionario/venta-funcionario.component';
import { FormaPagoComponent } from './forma-pago/forma-pago.component';
import { ProductoVendidoComponent } from './producto-vendido/producto-vendido.component';
import { AnalisisProductoComponent } from './analisis-producto/analisis-producto.component';
import { VentasDiasComponent } from './ventas-dias/ventas-dias.component';
import { GastoCategoriaComponent } from './gasto-categoria/gasto-categoria.component';
import { IngresoGastoComponent } from './ingreso-gasto/ingreso-gasto.component';
import { VentaSucursalComponent } from './venta-sucursal/venta-sucursal.component';
import { DeliverySucursalComponent } from './delivery-sucursal/delivery-sucursal.component';
import { VentaCiudadComponent } from './venta-ciudad/venta-ciudad.component';
import { VentaMesComponent } from './venta-mes/venta-mes.component';
import { EvolucionCostoComponent } from './evolucion-costo/evolucion-costo.component';
import { RankingInflacionComponent } from './ranking-inflacion/ranking-inflacion.component';
import { ConvenioSucursalComponent } from './convenio-sucursal/convenio-sucursal.component';
import { ComprasProveedorComponent } from './compras-proveedor/compras-proveedor.component';

export function loadEcharts() {
    return import('echarts/core').then(echarts => {
        return Promise.all([
            import('echarts/charts'),
            import('echarts/components'),
            import('echarts/renderers')
        ]).then(([charts, components, renderers]) => {
            echarts.use([
                components.TitleComponent,
                components.TooltipComponent,
                components.GridComponent,
                components.LegendComponent,
                charts.PieChart,
                charts.BarChart,
                charts.LineChart,
                renderers.CanvasRenderer
            ]);
            return echarts;
        });
    });
}

@NgModule({
    declarations: [
        GraficosComponent,
        VentaFuncionarioComponent,
        FormaPagoComponent,
        ProductoVendidoComponent,
        AnalisisProductoComponent,
        VentasDiasComponent,
        GastoCategoriaComponent,
        IngresoGastoComponent,
        VentaSucursalComponent,
        DeliverySucursalComponent,
        VentaCiudadComponent,
        VentaMesComponent,
        EvolucionCostoComponent,
        RankingInflacionComponent,
        ConvenioSucursalComponent,
        ComprasProveedorComponent,
    ],
    imports: [
        CommonModule,
        ReactiveFormsModule,
        MaterialModule,
        SharedModule,
        ProductoModule,
        GraficosRoutingModule,
        NgxEchartsModule.forRoot({
            echarts: loadEcharts
        })
    ]
})
export class GraficosModule { }
