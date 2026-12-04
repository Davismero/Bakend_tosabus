import { Boleto } from '../../bookings/domain/boleto.entity';
import { BoletoRepository } from '../../bookings/domain/boleto.repository';
import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Pago } from '../domain/pago.entity';
import { PagoRepository } from '../domain/pago.repository';
import { PasarelaPagosPort } from '../domain/pasarela-pagos.port';
import { PasarelaPruebasAdapter } from '../infrastructure/pasarela-pruebas.adapter';
import {
  BoletoNoPagable,
  BoletoPagoNoEncontrado,
} from './errores-aplicacion';
import { IniciarPago } from './iniciar-pago.use-case';

function crearPagoRepoMemoria(): PagoRepository {
  const mapa = new Map<string, Pago>();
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

describe('IniciarPago (T-28, RF-17, RF-22, RF-40)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'pasajero',
  };

  function reservaVigente(overrides?: {
    companyId?: string;
    pasajeroId?: string;
    expiraEn?: Date;
    estado?: 'reservado' | 'cancelado';
  }): Boleto {
    return Boleto.restaurar({
      id: 'bol-1',
      companyId: overrides?.companyId ?? 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: overrides?.pasajeroId ?? 'pas-1',
      numeroAsiento: 3,
      estado: overrides?.estado ?? 'reservado',
      creadoEn: new Date('2026-12-10T08:00:00.000Z'),
      expiraEn: overrides?.expiraEn ?? new Date('2099-12-10T08:15:00.000Z'),
    });
  }

  it('inicia el pago usando el adaptador de pasarela en modo de pruebas', async () => {
    const pasarela: PasarelaPagosPort = new PasarelaPruebasAdapter();
    const caso = new IniciarPago(
      crearPagoRepoMemoria(),
      crearBoletoRepoMemoria([reservaVigente()]),
      pasarela,
      () => 'pago-1',
    );

    const res = await caso.ejecutar(
      { boletoId: 'bol-1', monto: 2.5, claveIdempotencia: 'idem-1' },
      contexto,
    );

    expect(res.modoPruebas).toBe(true);
    expect(res.idempotente).toBe(false);
    expect(res.urlCheckout).toContain('https://sandbox.tosabus.demo/pagar');
    expect(res.pago.proveedor).toBe('pasarela_pruebas');
    expect(res.pago.estadoActual).toBe('pendiente');
    expect(res.pago.referenciaPasarela).toMatch(/^TSB-TEST-/);
  });

  it('devuelve el mismo pago sin volver a cobrar si se repite la clave de idempotencia (T-29)', async () => {
    const llamadasPasarela: string[] = [];
    const base = new PasarelaPruebasAdapter();
    const pasarela: PasarelaPagosPort = {
      nombreProveedor: base.nombreProveedor,
      modoPruebas: base.modoPruebas,
      async iniciarPago(solicitud) {
        llamadasPasarela.push(solicitud.claveIdempotencia);
        return base.iniciarPago(solicitud);
      },
      verificarConfirmacion(solicitud) {
        return base.verificarConfirmacion(solicitud);
      },
      reembolsarPago(solicitud) {
        return base.reembolsarPago(solicitud);
      },
    };
    const caso = new IniciarPago(
      crearPagoRepoMemoria(),
      crearBoletoRepoMemoria([reservaVigente()]),
      pasarela,
      () => 'pago-1',
    );

    const primero = await caso.ejecutar(
      { boletoId: 'bol-1', monto: 2.5, claveIdempotencia: 'idem-reintento' },
      contexto,
    );
    const segundo = await caso.ejecutar(
      { boletoId: 'bol-1', monto: 2.5, claveIdempotencia: 'idem-reintento' },
      contexto,
    );

    expect(primero.idempotente).toBe(false);
    expect(segundo.idempotente).toBe(true);
    expect(segundo.pago.id).toBe(primero.pago.id);
    expect(llamadasPasarela).toHaveLength(1);
  });

  it('rechaza iniciar pago si el boleto pertenece a otra compañía (RF-40)', async () => {
    const caso = new IniciarPago(
      crearPagoRepoMemoria(),
      crearBoletoRepoMemoria([reservaVigente({ companyId: 'comp-2' })]),
      new PasarelaPruebasAdapter(),
    );

    await expect(
      caso.ejecutar({ boletoId: 'bol-1', monto: 2.5 }, contexto),
    ).rejects.toThrow(BoletoPagoNoEncontrado);
  });

  it('rechaza si la reserva ya está cancelada o expirada', async () => {
    const casoCancelado = new IniciarPago(
      crearPagoRepoMemoria(),
      crearBoletoRepoMemoria([reservaVigente({ estado: 'cancelado' })]),
      new PasarelaPruebasAdapter(),
    );
    await expect(
      casoCancelado.ejecutar({ boletoId: 'bol-1', monto: 2.5 }, contexto),
    ).rejects.toThrow(BoletoNoPagable);

    const casoVencido = new IniciarPago(
      crearPagoRepoMemoria(),
      crearBoletoRepoMemoria([
        reservaVigente({ expiraEn: new Date('2020-01-01T00:00:00.000Z') }),
      ]),
      new PasarelaPruebasAdapter(),
    );
    await expect(
      casoVencido.ejecutar({ boletoId: 'bol-1', monto: 2.5 }, contexto),
    ).rejects.toThrow(BoletoNoPagable);
  });
});
