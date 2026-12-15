import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import { liquidacionAgrupacionCreditoQuery } from './graphql-query';

export interface Response { data: any; }

@Injectable({ providedIn: 'root' })
export class LiquidacionAgrupacionCreditoGQL extends Query<Response> { document = liquidacionAgrupacionCreditoQuery; }
