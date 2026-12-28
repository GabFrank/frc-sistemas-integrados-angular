import { Injectable } from '@angular/core';
import { Mutation } from 'apollo-angular';
import { Vale } from '../vale.model';
import { rechazarValeMutation } from './graphql-query';

export interface Response { data: Vale; }

@Injectable({ providedIn: 'root' })
export class RechazarValeGQL extends Mutation<Response> { document = rechazarValeMutation; }
