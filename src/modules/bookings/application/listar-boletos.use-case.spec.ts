import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Boleto } from '../domain/boleto.entity';
import { ListarBoletos } from './listar-boletos.use-case';
import { RepositorioBoletosMemoria } from './repositorio-memoria';

describe('ListarBoletos (T-19, RF-15)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'pasajero',
  };

  it('lista boletos del pasajero filtrados por compañía y estado', async () => {
    const repo = new RepositorioBoletosMemoria();
    const proximo = Boleto.crearReserva({
      id: 'bol-prox',
      companyId: 'comp-1',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 4,
    });
    const pasado = Boleto.restaurar({
      id: 'bol-pas',
      companyId: 'comp-1',
      viajeId: 'viaje-2',
      pasajeroId: 'pas-1',
      numeroAsiento: 7,
      estado: 'usado',
      creadoEn: new Date('2026-11-01T10:00:00.000Z'),
    });
    const otraCompania = Boleto.crearReserva({
      id: 'bol-otra',
      companyId: 'comp-2',
      viajeId: 'viaje-1',
      pasajeroId: 'pas-1',
      numeroAsiento: 9,
    });

    await repo.guardar(proximo);
    await repo.guardar(pasado);
    await repo.guardar(otraCompania);

    const caso = new ListarBoletos(repo);

    const todos = await caso.ejecutar(contexto, { pasajeroId: 'pas-1' });
    expect(todos.map((b) => b.id)).toEqual(['bol-prox', 'bol-pas']);

    const usados = await caso.ejecutar(contexto, {
      pasajeroId: 'pas-1',
      estado: 'usado',
    });
    expect(usados.map((b) => b.id)).toEqual(['bol-pas']);
  });
});
