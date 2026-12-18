import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import { ubicacionUrlQuery } from './graphql-query';

export interface Response { data: any; }

@Injectable({ providedIn: 'root' })
export class UbicacionUrlGQL extends Query<Response> { document = ubicacionUrlQuery; }
