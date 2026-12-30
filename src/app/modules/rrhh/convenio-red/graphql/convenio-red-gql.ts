import { Injectable } from '@angular/core';
import { Mutation, Query } from 'apollo-angular';
import {
  corregirMutation, descuentoManualMutation, limiteAsignarMutation, limitesRedQuery, noDescontarMutation, rechazarReclamoMutation, reclamarMutation,
  reportePeriodoExcelQuery, reportePeriodoQuery, retirarReclamoMutation, ventasRedQuery, vincularMutation
} from './convenio-red-queries';

export interface Response { data: any; }

@Injectable({ providedIn: 'root' })
export class VentasRedGQL extends Query<Response> { document = ventasRedQuery; }

@Injectable({ providedIn: 'root' })
export class LimitesRedGQL extends Query<Response> { document = limitesRedQuery; }

@Injectable({ providedIn: 'root' })
export class LimiteAsignarGQL extends Mutation<Response> { document = limiteAsignarMutation; }

@Injectable({ providedIn: 'root' })
export class ReportePeriodoGQL extends Query<Response> { document = reportePeriodoQuery; }

@Injectable({ providedIn: 'root' })
export class ReportePeriodoExcelGQL extends Query<Response> { document = reportePeriodoExcelQuery; }

@Injectable({ providedIn: 'root' })
export class VentaRedReclamarGQL extends Mutation<Response> { document = reclamarMutation; }

@Injectable({ providedIn: 'root' })
export class VentaRedRetirarReclamoGQL extends Mutation<Response> { document = retirarReclamoMutation; }

@Injectable({ providedIn: 'root' })
export class VentaRedNoDescontarGQL extends Mutation<Response> { document = noDescontarMutation; }

@Injectable({ providedIn: 'root' })
export class VentaRedVincularGQL extends Mutation<Response> { document = vincularMutation; }

@Injectable({ providedIn: 'root' })
export class VentaRedCorregirGQL extends Mutation<Response> { document = corregirMutation; }

@Injectable({ providedIn: 'root' })
export class VentaRedRechazarReclamoGQL extends Mutation<Response> { document = rechazarReclamoMutation; }

@Injectable({ providedIn: 'root' })
export class DescuentoManualGQL extends Mutation<Response> { document = descuentoManualMutation; }
