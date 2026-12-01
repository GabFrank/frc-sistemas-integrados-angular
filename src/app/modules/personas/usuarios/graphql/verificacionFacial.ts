import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import gql from 'graphql-tag';

/** Un frame de la cámara para verificar en el central. */
export interface FrameFacial {
  embedding: number[];
  score: number;
}

/** Respuesta de `verificarRostro`: el central compara contra la galería; el cliente no la recibe. */
export interface VerificacionRostro {
  tieneRegistro: boolean;
  aprobado: boolean;
  similitud: number | null;
  framesValidos: number;
  otraPersona: boolean;
  sinRespuesta: boolean;
  similitudesFrames: number[] | null;
  embedding: number[] | null;
  score: number | null;
}

// Queries propias (no campos de Usuario): contra un central que no las tiene, falla solo esta consulta.
@Injectable({ providedIn: 'root' })
export class TieneRegistroFacialGQL extends Query<{ data: boolean }> {
  document = gql`
    query tieneRegistroFacial($usuarioId: ID!) {
      data: tieneRegistroFacial(usuarioId: $usuarioId)
    }
  `;
}

@Injectable({ providedIn: 'root' })
export class VerificarRostroGQL extends Query<{ data: VerificacionRostro }> {
  document = gql`
    query verificarRostro($usuarioId: ID!, $frames: [FrameFacialInput!]!) {
      data: verificarRostro(usuarioId: $usuarioId, frames: $frames) {
        tieneRegistro
        aprobado
        similitud
        framesValidos
        otraPersona
        sinRespuesta
        similitudesFrames
        embedding
        score
      }
    }
  `;
}
