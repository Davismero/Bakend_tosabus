import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ErrorDominioBus } from '../domain/errores-dominio';
import { CrearBus } from './crear-bus.use-case';
import { DesactivarBus } from './desactivar-bus.use-case';
import { EditarBus } from './editar-bus.use-case';
import { BusNoEncontrado, PlacaBusDuplicada } from './errores-aplicacion';
import { ListarBuses } from './listar-buses.use-case';
import { ObtenerBus } from './obtener-bus.use-case';
import { RepositorioBusesMemoria } from './repositorio-memoria';
import { VerificarBusDisponible } from './verificar-bus-disponible.use-case';

describe('Casos de uso de buses (T-10, RF-32/RF-40)', () => {
  const adminA: ContextoSeguridad = {
    companyId: 'comp-a',
    rol: 'administrador',
  };
  const adminB: ContextoSeguridad = {
    companyId: 'comp-b',
    rol: 'administrador',
  };

  function preparar() {
    let secuencia = 0;
    const repositorio = new RepositorioBusesMemoria();
    return {
      repositorio,
      crear: new CrearBus(repositorio, () => `bus-${++secuencia}`),
      listar: new ListarBuses(repositorio),
      obtener: new ObtenerBus(repositorio),
      editar: new EditarBus(repositorio),
      desactivar: new DesactivarBus(repositorio),
      verificarDisponible: new VerificarBusDisponible(repositorio),
    };
  }

  it('crea, lista y edita buses aislando por compañía (RF-32, RF-40)', async () => {
    const { crear, listar, editar } = preparar();

    const busA = await crear.ejecutar({ placa: 'pba-1001', modelo: 'Mercedes', capacidad: 40 }, adminA);
    await crear.ejecutar({ placa: 'pba-1001', modelo: 'Toyota', capacidad: 38 }, adminB);

    expect(busA.numeroPlaca).toBe('PBA-1001');
    expect((await listar.ejecutar(adminA)).map((b) => b.id)).toEqual(['bus-1']);
    expect((await listar.ejecutar(adminB)).map((b) => b.id)).toEqual(['bus-2']);

    const editado = await editar.ejecutar(
      'bus-1',
      { placa: 'pba-1002', modelo: 'MAN', capacidad: 44 },
      adminA,
    );
    expect(editado.numeroPlaca).toBe('PBA-1002');
    expect(editado.capacidadAsientos).toBe(44);
    expect(editado.estaActivo).toBe(true);
  });

  it('impide placas duplicadas dentro de la misma compañía', async () => {
    const { crear, editar } = preparar();

    await crear.ejecutar({ placa: 'PBA-1001', modelo: 'Mercedes', capacidad: 40 }, adminA);
    const segundo = await crear.ejecutar({ placa: 'PBA-2002', modelo: 'Toyota', capacidad: 40 }, adminA);

    await expect(
      crear.ejecutar({ placa: 'pba-1001', modelo: 'MAN', capacidad: 42 }, adminA),
    ).rejects.toThrow(PlacaBusDuplicada);

    await expect(
      editar.ejecutar(segundo.id, { placa: 'PBA-1001', modelo: 'MAN', capacidad: 42 }, adminA),
    ).rejects.toThrow(PlacaBusDuplicada);
  });

  it('desactivar un bus lo marca inactivo, lo excluye de soloActivos e impide asignarlo (RF-32)', async () => {
    const { crear, listar, desactivar, verificarDisponible } = preparar();

    const bus = await crear.ejecutar({ placa: 'MAN-0500', modelo: 'MAN', capacidad: 45 }, adminA);
    await expect(verificarDisponible.ejecutar(bus.id, adminA)).resolves.toBe(bus);

    const desactivado = await desactivar.ejecutar(bus.id, adminA);
    expect(desactivado.estaActivo).toBe(false);

    expect(await listar.ejecutar(adminA, true)).toHaveLength(0);
    expect(await listar.ejecutar(adminA, false)).toHaveLength(1);

    await expect(verificarDisponible.ejecutar(bus.id, adminA)).rejects.toThrow(
      ErrorDominioBus,
    );
  });

  it('devuelve BusNoEncontrado si el bus pertenece a otra compañía (RF-40)', async () => {
    const { crear, obtener, editar, desactivar, verificarDisponible } = preparar();

    const busA = await crear.ejecutar({ placa: 'MAN-0100', modelo: 'MAN', capacidad: 40 }, adminA);

    await expect(obtener.ejecutar(busA.id, adminB)).rejects.toThrow(BusNoEncontrado);
    await expect(
      editar.ejecutar(busA.id, { placa: 'MAN-0200', modelo: 'MAN', capacidad: 42 }, adminB),
    ).rejects.toThrow(BusNoEncontrado);
    await expect(desactivar.ejecutar(busA.id, adminB)).rejects.toThrow(BusNoEncontrado);
    await expect(verificarDisponible.ejecutar(busA.id, adminB)).rejects.toThrow(
      BusNoEncontrado,
    );
  });
});
