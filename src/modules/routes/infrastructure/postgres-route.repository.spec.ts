import { QueryResultRow } from 'pg';
import { DatabasePort } from '../../companies/infrastructure/database';
import { PostgresRouteRepository } from './postgres-route.repository';

/** Doble de DatabasePort: registra companyId y devuelve filas preparadas. */
class BaseDatosPrueba implements DatabasePort {
  readonly llamadas: Array<{ companyId: string; sql: string; parametros: unknown[] }> = [];
  private filas: QueryResultRow[] = [];

  conFilas(filas: QueryResultRow[]): this {
    this.filas = filas;
    return this;
  }

  async conContexto<T extends QueryResultRow>(
    companyId: string,
    sql: string,
    parametros: unknown[],
  ): Promise<T[]> {
    this.llamadas.push({ companyId, sql, parametros });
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

describe('PostgresRouteRepository (adaptador SQL, RF-40)', () => {
  it('filtra por la compañía del token y devuelve las paradas ordenadas', async () => {
    const base = new BaseDatosPrueba().conFilas([
      {
        id: 'r-1',
        company_id: 'comp-a',
        nombre: 'Tosagua–Chone',
        origen: 'Tosagua',
        destino: 'Chone',
        activa: true,
      },
    ]);
    const repositorio = new PostgresRouteRepository(base);

    await repositorio.buscarPorId('comp-a', 'r-1');

    expect(base.llamadas.length).toBeGreaterThan(0);
    expect(base.llamadas.every((l) => l.companyId === 'comp-a')).toBe(true);
    expect(base.llamadas[0].parametros).toEqual(['comp-a', 'r-1']);
    expect(base.llamadas[0].sql).toContain('company_id = $1');
  });

  it('lista solo activas con orden ascendente por paradas', async () => {
    const base = new BaseDatosPrueba().conFilas([
      {
        id: 'r-1',
        company_id: 'comp-a',
        nombre: 'Ruta',
        origen: 'Tosagua',
        destino: 'Chone',
        activa: true,
      },
    ]);
    const repositorio = new PostgresRouteRepository(base);
    await repositorio.listarActivas('comp-a');
    const sqlListaParadas = base.llamadas.find((l) => l.sql.includes('ORDER BY "orden"'));
    expect(sqlListaParadas).toBeDefined();
    expect(base.llamadas[0].parametros).toEqual(['comp-a']);
  });

  it('usa el contexto de la compañía al reordenar, sin SQL dinámico inseguro', async () => {
    const base = new BaseDatosPrueba();
    const repositorio = new PostgresRouteRepository(base);
    await repositorio.reordenarParadas('comp-a', 'r-1', ['p-2', 'p-1']);
    expect(base.llamadas.every((l) => l.companyId === 'comp-a')).toBe(true);
    expect(base.llamadas[0].sql).toContain('"orden" + 1000000');
    expect(base.llamadas.some((l) => l.parametros.includes('p-2'))).toBe(true);
  });
});

