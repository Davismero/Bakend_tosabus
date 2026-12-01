import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PgDatabase } from '../modules/companies/infrastructure/database';

/** Migraciones en orden: T-03 compañías, T-04 usuarios, T-05 refresh, T-06 rutas, T-07 horarios/tarifas, T-10 buses (RF-01, RF-02, RF-05, RF-07, RF-08, RF-09, RF-32). */
const MIGRACIONES = [
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'companies',
      'infrastructure',
      'migrations',
      '001_companias_rls.sql',
    ),
    descripcion: 'compañías y RLS (T-03)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'auth',
      'infrastructure',
      'migrations',
      '002_usuarios.sql',
    ),
    descripcion: 'usuarios y hash de contraseña (T-04)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'auth',
      'infrastructure',
      'migrations',
      '003_refresh_tokens.sql',
    ),
    descripcion: 'refresh tokens y caducidad de sesión (T-05)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'routes',
      'infrastructure',
      'migrations',
      '004_rutas_paradas.sql',
    ),
    descripcion: 'rutas y paradas con RLS (T-06, RF-05/RF-08)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'schedules',
      'infrastructure',
      'migrations',
      '005_horarios_tarifas.sql',
    ),
    descripcion: 'horarios y tarifas con RLS (T-07, RF-07/RF-09)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'fleet',
      'infrastructure',
      'migrations',
      '006_buses.sql',
    ),
    descripcion: 'buses de flota con RLS (T-10, RF-32)',
  },
] as const;

/** Aplica todas las migraciones SQL. La URL se lee del entorno, nunca del repo. */
export async function migrar(url: string): Promise<void> {
  const base = new PgDatabase(url);
  try {
    for (const migracion of MIGRACIONES) {
      await base.ejecutarScript(readFileSync(migracion.archivo, 'utf8'));
      process.stdout.write(`Migración aplicada (${migracion.descripcion}).\n`);
    }
  } finally {
    await base.cerrar();
  }
}

export function urlPorDefecto(): string {
  return (
    process.env.DATABASE_URL ??
    (process.env.NODE_ENV === 'production'
      ? (() => {
          throw new Error('DATABASE_URL no está definida');
        })()
      : 'postgresql://tosabus:tosabus@localhost:5432/tosabus')
  );
}
