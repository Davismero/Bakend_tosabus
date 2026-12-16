import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PgDatabase } from '../modules/companies/infrastructure/database';

/** Migraciones en orden: T-03 a T-16 (RF-01, RF-02, RF-05, RF-07, RF-08, RF-09, RF-11, RF-12, RF-17, RF-32, RF-33, RF-34, RF-38, RF-39, RF-40). */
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
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'fleet',
      'infrastructure',
      'migrations',
      '007_conductores_asignaciones.sql',
    ),
    descripcion: 'conductores y asignaciones con RLS (T-11, RF-33)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'trips',
      'infrastructure',
      'migrations',
      '008_viajes.sql',
    ),
    descripcion: 'viajes con RLS (T-12, RF-34)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'bookings',
      'infrastructure',
      'migrations',
      '009_boletos_reservas.sql',
    ),
    descripcion: 'reservas y boletos con RLS (T-15, RF-11/RF-17)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'bookings',
      'infrastructure',
      'migrations',
      '010_expiracion_reservas.sql',
    ),
    descripcion: 'expiración de reservas sin pago (T-16, RF-12)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'trips',
      'infrastructure',
      'migrations',
      '011_viajes_asignaciones_horario.sql',
    ),
    descripcion: 'fuente de verdad en asignaciones_conductor y viajes.horario_id',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'companies',
      'infrastructure',
      'migrations',
      '012_integridad_compania_fk_compuestas.sql',
    ),
    descripcion: 'integridad entre compañías mediante FK compuestas (RF-40)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'bookings',
      'infrastructure',
      'migrations',
      '013_boletos_tramo_precio.sql',
    ),
    descripcion: 'tramo y precio congelado en boletos con backfill',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'fleet',
      'infrastructure',
      'migrations',
      '014_turnos_sin_cruces_gist.sql',
    ),
    descripcion: 'turnos sin cruces horarios con btree_gist y EXCLUDE',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'companies',
      'infrastructure',
      'migrations',
      '015_consistencia_nombres_timestamps.sql',
    ),
    descripcion: 'consistencia de creado_en/actualizado_en y triggers',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'tracking',
      'infrastructure',
      'migrations',
      '016_ubicaciones_gps.sql',
    ),
    descripcion: 'ubicaciones GPS del conductor con consentimiento y RLS (T-23, RF-24, RF-28)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'payments',
      'infrastructure',
      'migrations',
      '017_pagos.sql',
    ),
    descripcion: 'pagos sin datos de tarjeta con RLS e idempotencia (T-28, RF-17, RF-22)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'notifications',
      'infrastructure',
      'migrations',
      '018_notificaciones.sql',
    ),
    descripcion: 'notificaciones push y tokens FCM con RLS (T-34, RF-29, RF-40)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'auth',
      'infrastructure',
      'migrations',
      '019_perfil_recuperacion.sql',
    ),
    descripcion: 'perfil de usuario y tokens de recuperación con RLS (T-39, T-40, RF-03, RF-04)',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'bookings',
      'infrastructure',
      'migrations',
      '020_asiento_auto_de_pie_y_efectivo.sql',
    ),
    descripcion: 'capacidad de pie en buses, boletos de pie numerados y voucher en efectivo',
  },
  {
    archivo: join(
      __dirname,
      '..',
      'modules',
      'bookings',
      'infrastructure',
      'migrations',
      '021_boletos_categoria_tarifa.sql',
    ),
    descripcion: 'categoría de tarifa y descuento medio pasaje en boletos',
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
