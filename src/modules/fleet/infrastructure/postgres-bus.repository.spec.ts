import { QueryResultRow } from 'pg';
import { DatabasePort } from '../../companies/infrastructure/database';
import { PlacaBusDuplicada } from '../application/errores-aplicacion';
import { Bus } from '../domain/bus.entity';
import { PostgresBusRepository } from './postgres-bus.repository';

class BaseDatosPrueba implements DatabasePort {
  readonly llamadas: Array<{ companyId: string; sql: string; parametros: unknown[] }> =
    [];
  private filas: QueryResultRow[] = [];
  private errorAlConsultar: Error | null = null;

  conFilas(filas: QueryResultRow[]): this {
    this.filas = filas;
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
    return this.filas as T[];
  }

  async sinContexto<T extends QueryResultRow>(): Promise<T[]> {
    return this.filas as T[];
  }

  async ejecutarScript(): Promise<void> {
    return undefined;
  }

  async cerrar(): Promise<void> {
    return undefined;
  }
}

describe('PostgresBusRepository (adaptador SQL, T-10 RF-32/RF-40)', () => {
  it('filtra por company_id del token y ordena por placa', async () => {
    const base = new BaseDatosPrueba().conFilas([
      {
        id: 'bus-1',
        company_id: 'comp-a',
        placa: 'PBA-1234',
        modelo: 'MAN',
        capacidad: 40,
        activo: true,
      },
    ]);
    const repositorio = new PostgresBusRepository(base);

    const buses = await repositorio.listar('comp-a', true);

    expect(buses).toHaveLength(1);
    expect(buses[0].numeroPlaca).toBe('PBA-1234');
    expect(base.llamadas[0].companyId).toBe('comp-a');
    expect(base.llamadas[0].sql).toContain('company_id = $1');
    expect(base.llamadas[0].sql).toContain('activo = true');
    expect(base.llamadas[0].parametros).toEqual(['comp-a']);
  });

  it('traduce violación única de placa en PostgreSQL a PlacaBusDuplicada', async () => {
    const errorPg = Object.assign(new Error('duplicate key'), {
      code: '23505',
      constraint: 'buses_compania_placa_unica',
    });
    const base = new BaseDatosPrueba().conError(errorPg);
    const repositorio = new PostgresBusRepository(base);
    const bus = Bus.crear({
      id: 'bus-1',
      companyId: 'comp-a',
      placa: 'PBA-1234',
      modelo: 'MAN',
      capacidad: 40,
    });

    await expect(repositorio.guardar(bus)).rejects.toThrow(PlacaBusDuplicada);
  });
});
