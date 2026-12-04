import { ErrorDominioPago } from './errores-dominio';
import { Pago } from './pago.entity';

describe('Pago (T-28, RF-17, RF-22)', () => {
  it('crea un pago pendiente válido sin almacenar datos de tarjeta', () => {
    const pago = Pago.crear({
      id: 'pago-1',
      companyId: 'comp-1',
      boletoId: 'bol-1',
      pasajeroId: 'pas-1',
      monto: 3.5,
      moneda: 'usd',
      proveedor: 'pasarela_pruebas',
      referenciaExterna: 'TSB-TEST-1234',
      claveIdempotencia: 'clave-1',
    });

    expect(pago.estadoActual).toBe('pendiente');
    expect(pago.moneda).toBe('USD');
    expect(pago.monto).toBe(3.5);
    expect(pago.referenciaPasarela).toBe('TSB-TEST-1234');
  });

  it('rechaza monto menor o igual a cero o moneda inválida', () => {
    expect(() =>
      Pago.crear({
        id: 'pago-1',
        companyId: 'comp-1',
        boletoId: 'bol-1',
        pasajeroId: 'pas-1',
        monto: 0,
        proveedor: 'pasarela_pruebas',
        referenciaExterna: 'TSB-TEST-1234',
        claveIdempotencia: 'clave-1',
      }),
    ).toThrow(ErrorDominioPago);

    expect(() =>
      Pago.crear({
        id: 'pago-1',
        companyId: 'comp-1',
        boletoId: 'bol-1',
        pasajeroId: 'pas-1',
        monto: 2,
        moneda: 'US',
        proveedor: 'pasarela_pruebas',
        referenciaExterna: 'TSB-TEST-1234',
        claveIdempotencia: 'clave-1',
      }),
    ).toThrow(ErrorDominioPago);
  });

  it('transiciona de pendiente a aprobado o rechazado según las reglas', () => {
    const pago = Pago.crear({
      id: 'pago-1',
      companyId: 'comp-1',
      boletoId: 'bol-1',
      pasajeroId: 'pas-1',
      monto: 4,
      proveedor: 'pasarela_pruebas',
      referenciaExterna: 'TSB-TEST-1234',
      claveIdempotencia: 'clave-1',
    });

    pago.marcarAprobado('TSB-CONF-999');
    expect(pago.estadoActual).toBe('aprobado');
    expect(pago.referenciaPasarela).toBe('TSB-CONF-999');

    expect(() => pago.marcarRechazado('Fondos insuficientes')).toThrow(
      ErrorDominioPago,
    );
  });
});
