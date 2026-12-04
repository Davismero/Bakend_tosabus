import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Boleto } from '../domain/boleto.entity';
import { ErrorDominioBoleto } from '../domain/errores-dominio';
import { CancelarReserva } from './cancelar-reserva.use-case';
import { BoletoNoEncontrado } from './errores-aplicacion';
import { RepositorioBoletosMemoria } from './repositorio-memoria';

describe('CancelarReserva (T-18, RF-14)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'pasajero',
  };

  it('cancela una reserva activa y libera el asiento', async () => {
    const repo = new RepositorioBoletosMemoria();
    const boleto = Boleto.crearReserva({
      id: 'bol-1',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 5,
    });
    await repo.guardar(boleto);

    const caso = new CancelarReserva(repo);
    const resultado = await caso.ejecutar('bol-1', contexto);

    expect(resultado.getEstado).toBe('cancelado');
    expect(
      await repo.existeAsientoOcupado('comp-1', 'viaje-1', 5),
    ).toBe(false);
  });

  it('lanza BoletoNoEncontrado si el boleto pertenece a otra compañía (RF-40)', async () => {
    const repo = new RepositorioBoletosMemoria();
    const boleto = Boleto.crearReserva({
      id: 'bol-1',
      companyId: 'comp-otra',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 5,
    });
    await repo.guardar(boleto);

    const caso = new CancelarReserva(repo);
    await expect(caso.ejecutar('bol-1', contexto)).rejects.toThrow(
      BoletoNoEncontrado,
    );
  });

  it('rechaza cancelar un boleto usado o expirado', async () => {
    const repo = new RepositorioBoletosMemoria();
    const usado = Boleto.restaurar({
      id: 'bol-usado',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 2,
      estado: 'usado',
      creadoEn: new Date(),
    });
    const expirado = Boleto.restaurar({
      id: 'bol-exp',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 3,
      estado: 'expirado',
      creadoEn: new Date(),
    });
    await repo.guardar(usado);
    await repo.guardar(expirado);

    const caso = new CancelarReserva(repo);
    await expect(caso.ejecutar('bol-usado', contexto)).rejects.toThrow(
      ErrorDominioBoleto,
    );
    await expect(caso.ejecutar('bol-exp', contexto)).rejects.toThrow(
      ErrorDominioBoleto,
    );
  });
});
