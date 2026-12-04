import { Boleto } from '../../bookings/domain/boleto.entity';
import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Pago } from '../domain/pago.entity';
import { PagoRepository } from '../domain/pago.repository';
import { PasarelaPagosPort } from '../domain/pasarela-pagos.port';
import { PasarelaPruebasAdapter } from '../infrastructure/pasarela-pruebas.adapter';
import { ConfirmarPago } from './confirmar-pago.use-case';
import {
  BoletoNoPagable,
  ConfirmacionPasarelaInvalida,
  PagoNoEncontrado,
} from './errores-aplicacion';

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

describe('ConfirmarPago (T-29, RF-18, RF-40)', () => {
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
      referenciaExterna: 'TSB-TEST-123456',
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

  it('confirma el pago y emite automáticamente el boleto con código QR', async () => {
    const caso = new ConfirmarPago(
      crearPagoRepoMemoria([pagoPendiente()]),
      crearBoletoRepoMemoria([boletoReservado()]),
      new PasarelaPruebasAdapter(),
      () => 'TSB-ABCD1234-EFGH5678',
    );

    const res = await caso.ejecutar(
      { referenciaExterna: 'TSB-TEST-123456' },
      contexto,
    );

    expect(res.idempotente).toBe(false);
    expect(res.pago.estadoActual).toBe('aprobado');
    expect(res.boleto.getEstado).toBe('emitido');
    expect(res.boleto.getCodigoQR).toBe('TSB-ABCD1234-EFGH5678');
  });

  it('es idempotente si la pasarela vuelve a confirmar el mismo pago', async () => {
    let verificaciones = 0;
    const base = new PasarelaPruebasAdapter();
    const pasarela: PasarelaPagosPort = {
      nombreProveedor: base.nombreProveedor,
      modoPruebas: base.modoPruebas,
      iniciarPago: (s) => base.iniciarPago(s),
      async verificarConfirmacion(s) {
        verificaciones += 1;
        return base.verificarConfirmacion(s);
      },
      reembolsarPago: (s) => base.reembolsarPago(s),
    };
    const caso = new ConfirmarPago(
      crearPagoRepoMemoria([pagoPendiente()]),
      crearBoletoRepoMemoria([boletoReservado()]),
      pasarela,
      () => 'TSB-ABCD1234-EFGH5678',
    );

    const primero = await caso.ejecutar({ pagoId: 'pago-1' }, contexto);
    const segundo = await caso.ejecutar({ pagoId: 'pago-1' }, contexto);

    expect(primero.idempotente).toBe(false);
    expect(segundo.idempotente).toBe(true);
    expect(segundo.boleto.getCodigoQR).toBe('TSB-ABCD1234-EFGH5678');
    expect(verificaciones).toBe(1);
  });

  it('rechaza si el pago pertenece a otra compañía (RF-40)', async () => {
    const caso = new ConfirmarPago(
      crearPagoRepoMemoria([pagoPendiente('comp-2')]),
      crearBoletoRepoMemoria([boletoReservado()]),
      new PasarelaPruebasAdapter(),
    );

    await expect(
      caso.ejecutar({ pagoId: 'pago-1' }, contexto),
    ).rejects.toThrow(PagoNoEncontrado);
  });

  it('rechaza si la pasarela no valida la confirmación', async () => {
    const pasarela: PasarelaPagosPort = {
      nombreProveedor: 'pasarela_pruebas',
      modoPruebas: true,
      async iniciarPago() {
        throw new Error('no usado');
      },
      async verificarConfirmacion(s) {
        return {
          aprobado: false,
          referenciaExterna: s.referenciaExterna,
          motivo: 'Firma inválida',
        };
      },
      async reembolsarPago() {
        throw new Error('no usado');
      },
    };
    const pagos = crearPagoRepoMemoria([pagoPendiente()]);
    const boletos = crearBoletoRepoMemoria([boletoReservado()]);
    const caso = new ConfirmarPago(pagos, boletos, pasarela);

    await expect(
      caso.ejecutar({ pagoId: 'pago-1' }, contexto),
    ).rejects.toThrow(ConfirmacionPasarelaInvalida);

    const pagoGuardado = await pagos.buscarPorId('comp-1', 'pago-1');
    const boletoGuardado = await boletos.buscarPorId('comp-1', 'bol-1');
    expect(pagoGuardado?.estadoActual).toBe('rechazado');
    expect(pagoGuardado?.motivoRechazo).toBe('Firma inválida');
    expect(boletoGuardado?.getEstado).toBe('reservado');
    expect(boletoGuardado?.getCodigoQR).toBeUndefined();
  });

  it('rechaza si la reserva expiró antes de confirmar', async () => {
    const caso = new ConfirmarPago(
      crearPagoRepoMemoria([pagoPendiente()]),
      crearBoletoRepoMemoria([
        boletoReservado(new Date('2020-01-01T00:00:00.000Z')),
      ]),
      new PasarelaPruebasAdapter(),
    );

    await expect(
      caso.ejecutar({ pagoId: 'pago-1' }, contexto),
    ).rejects.toThrow(BoletoNoPagable);
  });
});
