import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import { conteosCajaVirtualQuery } from './graphql-query';

export interface Response { data: any; }

@Injectable({ providedIn: 'root' })
export class ConteosCajaVirtualGQL extends Query<Response> {
  document = conteosCajaVirtualQuery;
}
