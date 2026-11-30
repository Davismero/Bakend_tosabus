import { DatabasePort } from '../../companies/infrastructure/database';
import { PostgresRefreshRepository } from './postgres-refresh.repository';

describe('PostgresRefreshRepository (T-05, RF-02)', () => {
  const companyId = 'compania-1';
  const datos = {
    id: 'id-1',
    usuarioId: 'usuario-1',
    companyId,
    jti: 'jti-1',
    expiradoEn: new Date('2026-01-08T00:00:00.000Z'),
  };

  it('guarda y busca el refresh filtrando por compañía (RF-40)', async () => {
    const consultas: { sql: string; parametros: unknown[]; companyId: string }[] =
      [];
    const base: DatabasePort = {
      conContexto: async <T>(compania: string, sql: string, parametros: unknown[]) => {
        consultas.push({ companyId: compania, sql, parametros });
        return [
          {
            id: datos.id,
            usuario_id: datos.usuarioId,
            company_id: datos.companyId,
            jti: datos.jti,
            expirado_en: datos.expiradoEn,
            revocado: false,
          },
        ] as unknown as T[];
      },
      sinContexto: async () => [],
      ejecutarScript: async () => undefined,
      cerrar: async () => undefined,
    };

    const repositorio = new PostgresRefreshRepository(base);
    await repositorio.guardar(datos);
    const encontrado = await repositorio.buscarVigente('jti-1', companyId);

    expect(encontrado).toMatchObject({
      usuarioId: 'usuario-1',
      companyId,
      jti: 'jti-1',
    });
    expect(consultas).toHaveLength(2);
    expect(consultas[0].companyId).toBe(companyId);
    expect(consultas[0].sql).toContain('INSERT INTO refresh_tokens');
    expect(consultas[1].sql).toContain('company_id = $2');
  });

  it('revoca con UPDATE filtrado por jti y compañía', async () => {
    const sentencias: string[] = [];
    const base: DatabasePort = {
      conContexto: async <T>(_compania: string, sql: string) => {
        sentencias.push(sql);
        return [] as unknown as T[];
      },
      sinContexto: async () => [],
      ejecutarScript: async () => undefined,
      cerrar: async () => undefined,
    };
    const repositorio = new PostgresRefreshRepository(base);
    await repositorio.revocar('jti-1', companyId);
    expect(sentencias[0]).toContain('UPDATE refresh_tokens');
    expect(sentencias[0]).toContain('revocado = true');
  });
});
