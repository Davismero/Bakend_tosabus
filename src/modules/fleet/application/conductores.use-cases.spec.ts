import { ContextoSeguridad } from '../../companies/application/contexto-seguridad';
import { ErrorDominioBus, ErrorDominioConductor } from '../domain/errores-dominio';
import { AsignarConductorAViaje } from './asignar-conductor-viaje.use-case';
import { CrearBus } from './crear-bus.use-case';
import { CrearConductor } from './crear-conductor.use-case';
import { DesactivarBus } from './desactivar-bus.use-case';
import { DesactivarConductor } from './desactivar-conductor.use-case';
import { EditarConductor } from './editar-conductor.use-case';
import {
  BusConViajeCruzado,
  ConductorConViajeCruzado,
  ConductorNoEncontrado,
  LicenciaConductorDuplicada,
} from './errores-aplicacion';
import { LiberarAsignacionConductor } from './liberar-asignacion-conductor.use-case';
import { ListarAsignacionesConductor } from './listar-asignaciones-conductor.use-case';
import { ListarConductores } from './listar-conductores.use-case';
import { ObtenerConductor } from './obtener-conductor.use-case';
import { RepositorioConductoresMemoria } from './repositorio-conductores-memoria';
import { RepositorioBusesMemoria } from './repositorio-memoria';
import { VerificarBusDisponible } from './verificar-bus-disponible.use-case';

describe('Casos de uso de conductores y asignaciones (T-11, RF-33/RF-40)', () => {
  const adminA: ContextoSeguridad = {
    companyId: 'comp-a',
    rol: 'administrador',
  };
  const adminB: ContextoSeguridad = {
    companyId: 'comp-b',
    rol: 'administrador',
  };

  function preparar() {
    let seq = 0;
    const repoBuses = new RepositorioBusesMemoria();
    const repoConductores = new RepositorioConductoresMemoria();
    const verificarBus = new VerificarBusDisponible(repoBuses);
    return {
      crearBus: new CrearBus(repoBuses, () => `bus-${++seq}`),
      desactivarBus: new DesactivarBus(repoBuses),
      crearConductor: new CrearConductor(repoConductores, () => `cond-${++seq}`),
      editarConductor: new EditarConductor(repoConductores),
      desactivarConductor: new DesactivarConductor(repoConductores),
      listarConductores: new ListarConductores(repoConductores),
      obtenerConductor: new ObtenerConductor(repoConductores),
      asignar: new AsignarConductorAViaje(
        repoConductores,
        verificarBus,
        () => `asig-${++seq}`,
      ),
      listarAsignaciones: new ListarAsignacionesConductor(repoConductores),
      liberarAsignacion: new LiberarAsignacionConductor(repoConductores),
    };
  }

  it('crea, lista, edita y aisla conductores por compañía (RF-33, RF-40)', async () => {
    const {
      crearConductor,
      listarConductores,
      editarConductor,
      obtenerConductor,
    } = preparar();

    const c1 = await crearConductor.ejecutar(
      { nombre: 'Conductor Demo 1', licencia: 'ec-1001', telefono: '0991112233' },
      adminA,
    );
    await crearConductor.ejecutar(
      { nombre: 'Conductor B', licencia: 'ec-1001' },
      adminB,
    );

    expect(await listarConductores.ejecutar(adminA)).toHaveLength(1);
    expect(await listarConductores.ejecutar(adminB)).toHaveLength(1);
    await expect(obtenerConductor.ejecutar(c1.id, adminB)).rejects.toThrow(
      ConductorNoEncontrado,
    );

    await expect(
      crearConductor.ejecutar({ nombre: 'Otro', licencia: 'EC-1001' }, adminA),
    ).rejects.toThrow(LicenciaConductorDuplicada);

    const editado = await editarConductor.ejecutar(
      c1.id,
      { nombre: 'Conductor Demo Editado', licencia: 'ec-1002' },
      adminA,
    );
    expect(editado.numeroLicencia).toBe('EC-1002');
  });

  it('asigna conductor y bus a viajes sin cruces y rechaza viajes que se cruzan (RF-33)', async () => {
    const {
      crearBus,
      crearConductor,
      asignar,
      listarAsignaciones,
      liberarAsignacion,
    } = preparar();

    const bus1 = await crearBus.ejecutar({ placa: 'PBA-1001', modelo: 'MAN', capacidad: 40 }, adminA);
    const bus2 = await crearBus.ejecutar({ placa: 'PBA-1002', modelo: 'MAN', capacidad: 40 }, adminA);
    const cond1 = await crearConductor.ejecutar(
      { nombre: 'Conductor 1', licencia: 'LIC-0001' },
      adminA,
    );
    const cond2 = await crearConductor.ejecutar(
      { nombre: 'Conductor 2', licencia: 'LIC-0002' },
      adminA,
    );

    await asignar.ejecutar(
      {
        conductorId: cond1.id,
        busId: bus1.id,
        viajeId: 'viaje-1',
        fechaHoraInicio: new Date('2026-12-10T08:00:00Z'),
        fechaHoraFin: new Date('2026-12-10T10:00:00Z'),
      },
      adminA,
    );

    // Mismo conductor en viaje solapado (aunque sea otro bus): rechazado
    await expect(
      asignar.ejecutar(
        {
          conductorId: cond1.id,
          busId: bus2.id,
          viajeId: 'viaje-2',
          fechaHoraInicio: new Date('2026-12-10T09:00:00Z'),
          fechaHoraFin: new Date('2026-12-10T11:00:00Z'),
        },
        adminA,
      ),
    ).rejects.toThrow(ConductorConViajeCruzado);

    // Otro conductor pero mismo bus solapado: rechazado
    await expect(
      asignar.ejecutar(
        {
          conductorId: cond2.id,
          busId: bus1.id,
          viajeId: 'viaje-3',
          fechaHoraInicio: new Date('2026-12-10T09:30:00Z'),
          fechaHoraFin: new Date('2026-12-10T11:30:00Z'),
        },
        adminA,
      ),
    ).rejects.toThrow(BusConViajeCruzado);

    // Viaje consecutivo exacto (10:00 a 12:00): permitido
    await asignar.ejecutar(
      {
        conductorId: cond1.id,
        busId: bus1.id,
        viajeId: 'viaje-4',
        fechaHoraInicio: new Date('2026-12-10T10:00:00Z'),
        fechaHoraFin: new Date('2026-12-10T12:00:00Z'),
      },
      adminA,
    );

    expect(await listarAsignaciones.ejecutar(cond1.id, adminA)).toHaveLength(2);

    await liberarAsignacion.ejecutar(cond1.id, 'viaje-1', adminA);
    expect(await listarAsignaciones.ejecutar(cond1.id, adminA)).toHaveLength(1);
  });

  it('impide asignar conductor desactivado o bus desactivado (RF-32, RF-33)', async () => {
    const {
      crearBus,
      desactivarBus,
      crearConductor,
      desactivarConductor,
      asignar,
    } = preparar();

    const bus = await crearBus.ejecutar({ placa: 'PBA-3003', modelo: 'MAN', capacidad: 40 }, adminA);
    const cond = await crearConductor.ejecutar(
      { nombre: 'Conductor 1', licencia: 'LIC-0003' },
      adminA,
    );

    await desactivarBus.ejecutar(bus.id, adminA);
    await expect(
      asignar.ejecutar(
        {
          conductorId: cond.id,
          busId: bus.id,
          viajeId: 'viaje-1',
          fechaHoraInicio: new Date('2026-12-10T08:00:00Z'),
          fechaHoraFin: new Date('2026-12-10T10:00:00Z'),
        },
        adminA,
      ),
    ).rejects.toThrow(ErrorDominioBus);

    await desactivarConductor.ejecutar(cond.id, adminA);
    await expect(
      asignar.ejecutar(
        {
          conductorId: cond.id,
          busId: bus.id,
          viajeId: 'viaje-2',
          fechaHoraInicio: new Date('2026-12-10T08:00:00Z'),
          fechaHoraFin: new Date('2026-12-10T10:00:00Z'),
        },
        adminA,
      ),
    ).rejects.toThrow(ErrorDominioConductor);
  });
});
