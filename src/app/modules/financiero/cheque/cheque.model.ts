import { Chequera } from '../chequera/chequera.model';
import { PagoDetalleCuota } from '../../operaciones/pago/pago-detalle-cuota/pago-detalle-cuota.model';
import { Persona } from '../../personas/persona/persona.model';
import { Usuario } from '../../personas/usuarios/usuario.model';
import { Moneda } from '../moneda/moneda.model';
import { CuentaBancaria } from '../cuenta-bancaria/cuenta-bancaria.model';

export enum EstadoCheque {
    EMITIDO = 'EMITIDO',
    DIFERIDO = 'DIFERIDO',
    COBRADO = 'COBRADO',
    ANULADO = 'ANULADO',
}

/** Motivo de anulación de la lista (#807). Espejo del enum del central. */
export enum MotivoAnulacionCheque {
    EFECTIVIZACION = 'EFECTIVIZACION',
    FIRMA_NO_CONFORME = 'FIRMA_NO_CONFORME',
    MALA_IMPRESION = 'MALA_IMPRESION',
    DEVOLUCION = 'DEVOLUCION',
    PROVEEDOR_INCORRECTO = 'PROVEEDOR_INCORRECTO',
    FECHA_INCORRECTA = 'FECHA_INCORRECTA',
    MONTO_INCORRECTO = 'MONTO_INCORRECTO',
    OTRO = 'OTRO',
}

/** En el orden en que se ofrecen; OTRO exige observación. */
export const MOTIVOS_ANULACION_CHEQUE: { value: MotivoAnulacionCheque; label: string }[] = [
    { value: MotivoAnulacionCheque.EFECTIVIZACION, label: 'Efectivización' },
    { value: MotivoAnulacionCheque.FIRMA_NO_CONFORME, label: 'Firma no conforme' },
    { value: MotivoAnulacionCheque.MALA_IMPRESION, label: 'Mala impresión' },
    { value: MotivoAnulacionCheque.DEVOLUCION, label: 'Devolución de cheque' },
    { value: MotivoAnulacionCheque.PROVEEDOR_INCORRECTO, label: 'Proveedor incorrecto' },
    { value: MotivoAnulacionCheque.FECHA_INCORRECTA, label: 'Fecha incorrecta' },
    { value: MotivoAnulacionCheque.MONTO_INCORRECTO, label: 'Monto incorrecto' },
    { value: MotivoAnulacionCheque.OTRO, label: 'Otro' },
];

/** Motivo y observación; uno solo vale para todos los cheques de un pago. */
export interface AnulacionChequeInput {
    motivo: MotivoAnulacionCheque;
    observacion?: string | null;
    /** La hoja no se usó (central #786): el número queda libre y lo toma la próxima emisión. */
    hojaReutilizable?: boolean | null;
}

/** Qué hacer si el número nuevo de un cheque editado ya lo tiene otro (central #786). */
export type ConflictoNumeroCheque = 'ANULAR_OTRO' | 'INTERCAMBIAR';

/** Los datos a corregir de un cheque (central #786). Un campo null no se toca; fechas como texto. */
export interface EdicionChequeInput {
    chequeId: number;
    numero?: number | null;
    total?: number | null;
    beneficiario?: string | null;
    proveedorId?: number | null;
    quitarProveedor?: boolean | null;
    concepto?: string | null;
    fechaEmision?: string | null;
    fechaPago?: string | null;
    conflicto?: ConflictoNumeroCheque | null;
    anulacionOtro?: AnulacionChequeInput | null;
}

/** Un dato cambiado por una edición del cheque. */
export interface ChequeEdicion {
    id: number;
    campo: string;
    valorAnterior?: string | null;
    valorNuevo?: string | null;
    usuario?: { id: number; persona?: { nombre?: string } };
    creadoEn?: string;
}

/** Cómo se llama cada campo del historial de ediciones. */
export const CAMPOS_EDICION_CHEQUE: Record<string, string> = {
    NUMERO: 'Número',
    MONTO: 'Monto',
    BENEFICIARIO: 'Beneficiario',
    PROVEEDOR: 'Proveedor',
    CONCEPTO: 'Concepto',
    FECHA_EMISION: 'Fecha de emisión',
    FECHA_PAGO: 'Fecha de pago',
};

export class Cheque {
    id: number;
    chequera: Chequera;
    pagoDetalleCuota: PagoDetalleCuota;
    numero: number;
    fechaEntrega: Date;
    fechaPago: Date;
    orden: string;
    concepto: string;
    diferido: boolean;
    total: number;
    beneficiario: string;
    nominal: boolean;
    estado: EstadoCheque;
    moneda: Moneda;
    cuentaBancaria: CuentaBancaria;
    fechaCobro: Date;
    motivoAnulacion: string;
    /** Datos de la anulación (#807); null en los anulados antes del cambio. */
    motivoAnulacionTipo?: MotivoAnulacionCheque;
    observacionAnulacion?: string;
    fechaAnulacion?: Date;
    firmante: Persona;
    creadoEn: Date;
    usuario: Usuario;
    /** A quién se le emitió (central #601). */
    proveedor?: { id: number; persona?: { id?: number; nombre?: string } };
    /** Evento de pago del que salió, o null si se emitió suelto. */
    pagoId?: number;
    /** «PAGO» o «MANUAL». */
    origen?: string;
    /** Aviso de la emisión (fondos insuficientes en un EMITIDO). Solo en la respuesta de emitir. */
    avisoFondos?: string;
    /** Anulado con la hoja sin usar: muestra su número pero ya no lo ocupa (central #786). */
    numeroLiberado?: boolean;

    toInput(): ChequeInput {
        let input = new ChequeInput();
        input.id = this?.id;
        input.chequeraId = this?.chequera?.id;
        input.pagoDetalleCuotaId = this?.pagoDetalleCuota?.id;
        input.numero = this?.numero;
        input.fechaEntrega = this?.fechaEntrega;
        input.fechaPago = this?.fechaPago;
        input.orden = this?.orden;
        input.concepto = this?.concepto;
        input.diferido = this?.diferido;
        input.total = this?.total;
        input.firmanteId = this?.firmante?.id;
        input.usuarioId = this?.usuario?.id;
        return input;
    }
}

export class ChequeInput {
    id?: number;
    chequeraId?: number;
    pagoDetalleCuotaId?: number;
    numero?: number;
    fechaEntrega?: Date;
    fechaPago?: Date;
    orden?: string;
    concepto?: string;
    diferido?: boolean;
    total?: number;
    firmanteId?: number;
    usuarioId?: number;
}

// ── Dashboard de cheques ──

/** Total y cantidad de cheques a pagar en un día (por fecha de pago). */
export interface ChequeResumenDia {
    fecha: string;      // yyyy-MM-dd
    total: number;
    cantidad: number;
}

/** Saldo/compromiso de una chequera activa, o no activa con cheques pendientes (card del sidebar). */
export interface ChequeSaldoChequera {
    chequera: Chequera;
    cuentaBancaria: CuentaBancaria;
    pendienteHastaFecha: number;
    saldoCuenta: number;
    saldoReservado: number;
    hojasDisponibles: number;
}

/** Filtro del dashboard (fechas ya como String yyyy-MM-dd HH:mm). Sin una punta, ese lado no limita (solo la página y el resumen). */
export interface ChequeDashboardFiltro {
    desde?: string | null;
    hasta?: string | null;
    cuentaBancariaId?: number;
    chequeraId?: number;
    estado?: EstadoCheque | null;
    /** Qué fecha filtra (central #601). Sin indicar, PAGO. */
    tipoFecha?: 'EMISION' | 'PAGO' | 'COBRO';
    /** Gana sobre `estado`. Vacío o null = todos. */
    estados?: EstadoCheque[] | null;
    /** Número, beneficiario o concepto. */
    texto?: string | null;
    proveedorId?: number | null;
}

/** Una emisión de cheques (uno o varios en cuotas) para `emitirCheques`. */
export interface PedidoEmisionCheques {
    chequeraId: number;
    cheques: { total: number; fechaPago?: string | null }[];
    diferido: boolean;
    nominal?: boolean;
    beneficiario?: string | null;
    proveedorId?: number | null;
    fechaEmision?: string | null;
    concepto?: string | null;
    claveIdempotencia: string;
}