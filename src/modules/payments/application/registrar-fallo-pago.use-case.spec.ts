import { Boleto } from '../../bookings/domain/boleto.entity';
import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ErrorDominioPago } from '../domain/errores-dominio';
import { Pago } from '../domain/pago.entity';
import { PagoRepository } from '../domain/pago.repository';
import { PagoNoEncontrado } from './errores-aplicacion';
import { RegistrarFalloPago } from './registrar-fallo-pago.use-case';

function crearPagoRepoMemoria(iniciales: Pago[]): PagoRepository {
  const mapa = new Map(iniciales.map((p) => [p.id, p]));
  return {
    async buscarPorId(companyId, id) {
      const p = mapa.get(id);
      return p && p.companyId === companyId ? p : null;
    },
    async buscarPorIdempotencia(companyId, claveIdempotencia) {
      return (
        Array.from(mapa.values()).find(
          (p) =>
            p.companyId === companyId &&
            p.claveIdempotencia === claveIdempotencia,
        ) ?? null
      );
    },
    async buscarPorReferenciaExterna(companyId, referenciaExterna) {
      return (
        Array.from(mapa.values()).find(
          (p) =>
            p.companyId === companyId &&
            p.referenciaPasarela === referenciaExterna,
        ) ?? null
      );
    },
    async buscarPorBoleto(companyId, boletoId) {
      return Array.from(mapa.values()).filter(
        (p) => p.companyId === companyId && p.boletoId === boletoId,
      );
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
    async listar(companyId) {
      return Array.from(mapa.values()).filter((b) => b.companyId === companyId);
    },
    async guardar(b) {
      mapa.set(b.id, b);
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
      mapa.set(b.id, b);
      return b;
    },
    async listarReservadasVencidas() {
      return [];
    },
  };
}

describe('RegistrarFalloPago (T-30, RF-19, RF-40)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'pasajero',
  };

  function pagoPendiente(companyId = 'comp-1'): Pago {
    return Pago.crear({
      id: 'pago-1',
      companyId,
      boletoId: 'bol-1',
      pasajeroId: 'pas-1',
      monto: 2.5,
      proveedor: 'pasarela_pruebas',
      referenciaExterna: 'TSB-TEST-FAIL',
      claveIdempotencia: 'idem-1',
    });
  }

  function boletoReservado(expiraEn?: Date): Boleto {
    return Boleto.restaurar({
      id: 'bol-1',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 4,
      estado: 'reservado',
      creadoEn: new Date('2026-12-10T08:00:00.000Z'),
      expiraEn: expiraEn ?? new Date('2099-12-10T08:15:00.000Z'),
    });
  }

  it('registra el motivo del rechazo, no emite el boleto y permite reintentar si la reserva sigue vigente', async () => {
    const caso = new RegistrarFalloPago(
      crearPagoRepoMemoria([pagoPendiente()]),
      crearBoletoRepoMemoria([boletoReservado()]),
    );

    const res = await caso.ejecutar(
      { pagoId: 'pago-1', motivo: 'Fondos insuficientes' },
      contexto,
    );

    expect(res.pago.estadoActual).toBe('rechazado');
    expect(res.motivo).toBe('Fondos insuficientes');
    expect(res.boleto.getEstado).toBe('reservado');
    expect(res.boleto.getCodigoQR).toBeUndefined();
    expect(res.puedeReintentar).toBe(true);
  });

  it('indica puedeReintentar=false cuando la reserva ya expiró', async () => {
    const caso = new RegistrarFalloPago(
      crearPagoRepoMemoria([pagoPendiente()]),
      crearBoletoRepoMemoria([
        boletoReservado(new Date('2020-01-01T00:00:00.000Z')),
      ]),
    );

    const res = await caso.ejecutar(
      { referenciaExterna: 'TSB-TEST-FAIL', motivo: 'Tarjeta declinada' },
      contexto,
    );

    expect(res.pago.estadoActual).toBe('rechazado');
    expect(res.puedeReintentar).toBe(false);
  });

  it('rechaza marcar como fallido un pago ya aprobado', async () => {
    const pago = pagoPendiente();
    pago.marcarAprobado();
    const caso = new RegistrarFalloPago(
      crearPagoRepoMemoria([pago]),
      crearBoletoRepoMemoria([boletoReservado()]),
    );

    await expect(
      caso.ejecutar({ pagoId: 'pago-1', motivo: 'Error' }, contexto),
    ).rejects.toThrow(ErrorDominioPago);
  });

  it('respeta aislamiento por compañía (RF-40)', async () => {
    const caso = new RegistrarFalloPago(
      crearPagoRepoMemoria([pagoPendiente('comp-2')]),
      crearBoletoRepoMemoria([boletoReservado()]),
    );

    await expect(
      caso.ejecutar({ pagoId: 'pago-1' }, contexto),
    ).rejects.toThrow(PagoNoEncontrado);
  });
});
