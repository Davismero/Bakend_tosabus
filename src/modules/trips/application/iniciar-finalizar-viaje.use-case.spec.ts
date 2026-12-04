import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ErrorDominioViaje } from '../domain/errores-dominio';
import { Viaje } from '../domain/viaje.entity';
import { ViajeRepository } from '../domain/viaje.repository';
import { ViajeNoEncontrado } from './errores-aplicacion';
import { FinalizarViaje } from './finalizar-viaje.use-case';
import { IniciarViaje } from './iniciar-viaje.use-case';

function crearRepoMemoria(inicial: Viaje[]): ViajeRepository {
  const items = new Map(inicial.map((v) => [v.id, v]));
  return {
    async listar(companyId) {
      return [...items.values()].filter((v) => v.companyId === companyId);
    },
    async buscarPorId(companyId, id) {
      const encontrado = items.get(id);
      return encontrado && encontrado.companyId === companyId
        ? encontrado
        : null;
    },
    async existeCruceBus() {
      return false;
    },
    async existeCruceConductor() {
      return false;
    },
    async guardar(viaje) {
      items.set(viaje.id, viaje);
      return viaje;
    },
    async actualizar(viaje) {
      if (!items.has(viaje.id)) return null;
      items.set(viaje.id, viaje);
      return viaje;
    },
  };
}

describe('IniciarViaje y FinalizarViaje (T-22, RF-23, RF-40)', () => {
  const contexto: ContextoSeguridad = {
    companyId: 'comp-1',
    rol: 'conductor',
  };

  const viajeBase = () =>
    Viaje.crear({
      id: 'viaje-1',
      companyId: 'comp-1',
      rutaId: 'ruta-1',
      busId: 'bus-1',
      conductorId: 'cond-1',
      fechaHoraSalida: new Date('2026-12-10T08:00:00.000Z'),
      fechaHoraLlegada: new Date('2026-12-10T10:00:00.000Z'),
      precio: 1.5,
    });

  it('inicia un viaje programado y luego lo finaliza', async () => {
    const repo = crearRepoMemoria([viajeBase()]);
    const iniciar = new IniciarViaje(repo);
    const finalizar = new FinalizarViaje(repo);

    const enCurso = await iniciar.ejecutar('viaje-1', contexto);
    expect(enCurso.estadoViaje).toBe('en_curso');

    const completado = await finalizar.ejecutar('viaje-1', contexto);
    expect(completado.estadoViaje).toBe('completado');
  });

  it('rechaza finalizar un viaje que no está en curso o iniciar uno ya completado', async () => {
    const repo = crearRepoMemoria([viajeBase()]);
    const iniciar = new IniciarViaje(repo);
    const finalizar = new FinalizarViaje(repo);

    await expect(finalizar.ejecutar('viaje-1', contexto)).rejects.toThrow(
      ErrorDominioViaje,
    );

    await iniciar.ejecutar('viaje-1', contexto);
    await finalizar.ejecutar('viaje-1', contexto);

    await expect(iniciar.ejecutar('viaje-1', contexto)).rejects.toThrow(
      ErrorDominioViaje,
    );
  });

  it('respeta aislamiento por compañía (RF-40)', async () => {
    const repo = crearRepoMemoria([viajeBase()]);
    const iniciar = new IniciarViaje(repo);

    await expect(
      iniciar.ejecutar('viaje-1', { companyId: 'comp-otra', rol: 'conductor' }),
    ).rejects.toThrow(ViajeNoEncontrado);
  });
});
