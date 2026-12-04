import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { Viaje } from '../domain/viaje.entity';
import { FiltroViajes, ViajeRepository } from '../domain/viaje.repository';
import { ListarViajes } from './listar-viajes.use-case';

describe('ListarViajes (RF-06, RF-34)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'pasajero',
  };

  it('reenvía los filtros origen, destino, fecha y soloActivos al repositorio', async () => {
    const recibido: Array<{ companyId: string; filtro?: boolean | FiltroViajes }> = [];
    const repoStub: ViajeRepository = {
      async listar(companyId, filtro) {
        recibido.push({ companyId, filtro });
        return [];
      },
      async buscarPorId() {
        return null;
      },
      async existeCruceBus() {
        return false;
      },
      async existeCruceConductor() {
        return false;
      },
      async guardar(viaje: Viaje) {
        return viaje;
      },
      async actualizar(viaje: Viaje) {
        return viaje;
      },
    };

    const caso = new ListarViajes(repoStub);
    await caso.ejecutar(contexto, {
      soloActivos: true,
      origen: 'Tosagua',
      destino: 'Chone',
      fecha: '2026-12-10',
    });

    expect(recibido).toEqual([
      {
        companyId: 'comp-1',
        filtro: {
          soloActivos: true,
          origen: 'Tosagua',
          destino: 'Chone',
          fecha: '2026-12-10',
        },
      },
    ]);
  });
});
