import { Boleto } from '../../bookings/domain/boleto.entity';
import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Pago } from '../domain/pago.entity';
import { PagoRepository } from '../domain/pago.repository';
import { PasarelaPagosPort } from '../domain/pasarela-pagos.port';
import { PasarelaPruebasAdapter } from '../infrastructure/pasarela-pruebas.adapter';
import { AnularOReembolsarPago } from './anular-reembolsar-pago.use-case';
import { PagoNoEncontrado, ReembolsoNoPermitido } from './errores-aplicacion';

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
      mapa.set(b.id, b);
      return b;
    },
    async listarReservadasVencidas() {
      return [];
    },
  };
}

describe('AnularOReembolsarPago (T-32, RF-21, RF-40)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'administrador',
  };

  function crearPago(
    estado: 'pendiente' | 'aprobado' | 'rechazado',
    companyId = 'comp-1',
  ): Pago {
    const pago = Pago.crear({
      id: 'pago-1',
      companyId,
      boletoId: 'bol-1',
      pasajeroId: 'pas-1',
      monto: 3.0,
      proveedor: 'pasarela_pruebas',
      referenciaExterna: 'TSB-TEST-123456',
      claveIdempotencia: 'idem-1',
    });
    if (estado === 'aprobado') pago.marcarAprobado();
    if (estado === 'rechazado') pago.marcarRechazado('Fondos insuficientes');
    return pago;
  }

  function crearBoleto(
    estado: 'reservado' | 'emitido' | 'usado',
  ): Boleto {
    return Boleto.restaurar({
      id: 'bol-1',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 5,
      estado,
      codigoQR: estado === 'reservado' ? undefined : 'TSB-ABCD1234-EFGH5678',
      creadoEn: new Date('2026-12-10T08:00:00.000Z'),
    });
  }

  it('reembolsa un pago aprobado en la pasarela y cancela el boleto liberando el asiento', async () => {
    const caso = new AnularOReembolsarPago(
      crearPagoRepoMemoria([crearPago('aprobado')]),
      crearBoletoRepoMemoria([crearBoleto('emitido')]),
      new PasarelaPruebasAdapter(),
    );

    const res = await caso.ejecutar(
      { pagoId: 'pago-1', motivo: 'Viaje cancelado' },
      contexto,
    );

    expect(res.idempotente).toBe(false);
    expect(res.pago.estadoActual).toBe('reembolsado');
    expect(res.pago.referenciaPasarela).toMatch(/^TSB-REF-/);
    expect(res.boleto.getEstado).toBe('cancelado');
  });

  it('anula un pago pendiente y cancela la reserva', async () => {
    const caso = new AnularOReembolsarPago(
      crearPagoRepoMemoria([crearPago('pendiente')]),
      crearBoletoRepoMemoria([crearBoleto('reservado')]),
      new PasarelaPruebasAdapter(),
    );

    const res = await caso.ejecutar(
      { pagoId: 'pago-1', motivo: 'Cancelado por el usuario' },
      contexto,
    );

    expect(res.pago.estadoActual).toBe('anulado');
    expect(res.boleto.getEstado).toBe('cancelado');
  });

  it('es idempotente si se repite el reembolso', async () => {
    let llamadas = 0;
    const base = new PasarelaPruebasAdapter();
    const pasarela: PasarelaPagosPort = {
      nombreProveedor: base.nombreProveedor,
      modoPruebas: base.modoPruebas,
      iniciarPago: (s) => base.iniciarPago(s),
      verificarConfirmacion: (s) => base.verificarConfirmacion(s),
      async reembolsarPago(s) {
        llamadas += 1;
        return base.reembolsarPago(s);
      },
    };
    const caso = new AnularOReembolsarPago(
      crearPagoRepoMemoria([crearPago('aprobado')]),
      crearBoletoRepoMemoria([crearBoleto('emitido')]),
      pasarela,
    );

    const primero = await caso.ejecutar({ pagoId: 'pago-1' }, contexto);
    const segundo = await caso.ejecutar({ pagoId: 'pago-1' }, contexto);

    expect(primero.idempotente).toBe(false);
    expect(segundo.idempotente).toBe(true);
    expect(llamadas).toBe(1);
  });

  it('rechaza reembolsar un boleto ya usado o un pago rechazado', async () => {
    const casoUsado = new AnularOReembolsarPago(
      crearPagoRepoMemoria([crearPago('aprobado')]),
      crearBoletoRepoMemoria([crearBoleto('usado')]),
      new PasarelaPruebasAdapter(),
    );
    await expect(
      casoUsado.ejecutar({ pagoId: 'pago-1' }, contexto),
    ).rejects.toThrow(ReembolsoNoPermitido);

    const casoRechazado = new AnularOReembolsarPago(
      crearPagoRepoMemoria([crearPago('rechazado')]),
      crearBoletoRepoMemoria([crearBoleto('reservado')]),
      new PasarelaPruebasAdapter(),
    );
    await expect(
      casoRechazado.ejecutar({ pagoId: 'pago-1' }, contexto),
    ).rejects.toThrow(ReembolsoNoPermitido);
  });

  it('respeta aislamiento por compañía (RF-40)', async () => {
    const caso = new AnularOReembolsarPago(
      crearPagoRepoMemoria([crearPago('aprobado', 'comp-2')]),
      crearBoletoRepoMemoria([crearBoleto('emitido')]),
      new PasarelaPruebasAdapter(),
    );

    await expect(
      caso.ejecutar({ pagoId: 'pago-1' }, contexto),
    ).rejects.toThrow(PagoNoEncontrado);
  });
});
