import { randomUUID } from 'node:crypto';
import {
  PasarelaPagosPort,
  RespuestaConfirmacionPasarela,
  RespuestaInicioPasarela,
  RespuestaReembolsoPasarela,
  SolicitudConfirmacionPasarela,
  SolicitudPagoPasarela,
  SolicitudReembolsoPasarela,
} from '../domain/pasarela-pagos.port';

/**
 * Adaptador de pasarela de pagos en modo de pruebas (T-28, RF-17, RF-22).
 * Simula el inicio del checkout sin procesar ni almacenar datos de tarjeta.
 */
export class PasarelaPruebasAdapter implements PasarelaPagosPort {
  readonly nombreProveedor = 'pasarela_pruebas';
  readonly modoPruebas = true;

  constructor(
    private readonly urlBaseCheckout = 'https://sandbox.tosabus.demo/pagar',
  ) {}

  async iniciarPago(
    solicitud: SolicitudPagoPasarela,
  ): Promise<RespuestaInicioPasarela> {
    const sufijo = randomUUID().replace(/-/g, '').slice(0, 12).toUpperCase();
    const referenciaExterna = `TSB-TEST-${sufijo}`;
    const urlCheckout = `${this.urlBaseCheckout}?ref=${encodeURIComponent(
      referenciaExterna,
    )}&monto=${solicitud.monto.toFixed(2)}&moneda=${encodeURIComponent(
      solicitud.moneda,
    )}`;

    return {
      proveedor: this.nombreProveedor,
      referenciaExterna,
      urlCheckout,
      modoPruebas: true,
    };
  }

  async verificarConfirmacion(
    solicitud: SolicitudConfirmacionPasarela,
  ): Promise<RespuestaConfirmacionPasarela> {
    if (solicitud.firma === 'rechazar') {
      return {
        aprobado: false,
        referenciaExterna: solicitud.referenciaExterna,
        motivo: 'Pago rechazado por la pasarela (modo pruebas)',
      };
    }
    return {
      aprobado: true,
      referenciaExterna: solicitud.referenciaExterna,
    };
  }

  async reembolsarPago(
    _solicitud: SolicitudReembolsoPasarela,
  ): Promise<RespuestaReembolsoPasarela> {
    const sufijo = randomUUID().replace(/-/g, '').slice(0, 10).toUpperCase();
    return {
      reembolsado: true,
      referenciaReembolso: `TSB-REF-${sufijo}`,
    };
  }
}
