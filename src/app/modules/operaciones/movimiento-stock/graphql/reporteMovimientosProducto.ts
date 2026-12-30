import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import { reporteMovimientosProductoQuery } from './graphql-query';

@Injectable({ providedIn: 'root' })
export class ReporteMovimientosProductoGQL extends Query<string> {
  document = reporteMovimientosProductoQuery;
}
