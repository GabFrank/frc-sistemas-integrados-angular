import { Injectable } from '@angular/core';
import { Mutation, Query } from 'apollo-angular';
import { clientesDePrecioQuery, quitarClienteDePrecioMutation, reservarPrecioParaClientesMutation } from './graphql-query';

@Injectable({ providedIn: 'root' })
export class ClientesDePrecioGQL extends Query<any> { document = clientesDePrecioQuery; }

@Injectable({ providedIn: 'root' })
export class ReservarPrecioParaClientesGQL extends Mutation<any> { document = reservarPrecioParaClientesMutation; }

@Injectable({ providedIn: 'root' })
export class QuitarClienteDePrecioGQL extends Mutation<any> { document = quitarClienteDePrecioMutation; }
