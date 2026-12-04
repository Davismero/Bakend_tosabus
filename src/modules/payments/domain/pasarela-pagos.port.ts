/**
 * Puerto de salida hacia la pasarela de pagos (T-28, RF-17, RF-22).
 * Toda comunicación con el proveedor externo (PayPhone, Kushki, Datafast o modo pruebas)
 * ocurre detrás de esta interfaz; nunca recibe ni guarda datos de tarjeta.
 */
export interface SolicitudPagoPasarela {
  companyId: string;
  pagoId: string;
  boletoId: string;
  pasajeroId: string;
  monto: number;
  moneda: string;
  claveIdempotencia: string;
  descripcion: string;
}

export interface RespuestaInicioPasarela {
  proveedor: string;
  referenciaExterna: string;
  urlCheckout: string;
  modoPruebas: boolean;
}

export interface SolicitudConfirmacionPasarela {
  referenciaExterna: string;
  monto: number;
  moneda: string;
  firma?: string;
}

export interface RespuestaConfirmacionPasarela {
  aprobado: boolean;
  referenciaExterna: string;
  motivo?: string;
}

export interface SolicitudReembolsoPasarela {
  referenciaExterna: string;
  monto: number;
  moneda: string;
  motivo: string;
}

export interface RespuestaReembolsoPasarela {
  reembolsado: boolean;
  referenciaReembolso: string;
  motivo?: string;
}

export interface PasarelaPagosPort {
  readonly nombreProveedor: string;
  readonly modoPruebas: boolean;

  iniciarPago(
    solicitud: SolicitudPagoPasarela,
  ): Promise<RespuestaInicioPasarela>;

  verificarConfirmacion(
    solicitud: SolicitudConfirmacionPasarela,
  ): Promise<RespuestaConfirmacionPasarela>;

  reembolsarPago(
    solicitud: SolicitudReembolsoPasarela,
  ): Promise<RespuestaReembolsoPasarela>;
}
