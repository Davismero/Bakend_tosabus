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

export interface PasarelaPagosPort {
  readonly nombreProveedor: string;
  readonly modoPruebas: boolean;

  iniciarPago(
    solicitud: SolicitudPagoPasarela,
  ): Promise<RespuestaInicioPasarela>;
}
