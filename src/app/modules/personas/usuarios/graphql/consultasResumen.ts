import { Injectable } from '@angular/core';
import { Query } from 'apollo-angular';
import gql from 'graphql-tag';

/*
 * Usuarios y personas para buscadores y selectores: id, nickname, nombre y el final del documento.
 * `documento: documentoParcial` mantiene la forma de las consultas de antes, así las pantallas leen el mismo campo.
 */

const USUARIO = `
  id
  nickname
  activo
  persona {
    id
    nombre
    apodo
    documento: documentoParcial
  }
`;

@Injectable({ providedIn: 'root' })
export class UsuariosResumenGQL extends Query<any> {
  document = gql`
    query usuariosResumen($texto: String) {
      data: usuariosResumen(texto: $texto) { ${USUARIO} }
    }
  `;
}

@Injectable({ providedIn: 'root' })
export class UsuarioResumenGQL extends Query<any> {
  document = gql`
    query usuarioResumen($id: ID!) {
      data: usuarioResumen(id: $id) { ${USUARIO} }
    }
  `;
}

@Injectable({ providedIn: 'root' })
export class UsuarioResumenPorPersonaIdGQL extends Query<any> {
  document = gql`
    query usuarioResumenPorPersonaId($id: ID!) {
      data: usuarioResumenPorPersonaId(personaId: $id) { ${USUARIO} }
    }
  `;
}

@Injectable({ providedIn: 'root' })
export class PersonaResumenGQL extends Query<any> {
  document = gql`
    query personaResumen($id: ID!) {
      data: personaResumen(id: $id) { id nombre apodo documento: documentoParcial }
    }
  `;
}

@Injectable({ providedIn: 'root' })
export class UsuariosActivosResumenGQL extends Query<any> {
  document = gql`
    query usuariosActivosResumen {
      data: usuariosActivosResumen { ${USUARIO} }
    }
  `;
}

@Injectable({ providedIn: 'root' })
export class PersonasResumenGQL extends Query<any> {
  document = gql`
    query personasResumen($texto: String, $page: Int, $size: Int) {
      data: personasResumen(texto: $texto, page: $page, size: $size) {
        getTotalPages
        getTotalElements
        getNumberOfElements
        isFirst
        isLast
        hasNext
        hasPrevious
        getContent { id nombre apodo documento: documentoParcial }
      }
    }
  `;
}

@Injectable({ providedIn: 'root' })
export class UsuarioPorEmbeddingResumenGQL extends Query<any> {
  document = gql`
    query usuarioPorEmbeddingResumen($embedding: [Float], $excludeIds: [Int]) {
      data: usuarioPorEmbeddingResumen(embedding: $embedding, excludeIds: $excludeIds) {
        usuario { ${USUARIO} }
        similitud
        margen
      }
    }
  `;
}

/**
 * El servidor todavía no tiene estas consultas: rechaza la consulta en la validación («Validation error of type
 * FieldUndefined: Field 'usuariosResumen' …»). Solo eso habilita la consulta anterior: un corte o un timeout no.
 */
export function esServidorSinConsultasResumen(error: any): boolean {
  const textos: string[] = [];
  if (typeof error?.message === 'string') textos.push(error.message);
  for (const lista of [error?.errors, error?.graphQLErrors, error?.error?.errors, error?.networkError?.result?.errors]) {
    for (const e of (Array.isArray(lista) ? lista : [])) {
      if (typeof e?.message === 'string') textos.push(e.message);
    }
  }
  return textos.some(t => /FieldUndefined|Cannot query field|UnknownType/.test(t) && /[Rr]esumen/.test(t));
}
