import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import { PageInfo } from '../../../../app.component';
import { SolicitudFuncionario } from '../solicitud-funcionario.model';
import { solicitudesFuncionarioQuery } from './graphql-query';

@Injectable({ providedIn: 'root' })
export class SolicitudesFuncionarioGQL extends Query<PageInfo<SolicitudFuncionario>> {
  document = solicitudesFuncionarioQuery;
}
