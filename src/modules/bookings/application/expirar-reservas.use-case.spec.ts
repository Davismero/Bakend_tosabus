import { Boleto } from '../domain/boleto.entity';
import { ExpirarReservas } from './expirar-reservas.use-case';
import { RepositorioBoletosMemoria } from './repositorio-memoria';

const COMPANY = 'company-1';

function reservaVencida(id: string, expiraEn: Date): Boleto {
  return Boleto.restaurar({
    id,
    companyId: COMPANY,
    viajeId: 'viaje-1',
    pasajeroId: 'pasajero-1',
    numeroAsiento: 1,
    estado: 'reservado',
    creadoEn: new Date(expiraEn.getTime() - 60_000),
    expiraEn,
  });
}

describe('ExpirarReservas (T-16, RF-12)', () => {
  it('expira solo reservas `reservado` vencidas; libera el asiento y es idempotente', async () => {
    const repo = new RepositorioBoletosMemoria();
    const ahora = new Date('2026-01-01T12:00:00Z');
    await repo.guardar(reservaVencida('vencida', new Date('2026-01-01T11:59:00Z')));
    // no vencida aún
    await repo.guardar(
      Boleto.restaurar({
        id: 'futura',
        companyId: COMPANY,
        viajeId: 'viaje-1',
        pasajeroId: 'p',
        numeroAsiento: 2,
        estado: 'reservado',
        creadoEn: new Date(),
        expiraEn: new Date('2026-01-01T12:30:00Z'),
      }),
    );
    // pagada: no expira
    await repo.guardar(
      Boleto.restaurar({
        id: 'pagada',
        companyId: COMPANY,
        viajeId: 'viaje-1',
        pasajeroId: 'p',
        numeroAsiento: 3,
        estado: 'pagado',
        creadoEn: new Date(),
        expiraEn: new Date('2026-01-01T11:00:00Z'),
      }),
    );

    const caso = new ExpirarReservas(repo);

    const primera = await caso.ejecutar(COMPANY, ahora);
    expect(primera).toBe(1);

    const vencida = await repo.buscarPorId(COMPANY, 'vencida');
    expect(vencida?.getEstado).toBe('expirado');
    expect((await repo.buscarPorId(COMPANY, 'futura'))?.getEstado).toBe('reservado');
    expect((await repo.buscarPorId(COMPANY, 'pagada'))?.getEstado).toBe('pagado');

    // el asiento 1 queda libre
    expect(await repo.existeAsientoOcupado(COMPANY, 'viaje-1', 1)).toBe(false);

    // idempotente: no hay nada más que expirar
    const segunda = await caso.ejecutar(COMPANY, ahora);
    expect(segunda).toBe(0);
  });

  it('no cruza compañías (RF-40)', async () => {
    const repo = new RepositorioBoletosMemoria();
    await repo.guardar(
      Boleto.restaurar({
        id: 'x',
        companyId: 'otra-company',
        viajeId: 'viaje-1',
        pasajeroId: 'p',
        numeroAsiento: 1,
        estado: 'reservado',
        creadoEn: new Date(),
        expiraEn: new Date(Date.now() - 1000),
      }),
    );
    const caso = new ExpirarReservas(repo);
    expect(await caso.ejecutar(COMPANY, new Date())).toBe(0);
    expect((await repo.buscarPorId('otra-company', 'x'))?.getEstado).toBe('reservado');
  });
});
