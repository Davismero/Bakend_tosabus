import * as bcrypt from 'bcrypt';
import { PgDatabase } from '../modules/companies/infrastructure/database';
import { urlPorDefecto } from './migrate';

export const COMPANIA_DEMO_ID = '11111111-1111-4111-8111-111111111111';

export const DATOS_DEMO_TOSABUS = {
  compania: {
    id: COMPANIA_DEMO_ID,
    nombre: 'Cooperativa Demo TosaBus',
    slug: 'tosabus-demo',
  },
  rutas: [
    {
      id: '22222222-2222-4222-8222-222222222001',
      nombre: 'Tosagua - Calceta',
      origen: 'Tosagua',
      destino: 'Calceta',
      paradas: [
        {
          id: '33333333-3333-4333-8333-333333333101',
          nombre: 'Terminal Tosagua',
          direccion: 'Av. 24 de Mayo y Bolívar',
          latitud: -0.784,
          longitud: -80.236,
          orden: 1,
        },
        {
          id: '33333333-3333-4333-8333-333333333102',
          nombre: 'Parque Central Calceta',
          direccion: 'Calle Salinas y 10 de Agosto',
          latitud: -0.846,
          longitud: -80.163,
          orden: 2,
        },
      ],
    },
    {
      id: '22222222-2222-4222-8222-222222222002',
      nombre: 'Tosagua - Chone',
      origen: 'Tosagua',
      destino: 'Chone',
      paradas: [
        {
          id: '33333333-3333-4333-8333-333333333201',
          nombre: 'Terminal Tosagua',
          direccion: 'Av. 24 de Mayo y Bolívar',
          latitud: -0.784,
          longitud: -80.236,
          orden: 1,
        },
        {
          id: '33333333-3333-4333-8333-333333333202',
          nombre: 'Terminal Terrestre Chone',
          direccion: 'Av. Marcos Aray Dueñas',
          latitud: -0.6983,
          longitud: -80.0936,
          orden: 2,
        },
      ],
    },
  ],
  usuarios: [
    {
      id: '44444444-4444-4444-8444-444444444001',
      correo: 'admin@tosabus.demo',
      rol: 'administrador',
      nombre: 'Administrador Demo',
    },
    {
      id: '44444444-4444-4444-8444-444444444002',
      correo: 'superadmin@tosabus.demo',
      rol: 'superadministrador',
      nombre: 'Superadmin Demo',
    },
    {
      id: '44444444-4444-4444-8444-444444444003',
      correo: 'conductor@tosabus.demo',
      rol: 'conductor',
      nombre: 'Conductor Demo',
    },
    {
      id: '44444444-4444-4444-8444-444444444004',
      correo: 'pasajero@tosabus.demo',
      rol: 'pasajero',
      nombre: 'Pasajero Demo',
    },
  ],
  buses: [
    {
      id: '55555555-5555-4555-8555-555555555001',
      placa: 'MAA-1001',
      modelo: 'Hino AK 2024',
      capacidad: 40,
    },
    {
      id: '55555555-5555-4555-8555-555555555002',
      placa: 'MAA-1002',
      modelo: 'Mercedes-Benz OF 1721',
      capacidad: 40,
    },
  ],
} as const;

/**
 * Carga datos de ejemplo realistas e idempotentes para la demo de Tosagua (T-41).
 * Nunca incluye datos reales de personas ni tarjetas.
 */
export async function sembrarDemo(url: string): Promise<void> {
  const base = new PgDatabase(url);
  const claveDemo = process.env.DEMO_USER_PASSWORD ?? 'TosaBusDemo2026!';
  const hash = await bcrypt.hash(claveDemo, 10);

  try {
    await base.sinContexto(
      `INSERT INTO companias (id, nombre, slug, administrador_id, activa)
       VALUES ($1, $2, $3, $4, true)
       ON CONFLICT (id) DO NOTHING`,
      [
        DATOS_DEMO_TOSABUS.compania.id,
        DATOS_DEMO_TOSABUS.compania.nombre,
        DATOS_DEMO_TOSABUS.compania.slug,
        DATOS_DEMO_TOSABUS.usuarios[0].id,
      ],
    );

    for (const u of DATOS_DEMO_TOSABUS.usuarios) {
      await base.conContexto(
        COMPANIA_DEMO_ID,
        `INSERT INTO usuarios (id, correo, "hash_contraseña", company_id, rol, nombre, activo)
         VALUES ($1, $2, $3, $4, $5, $6, true)
         ON CONFLICT (company_id, lower(correo)) DO NOTHING`,
        [u.id, u.correo, hash, COMPANIA_DEMO_ID, u.rol, u.nombre],
      );
    }

    for (const r of DATOS_DEMO_TOSABUS.rutas) {
      await base.conContexto(
        COMPANIA_DEMO_ID,
        `INSERT INTO rutas (id, company_id, nombre, origen, destino, activa)
         VALUES ($1, $2, $3, $4, $5, true)
         ON CONFLICT (id) DO NOTHING`,
        [r.id, COMPANIA_DEMO_ID, r.nombre, r.origen, r.destino],
      );

      for (const p of r.paradas) {
        await base.conContexto(
          COMPANIA_DEMO_ID,
          `INSERT INTO paradas (id, company_id, ruta_id, nombre, direccion, latitud, longitud, orden)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
           ON CONFLICT (id) DO NOTHING`,
          [
            p.id,
            COMPANIA_DEMO_ID,
            r.id,
            p.nombre,
            p.direccion,
            p.latitud,
            p.longitud,
            p.orden,
          ],
        );
      }
    }

    for (const b of DATOS_DEMO_TOSABUS.buses) {
      await base.conContexto(
        COMPANIA_DEMO_ID,
        `INSERT INTO buses (id, company_id, placa, modelo, capacidad, activo)
         VALUES ($1, $2, $3, $4, $5, true)
         ON CONFLICT (id) DO NOTHING`,
        [b.id, COMPANIA_DEMO_ID, b.placa, b.modelo, b.capacidad],
      );
    }
  } finally {
    await base.cerrar();
  }
}

if (require.main === module) {
  void sembrarDemo(urlPorDefecto())
    .then(() => {
      process.stdout.write('Datos de ejemplo de TosaBus cargados correctamente.\n');
    })
    .catch((err) => {
      process.stderr.write(`Error al sembrar demo: ${String(err)}\n`);
      process.exit(1);
    });
}
