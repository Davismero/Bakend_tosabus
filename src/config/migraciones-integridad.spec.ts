import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Pool } from 'pg';

const RAIZ_SRC = join(__dirname, '..');

const ARCHIVOS_MIGRACION = [
  'modules/companies/infrastructure/migrations/001_companias_rls.sql',
  'modules/auth/infrastructure/migrations/002_usuarios.sql',
  'modules/auth/infrastructure/migrations/003_refresh_tokens.sql',
  'modules/routes/infrastructure/migrations/004_rutas_paradas.sql',
  'modules/schedules/infrastructure/migrations/005_horarios_tarifas.sql',
  'modules/fleet/infrastructure/migrations/006_buses.sql',
  'modules/fleet/infrastructure/migrations/007_conductores_asignaciones.sql',
  'modules/trips/infrastructure/migrations/008_viajes.sql',
  'modules/bookings/infrastructure/migrations/009_boletos_reservas.sql',
  'modules/bookings/infrastructure/migrations/010_expiracion_reservas.sql',
  'modules/trips/infrastructure/migrations/011_viajes_asignaciones_horario.sql',
  'modules/companies/infrastructure/migrations/012_integridad_compania_fk_compuestas.sql',
  'modules/bookings/infrastructure/migrations/013_boletos_tramo_precio.sql',
  'modules/fleet/infrastructure/migrations/014_turnos_sin_cruces_gist.sql',
  'modules/companies/infrastructure/migrations/015_consistencia_nombres_timestamps.sql',
] as const;

function leerMigracion(relativa: string): string {
  return readFileSync(join(RAIZ_SRC, relativa), 'utf8');
}

describe('Migraciones SQL 001 a 015 (estructura y restricciones)', () => {
  it('existen todos los archivos de migración y están registrados en migrate.ts', () => {
    const contenidoRunner = readFileSync(join(__dirname, 'migrate.ts'), 'utf8');
    for (const relativa of ARCHIVOS_MIGRACION) {
      expect(existsSync(join(RAIZ_SRC, relativa))).toBe(true);
      const nombreArchivo = relativa.split('/').pop()!;
      expect(contenidoRunner).toContain(nombreArchivo);
    }
  });

  it('011 conecta asignaciones_conductor -> viajes, sincroniza y agrega viajes.horario_id', () => {
    const sql = leerMigracion(ARCHIVOS_MIGRACION[10]);
    expect(sql).toContain('asignaciones_conductor_viaje_id_fkey');
    expect(sql).toContain('viajes_horario_id_fkey');
    expect(sql).toContain('sincronizar_viaje_desde_asignacion');
  });

  it('012 define UNIQUE (company_id, id) y FK compuestas entre compañías y rutas', () => {
    const sql = leerMigracion(ARCHIVOS_MIGRACION[11]);
    for (const tabla of [
      'usuarios',
      'rutas',
      'paradas',
      'buses',
      'conductores',
      'viajes',
      'boletos',
    ]) {
      expect(sql).toContain(`ALTER TABLE ${tabla} ADD CONSTRAINT`);
      expect(sql).toContain('UNIQUE (company_id, id)');
    }
    expect(sql).toContain('UNIQUE (company_id, ruta_id, id)');
    expect(sql).toContain('tarifas_company_ruta_origen_fkey');
    expect(sql).toContain('tarifas_company_ruta_destino_fkey');
    expect(sql).toContain('tarifas_tramo_distinto');
  });

  it('013 agrega tramo y precio congelado en boletos con validación y backfill', () => {
    const sql = leerMigracion(ARCHIVOS_MIGRACION[12]);
    expect(sql).toContain('parada_origen_id');
    expect(sql).toContain('parada_destino_id');
    expect(sql).toContain('tarifa_id');
    expect(sql).toContain('precio_pagado');
    expect(sql).toContain('validar_tramo_boleto');
    expect(sql).toContain('UPDATE boletos b');
  });

  it('014 instala btree_gist, detecta cruces sin borrar y agrega EXCLUDE USING gist', () => {
    const sql = leerMigracion(ARCHIVOS_MIGRACION[13]);
    expect(sql).toContain('CREATE EXTENSION IF NOT EXISTS btree_gist');
    expect(sql).toContain('asignaciones_rango_valido');
    expect(sql).toContain('asignaciones_sin_cruce_conductor');
    expect(sql).toContain('asignaciones_sin_cruce_bus');
    expect(sql).toContain('EXCLUDE USING gist');
  });

  it('015 unifica creado_en/actualizado_en, agrega triggers y evalúa administrador_id', () => {
    const sql = leerMigracion(ARCHIVOS_MIGRACION[14]);
    expect(sql).toContain('actualizar_marca_tiempo');
    expect(sql).toContain('creado_en');
    expect(sql).toContain('actualizado_en');
    expect(sql).toContain('administrador_id');
  });
});

const dbUrl = process.env.TEST_DATABASE_URL;
const describePg = dbUrl ? describe : describe.skip;

describePg('Integridad en PostgreSQL real (migraciones 001..015)', () => {
  let pool: Pool;

  beforeAll(async () => {
    pool = new Pool({ connectionString: dbUrl });
    await pool.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    for (const relativa of ARCHIVOS_MIGRACION) {
      await pool.query(leerMigracion(relativa));
    }
  });

  afterAll(async () => {
    await pool.end();
  });

  it('rechaza referenciar una fila de otra compañía, asientos duplicados, turnos cruzados y tarifas de otra ruta', async () => {
    const c1 = '10000000-0000-4000-8000-000000000001';
    const c2 = '10000000-0000-4000-8000-000000000002';
    const u1 = '20000000-0000-4000-8000-000000000001';
    const r1 = '30000000-0000-4000-8000-000000000001';
    const r2 = '30000000-0000-4000-8000-000000000002';
    const p1 = '40000000-0000-4000-8000-000000000001';
    const p2 = '40000000-0000-4000-8000-000000000002';
    const p3 = '40000000-0000-4000-8000-000000000003';
    const b1 = '50000000-0000-4000-8000-000000000001';
    const d1 = '60000000-0000-4000-8000-000000000001';
    const v1 = '70000000-0000-4000-8000-000000000001';
    const v2 = '70000000-0000-4000-8000-000000000002';

    await pool.query(`SELECT set_config('app.es_superadmin', 'true', false)`);
    await pool.query(
      `INSERT INTO companias (id, nombre, slug, administrador_id) VALUES ($1,'C1','c1',$3), ($2,'C2','c2',$3)`,
      [c1, c2, u1],
    );
    await pool.query(
      `INSERT INTO usuarios (id, correo, hash_contraseña, company_id, rol) VALUES ($1,'a@c1.ec','hash',$2,'pasajero')`,
      [u1, c1],
    );
    await pool.query(
      `INSERT INTO rutas (id, company_id, nombre, origen, destino) VALUES ($1,$2,'R1','A','B'), ($3,$2,'R2','C','D')`,
      [r1, c1, r2],
    );
    await pool.query(
      `INSERT INTO paradas (id, company_id, ruta_id, nombre, direccion, latitud, longitud, "orden")
       VALUES ($1,$2,$3,'P1','Dir 1',-0.78,-80.23,1),
              ($4,$2,$3,'P2','Dir 2',-0.79,-80.24,2),
              ($5,$2,$6,'P3','Dir 3',-0.80,-80.25,1)`,
      [p1, c1, r1, p2, p3, r2],
    );
    await pool.query(
      `INSERT INTO buses (id, company_id, placa, modelo, capacidad) VALUES ($1,$2,'PAA-1001','Hino',40)`,
      [b1, c1],
    );
    await pool.query(
      `INSERT INTO conductores (id, company_id, nombre, licencia) VALUES ($1,$2,'Juan Perez','LIC-1')`,
      [d1, c1],
    );
    await pool.query(
      `INSERT INTO viajes (id, company_id, ruta_id, fecha_hora_salida, fecha_hora_llegada, precio)
       VALUES ($1,$2,$3,'2026-12-10T08:00:00Z','2026-12-10T10:00:00Z',5.00),
              ($4,$2,$3,'2026-12-10T09:00:00Z','2026-12-10T11:00:00Z',5.00)`,
      [v1, c1, r1, v2],
    );

    // 1. Cross-company FK debe fallar
    await expect(
      pool.query(
        `INSERT INTO paradas (company_id, ruta_id, nombre, direccion, latitud, longitud, "orden")
         VALUES ($1,$2,'X','Y',0,0,1)`,
        [c2, r1],
      ),
    ).rejects.toThrow();

    // 2. Tarifa con parada de otra ruta debe fallar
    await expect(
      pool.query(
        `INSERT INTO tarifas (company_id, ruta_id, parada_origen_id, parada_destino_id, precio)
         VALUES ($1,$2,$3,$4,3.50)`,
        [c1, r1, p1, p3],
      ),
    ).rejects.toThrow();

    // 3. Turno cruzado en asignaciones_conductor debe fallar por EXCLUDE
    await pool.query(
      `INSERT INTO asignaciones_conductor (company_id, viaje_id, conductor_id, bus_id, fecha_hora_inicio, fecha_hora_fin)
       VALUES ($1,$2,$3,$4,'2026-12-10T08:00:00Z','2026-12-10T10:00:00Z')`,
      [c1, v1, d1, b1],
    );
    await expect(
      pool.query(
        `INSERT INTO asignaciones_conductor (company_id, viaje_id, conductor_id, bus_id, fecha_hora_inicio, fecha_hora_fin)
         VALUES ($1,$2,$3,$4,'2026-12-10T09:00:00Z','2026-12-10T11:00:00Z')`,
        [c1, v2, d1, b1],
      ),
    ).rejects.toThrow();

    // 4. Asiento duplicado activo debe fallar
    await pool.query(
      `INSERT INTO boletos (company_id, viaje_id, pasajero_id, numero_asiento, parada_origen_id, parada_destino_id, precio_pagado)
       VALUES ($1,$2,$3,1,$4,$5,5.00)`,
      [c1, v1, u1, p1, p2],
    );
    await expect(
      pool.query(
        `INSERT INTO boletos (company_id, viaje_id, pasajero_id, numero_asiento, parada_origen_id, parada_destino_id, precio_pagado)
         VALUES ($1,$2,$3,1,$4,$5,5.00)`,
        [c1, v1, u1, p1, p2],
      ),
    ).rejects.toThrow();
  });
});
