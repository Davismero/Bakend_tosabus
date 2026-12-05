import { DatabasePort } from '../../companies/infrastructure/database';
import { Usuario } from '../domain/usuario.entity';
import { PostgresUserRepository } from './postgres-user.repository';

/** Doble de base de datos: captura SQL y parámetros, sin PostgreSQL real. */
class BaseDatosPrueba implements DatabasePort {
  readonly llamadas: Array<{
    companyId: string;
    sql: string;
    parametros: unknown[];
  }> = [];
  filas: Record<string, unknown>[] = [];

  async conContexto<T extends Record<string, unknown>>(
    companyId: string,
    sql: string,
    parametros: unknown[],
  ): Promise<T[]> {
    this.llamadas.push({ companyId, sql, parametros });
    return this.filas as T[];
  }

  async sinContexto<T extends Record<string, unknown>>(
    _sql: string,
    _parametros: unknown[],
  ): Promise<T[]> {
    return [] as T[];
  }

  async ejecutarScript(_sql: string): Promise<void> {}
  async cerrar(): Promise<void> {}
}

const usuario = Usuario.restaurar({
  id: '11111111-1111-4111-8111-111111111111',
  correo: 'pasajero@ejemplo.com',
  hashContrasena: '$2b$10$hashDePrueba',
  companyId: 'compania-del-token',
  rol: 'pasajero',
  activo: true,
  creadoEn: new Date('2026-01-01T00:00:00Z'),
});

describe('PostgresUserRepository (RF-01, RF-40)', () => {
  it('guarda con SQL parametrizado y el companyId del contexto', async () => {
    const base = new BaseDatosPrueba();
    base.filas = [
      {
        id: usuario.id,
        correo: usuario.correo,
        hash_contraseña: usuario.hashContrasena,
        company_id: usuario.companyId,
        rol: usuario.rol,
        activo: true,
        creado_en: usuario.creadoEn,
      },
    ];
    const repositorio = new PostgresUserRepository(base, 'compania-del-token');

    const guardado = await repositorio.guardar(usuario);

    expect(guardado.correo).toBe('pasajero@ejemplo.com');
    expect(base.llamadas).toHaveLength(1);
    expect(base.llamadas[0].companyId).toBe('compania-del-token');
    expect(base.llamadas[0].sql).toContain('INSERT INTO usuarios');
    expect(base.llamadas[0].parametros).toEqual([
      usuario.id,
      'pasajero@ejemplo.com',
      usuario.hashContrasena,
      'compania-del-token',
      'pasajero',
      null,
      null,
      true,
    ]);
    expect(base.llamadas[0].sql).not.toContain('pasajero@ejemplo.com');
  });

  it('filtra por company_id al buscar por correo', async () => {
    const base = new BaseDatosPrueba();
    const repositorio = new PostgresUserRepository(base, 'compania-del-token');

    await repositorio.buscarPorCorreo(
      'pasajero@ejemplo.com',
      'compania-del-token',
    );

    expect(base.llamadas[0].sql).toContain('company_id = $1');
    expect(base.llamadas[0].sql).toContain('lower(correo) = lower($2)');
    expect(base.llamadas[0].parametros).toEqual([
      'compania-del-token',
      'pasajero@ejemplo.com',
    ]);
  });

  it('existeCorreo usa el contexto de compañía y no mezcla tenants', async () => {
    const base = new BaseDatosPrueba();
    base.filas = [{ existe: true }];
    const repositorio = new PostgresUserRepository(base, 'compania-del-token');

    const existe = await repositorio.existeCorreo(
      'pasajero@ejemplo.com',
      'compania-del-token',
    );

    expect(existe).toBe(true);
    expect(base.llamadas[0].companyId).toBe('compania-del-token');
    expect(base.llamadas[0].parametros).toEqual([
      'compania-del-token',
      'pasajero@ejemplo.com',
    ]);
  });

  it('devuelve null cuando no hay filas', async () => {
    const repositorio = new PostgresUserRepository(
      new BaseDatosPrueba(),
      'compania-del-token',
    );
    expect(
      await repositorio.buscarPorCorreo('no@ejemplo.com', 'compania-del-token'),
    ).toBeNull();
  });
});
