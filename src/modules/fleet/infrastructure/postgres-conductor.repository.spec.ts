import { QueryResultRow } from 'pg';
import { DatabasePort } from '../../companies/infrastructure/database';
import {
  BusConViajeCruzado,
  ConductorConViajeCruzado,
  LicenciaConductorDuplicada,
} from '../application/errores-aplicacion';
import { AsignacionConductor } from '../domain/asignacion-conductor.entity';
import { Conductor } from '../domain/conductor.entity';
import { PostgresConductorRepository } from './postgres-conductor.repository';

class BaseDatosPrueba implements DatabasePort {
  readonly llamadas: Array<{ companyId: string; sql: string; parametros: unknown[] }> =
    [];
  private respuestas: QueryResultRow[][] = [];
  private errorAlConsultar: Error | null = null;

  conRespuestas(respuestas: QueryResultRow[][]): this {
    this.respuestas = [...respuestas];
    return this;
  }

  conError(error: Error): this {
    this.errorAlConsultar = error;
    return this;
  }

  async conContexto<T extends QueryResultRow>(
    companyId: string,
    sql: string,
    parametros: unknown[],
  ): Promise<T[]> {
    this.llamadas.push({ companyId, sql, parametros });
    if (this.errorAlConsultar) {
      throw this.errorAlConsultar;
    }
    return (this.respuestas.shift() ?? []) as T[];
  }

  async sinContexto<T extends QueryResultRow>(): Promise<T[]> {
    return [];
  }

  async ejecutarScript(): Promise<void> {
    return undefined;
  }

  async cerrar(): Promise<void> {
    return undefined;
  }
}

describe('PostgresConductorRepository (adaptador SQL, T-11 RF-33/RF-40)', () => {
  it('filtra conductores por company_id del token y solo activos cuando se solicita', async () => {
    const base = new BaseDatosPrueba().conRespuestas([
      [
        {
          id: 'cond-1',
          company_id: 'comp-a',
          usuario_id: null,
          nombre: 'Conductor 1',
          licencia: 'EC-1001',
          telefono: null,
          activo: true,
        },
      ],
    ]);
    const repo = new PostgresConductorRepository(base);

    const lista = await repo.listar('comp-a', true);
    expect(lista).toHaveLength(1);
    expect(base.llamadas[0].companyId).toBe('comp-a');
    expect(base.llamadas[0].sql).toContain('company_id = $1');
    expect(base.llamadas[0].sql).toContain('activo = true');
  });

  it('traduce violación única de licencia a LicenciaConductorDuplicada', async () => {
    const errorPg = Object.assign(new Error('duplicate key'), {
      code: '23505',
      constraint: 'conductores_compania_licencia_unica',
    });
    const base = new BaseDatosPrueba().conError(errorPg);
    const repo = new PostgresConductorRepository(base);
    const conductor = Conductor.crear({
      id: 'cond-1',
      companyId: 'comp-a',
      nombre: 'Conductor 1',
      licencia: 'EC-1001',
    });

    await expect(repo.guardar(conductor)).rejects.toThrow(
      LicenciaConductorDuplicada,
    );
  });

  it('detecta cruce de conductor o bus cuando el insert atómico no inserta filas', async () => {
    const asignacion = AsignacionConductor.crear({
      id: 'asig-1',
      companyId: 'comp-a',
      viajeId: 'v-1',
      conductorId: 'cond-1',
      busId: 'bus-1',
      fechaHoraInicio: new Date('2026-12-10T08:00:00Z'),
      fechaHoraFin: new Date('2026-12-10T10:00:00Z'),
    });

    const baseCruceConductor = new BaseDatosPrueba().conRespuestas([
      [], // insert atómico vacío
      [], // buscarAsignacionPorViaje
      [{ existe: true }], // existeCruceConductor
    ]);
    await expect(
      new PostgresConductorRepository(baseCruceConductor).guardarAsignacion(
        asignacion,
      ),
    ).rejects.toThrow(ConductorConViajeCruzado);

    const baseCruceBus = new BaseDatosPrueba().conRespuestas([
      [], // insert atómico vacío
      [], // buscarAsignacionPorViaje
      [{ existe: false }], // existeCruceConductor
    ]);
    await expect(
      new PostgresConductorRepository(baseCruceBus).guardarAsignacion(asignacion),
    ).rejects.toThrow(BusConViajeCruzado);
  });
});
