import { Moneda } from "../../../financiero/moneda/moneda.model";
import { VentaFuncionarioItem } from "./venta-funcionario-item.model";

export interface VentaFuncionarioDesdeLucroTabData {
  source: "lucro-por-funcionario";
  datos: VentaFuncionarioItem[];
  titulo?: string;
  subtitulo?: string;
  mostrarTodos?: boolean;
  /** Moneda de los montos; null = Gs. */
  moneda?: Moneda | null;
}
