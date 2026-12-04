import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { AsientoOcupado } from './errores-aplicacion';
import {
  CrearReserva,
  TTL_RESERVA_MINUTOS_DEFECTO,
  ttlReservaMinutos,
} from './crear-reserva.use-case';
import { ExpirarReservas } from './expirar-reservas.use-case';
import { RepositorioBoletosMemoria } from './repositorio-memoria';

const CTX: ContextoSeguridad = { companyId: 'company-1', rol: 'pasajero' };
const T0 = new Date();

describe('CrearReserva + expiración (T-15 RF-11 + T-16 RF-12)', () => {
  it('TTL por defecto y lectura de RESERVA_EXPIRACION_MINUTOS', () => {
    expect(TTL_RESERVA_MINUTOS_DEFECTO).toBe(15);
    expect(ttlReservaMinutos(undefined)).toBe(15);
    expect(ttlReservaMinutos('30')).toBe(30);
    expect(ttlReservaMinutos('abc')).toBe(15);
    expect(ttlReservaMinutos('0')).toBe(15);
    expect(ttlReservaMinutos('-5')).toBe(15);
    expect(ttlReservaMinutos('1.5')).toBe(15);
  });

  it('reserva fija expira_en = ahora + TTL; bloquea asiento activo; libera tras expirar', async () => {
    const repo = new RepositorioBoletosMemoria();
    const caso = new CrearReserva(
      repo,
      () => 'id-1',
      new ExpirarReservas(repo),
      15,
      () => T0,
    );

    const boleto = await caso.ejecutar(
      { viajeId: 'viaje-1', pasajeroId: 'p-1', numeroAsiento: 1 },
      CTX,
    );
    expect(boleto.getEstado).toBe('reservado');
    expect(boleto.getExpiraEn?.toISOString()).toBe(
      new Date(T0.getTime() + 15 * 60_000).toISOString(),
    );

    // mismo asiento activo → ocupado
    await expect(
      caso.ejecutar(
        { viajeId: 'viaje-1', pasajeroId: 'p-2', numeroAsiento: 1 },
        CTX,
      ),
    ).rejects.toBeInstanceOf(AsientoOcupado);

    // pasada la expiración, una nueva reserva del mismo asiento libera el bloqueo (T-16)
    const casoLuego = new CrearReserva(
      repo,
      () => 'id-2',
      new ExpirarReservas(repo),
      15,
      () => new Date(T0.getTime() + 16 * 60_000),
    );
    const renovada = await casoLuego.ejecutar(
      { viajeId: 'viaje-1', pasajeroId: 'p-2', numeroAsiento: 1 },
      CTX,
    );
    expect(renovada.getEstado).toBe('reservado');
    expect((await repo.buscarPorId('company-1', 'id-1'))?.getEstado).toBe(
      'expirado',
    );
  });

  it('funciona sin ExpirarReservas inyectado (barrida opcional)', async () => {
    const repo = new RepositorioBoletosMemoria();
    const caso = new CrearReserva(repo, () => 'id-x', undefined, 15, () => T0);
    const b = await caso.ejecutar(
      { viajeId: 'v', pasajeroId: 'p', numeroAsiento: 5 },
      CTX,
    );
    expect(b.getEstado).toBe('reservado');
  });
});
