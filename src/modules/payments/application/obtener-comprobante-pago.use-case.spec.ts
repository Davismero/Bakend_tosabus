import { Boleto } from '../../bookings/domain/boleto.entity';
import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Pago } from '../domain/pago.entity';
import { PagoRepository } from '../domain/pago.repository';
import {
  ComprobanteNoDisponible,
  PagoNoEncontrado,
} from './errores-aplicacion';
import { ObtenerComprobantePago } from './obtener-comprobante-pago.use-case';

function crearPagoRepoMemoria(iniciales: Pago[]): PagoRepository {
  const mapa = new Map(iniciales.map((p) => [p.id, p]));
  return {
    async buscarPorId(companyId, id) {
      const p = mapa.get(id);
      return p && p.companyId === companyId ? p : null;
    },
    async buscarPorIdempotencia() {
      return null;
    },
    async buscarPorReferenciaExterna() {
      return null;
    },
    async buscarPorBoleto() {
      return [];
    },
    async guardar(pago) {
      mapa.set(pago.id, pago);
      return pago;
    },
    async actualizar(pago) {
      mapa.set(pago.id, pago);
      return pago;
    },
  };
}

function crearBoletoRepoMemoria(boletos: Boleto[]): BoletoRepository {
  const mapa = new Map(boletos.map((b) => [b.id, b]));
  return {
    async listar() {
      return [];
    },
    async guardar(b) {
      return b;
    },
    async buscarPorId(companyId, id) {
      const b = mapa.get(id);
      return b && b.companyId === companyId ? b : null;
    },
    async buscarPorCodigoQR() {
      return null;
    },
    async existeAsientoOcupado() {
      return false;
    },
    async actualizar(b) {
      return b;
    },
    async listarReservadasVencidas() {
      return [];
    },
  };
}

describe('ObtenerComprobantePago (T-31, RF-20, RF-22, RF-40)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'pasajero',
  };

  function crearBoletoEmitido(): Boleto {
    return Boleto.restaurar({
      id: 'bol-1',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 7,
      estado: 'emitido',
      codigoQR: 'TSB-ABCD1234-EFGH5678',
      creadoEn: new Date('2026-12-10T08:00:00.000Z'),
    });
  }

  it('genera el comprobante de un pago aprobado sin datos de tarjeta', async () => {
    const pago = Pago.crear({
      id: 'abcdef12-3456-4789-abcd-ef1234567890',
      companyId: 'comp-1',
      boletoId: 'bol-1',
      pasajeroId: 'pas-1',
      monto: 5.5,
      proveedor: 'pasarela_pruebas',
      referenciaExterna: 'TSB-TEST-123456',
      claveIdempotencia: 'idem-1',
    });
    pago.marcarAprobado();

    const caso = new ObtenerComprobantePago(
      crearPagoRepoMemoria([pago]),
      crearBoletoRepoMemoria([crearBoletoEmitido()]),
    );

    const comprobante = await caso.ejecutar(pago.id, contexto);

    expect(comprobante.numeroComprobante).toBe('COMP-ABCDEF12');
    expect(comprobante.monto).toBe(5.5);
    expect(comprobante.numeroAsiento).toBe(7);
    expect(comprobante.codigoQR).toBe('TSB-ABCD1234-EFGH5678');
    expect(comprobante.estadoPago).toBe('aprobado');
  });

  it('rechaza si el pago sigue pendiente o rechazado', async () => {
    const pago = Pago.crear({
      id: 'pago-1',
      companyId: 'comp-1',
      boletoId: 'bol-1',
      pasajeroId: 'pas-1',
      monto: 5.5,
      proveedor: 'pasarela_pruebas',
      referenciaExterna: 'TSB-TEST-123456',
      claveIdempotencia: 'idem-1',
    });

    const caso = new ObtenerComprobantePago(
      crearPagoRepoMemoria([pago]),
      crearBoletoRepoMemoria([crearBoletoEmitido()]),
    );

    await expect(caso.ejecutar('pago-1', contexto)).rejects.toThrow(
      ComprobanteNoDisponible,
    );
  });

  it('respeta aislamiento por compañía (RF-40)', async () => {
    const pago = Pago.crear({
      id: 'pago-1',
      companyId: 'comp-2',
      boletoId: 'bol-1',
      pasajeroId: 'pas-1',
      monto: 5.5,
      proveedor: 'pasarela_pruebas',
      referenciaExterna: 'TSB-TEST-123456',
      claveIdempotencia: 'idem-1',
    });
    pago.marcarAprobado();

    const caso = new ObtenerComprobantePago(
      crearPagoRepoMemoria([pago]),
      crearBoletoRepoMemoria([crearBoletoEmitido()]),
    );

    await expect(caso.ejecutar('pago-1', contexto)).rejects.toThrow(
      PagoNoEncontrado,
    );
  });
});
