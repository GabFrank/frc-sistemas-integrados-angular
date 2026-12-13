import { Injectable } from "@angular/core";
import { UntilDestroy } from "@ngneat/until-destroy";
import { GenericCrudService } from "../../../generics/generic-crud.service";
import { SaveDocumentoElectronicoGQL } from "./graphql/saveDocumentoElectronico";
import { DocumentosElectronicosGQL } from "./graphql/documentosElectronicosQuery";
import { DocumentosPorLoteGQL } from "./graphql/documentosPorLote";
import { Observable } from "rxjs";
import { DocumentoElectronico, DocumentoElectronicoInput } from "./documento-electronico.model";

@UntilDestroy({ checkProperties: true })
@Injectable({
  providedIn: 'root',
})
export class DocumentoElectronicoService {


  constructor(

    private genericService: GenericCrudService,
    private saveDocumentoElectronico: SaveDocumentoElectronicoGQL,
    private getAllDocumentosElectronicos: DocumentosElectronicosGQL,
    private documentosPorLote: DocumentosPorLoteGQL
  ) 
  {}

  onGetAllDocumentosElectronicos(page?, size?, servidor: boolean = true): Observable<any> {
    return this.genericService.onGetAll(this.getAllDocumentosElectronicos, page, size, servidor);
  }

  // Sin diálogo «Buscando...» (la fila muestra su propio spinner) y con el error hacia quien llama, para que
  // un corte no quede como «lote sin documentos».
  onGetDocumentosPorLote(loteId: number, sucursalId: number): Observable<DocumentoElectronico[]> {
    return this.genericService.onCustomQuery(
      this.documentosPorLote,
      { loteId, sucursalId },
      true,
      // La fila ya dice «No se pudieron cargar»: sin snackbar del error GraphQL.
      { graphError: { show: false, propagate: true }, networkError: { show: true, propagate: true } },
      true,
      { timeoutMs: 30000 }
    );
  }

  onSaveDocumentoElectronico(input: DocumentoElectronicoInput, servidor: boolean = true): Observable<any> {
    return this.genericService.onSave(this.saveDocumentoElectronico, input, null, null, servidor);
  }
}