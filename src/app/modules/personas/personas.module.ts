import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FlexLayoutModule } from 'ngx-flexible-layout';
import { ListPersonaComponent } from './persona/list-persona/list-persona.component';
import { ReactiveFormsModule, FormsModule } from '@angular/forms';
import { MaterialModule } from '../../commons/core/material.module';
import { SharedModule } from '../../shared/shared.module';
import { PersonaDetalleDialogoComponent } from './persona/persona-detalle-dialogo/persona-detalle-dialogo.component';
import { AdicionarPersonaDialogComponent } from './persona/adicionar-persona-dialog/adicionar-persona-dialog.component';
import { AdicionarUsuarioDialogComponent } from './usuarios/adicionar-usuario-dialog/adicionar-usuario-dialog.component';
import { ListUsuarioComponent } from './usuarios/list-usuario/list-usuario.component';
import { EditProveedorComponent } from './proveedor/edit-proveedor/edit-proveedor.component';
import { ListProveedorComponent } from './proveedor/list-proveedor/list-proveedor.component';
import { FuncionarioWizardComponent } from './funcionarios/funcionario-wizard/funcionario-wizard.component';
import { ListFuncioarioComponent } from './funcionarios/list-funcioario/list-funcioario.component';
import { ListPreRegistroFuncionarioComponent } from './funcionarios/list-pre-registro-funcionario/list-pre-registro-funcionario.component';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { FuncionarioDashboardComponent } from './funcionarios/funcionario-dashboard/funcionario-dashboard.component';
import { AddClienteDialogComponent } from './clientes/add-cliente-dialog/add-cliente-dialog.component';
import { AdicionarProveedorDialogComponent } from './proveedor/adicionar-proveedor-dialog/adicionar-proveedor-dialog.component';
import { ListClientesComponent } from './clientes/list-clientes/list-clientes.component';
import { ListGrupoConvenioComponent } from './grupo-convenio/list-grupo-convenio/list-grupo-convenio.component';
import { EditGrupoConvenioDialogComponent } from './grupo-convenio/edit-grupo-convenio-dialog/edit-grupo-convenio-dialog.component';
import { CobrarGrupoDialogComponent } from './clientes/cobrar-grupo-dialog/cobrar-grupo-dialog.component';
import { ProductoModule } from '../productos/productos.module';
import { EditProveedorServicioComponent } from './proveedor-servicio/edit-proveedor-servicio/edit-proveedor-servicio.component';
import { ListProveedorServicioComponent } from './proveedor-servicio/list-proveedor-servicio/list-proveedor-servicio.component';


@NgModule({
  declarations: [
    ListPersonaComponent,
    PersonaDetalleDialogoComponent,
    AdicionarPersonaDialogComponent,
    ListUsuarioComponent,
    AdicionarUsuarioDialogComponent,
    EditProveedorComponent,
    ListProveedorComponent,
    ListFuncioarioComponent,
    ListPreRegistroFuncionarioComponent,
    FuncionarioWizardComponent,
    FuncionarioDashboardComponent,
    AddClienteDialogComponent,
    AdicionarProveedorDialogComponent,
    ListClientesComponent,
    ListGrupoConvenioComponent,
    EditGrupoConvenioDialogComponent,
    CobrarGrupoDialogComponent,
    EditProveedorServicioComponent,
    ListProveedorServicioComponent
  ],
  imports: [
    CommonModule,
    FlexLayoutModule,
    ReactiveFormsModule,
    FormsModule,
    MaterialModule,
    SharedModule,
    ProductoModule
  ],
  providers: [
    { provide: MAT_DIALOG_DATA, useValue: {} },
    { provide: MatDialogRef, useValue: {} }
  ]
})
export class PersonasModule { }
