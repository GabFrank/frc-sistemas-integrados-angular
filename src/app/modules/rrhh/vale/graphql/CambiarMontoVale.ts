import { Injectable } from '@angular/core';
import { Mutation } from 'apollo-angular';
import { Vale } from '../vale.model';
import { cambiarMontoValeMutation } from './graphql-query';

export interface Response { data: Vale; }

@Injectable({ providedIn: 'root' })
export class CambiarMontoValeGQL extends Mutation<Response> { document = cambiarMontoValeMutation; }
