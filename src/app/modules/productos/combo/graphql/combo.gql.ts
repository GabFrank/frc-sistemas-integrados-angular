import { Injectable } from '@angular/core';
import { Mutation, Query } from 'apollo-angular';
import { comboPorCodigoQuery, combosQuery, comboVentasQuery, deleteComboMutation, saveComboMutation } from './graphql-query';

@Injectable({ providedIn: 'root' })
export class CombosGQL extends Query<any> { document = combosQuery; }

@Injectable({ providedIn: 'root' })
export class SaveComboGQL extends Mutation<any> { document = saveComboMutation; }

@Injectable({ providedIn: 'root' })
export class DeleteComboGQL extends Mutation<any> { document = deleteComboMutation; }

@Injectable({ providedIn: 'root' })
export class ComboPorCodigoGQL extends Query<any> { document = comboPorCodigoQuery; }

@Injectable({ providedIn: 'root' })
export class ComboVentasGQL extends Query<any> { document = comboVentasQuery; }
