import { Injectable } from '@angular/core';
import { Mutation } from 'apollo-angular';
import { desmarcarLiquidacionRevisadaMutation, marcarLiquidacionRevisadaMutation } from './graphql-query';

export interface Response { data: any; }

@Injectable({ providedIn: 'root' })
export class MarcarRevisadaGQL extends Mutation<Response> { document = marcarLiquidacionRevisadaMutation; }

@Injectable({ providedIn: 'root' })
export class DesmarcarRevisadaGQL extends Mutation<Response> { document = desmarcarLiquidacionRevisadaMutation; }
