import { randomUUID } from 'node:crypto';
import { config as cargarEnv } from 'dotenv';
import { urlPorDefecto } from '../../../config/migrate';
import { PgDatabase } from '../../companies/infrastructure/database';

/**
 * Datos de ejemplo ficticios pero verosímiles de Tosagua (RF-05, RF-13, §13).
 * NO contienen datos de personas reales. Los cobros reales no están activados.
 * Se insertan en la compañía DEFAULT_COMPANY_ID usando el puerto con RLS:
 * el companyId se fija en el servidor desde entorno, nunca viene del cliente (RF-40).
 *
 * Rutas y paradas de ejemplo (los horarios y tarifas llegan en T-07).
 */
const RUTAS_DEMO: Array<{
  nombre: string;
  origen: string;
  destino: string;
  paradas: Array<{ nombre: string; direccion: string; latitud: number; longitud: number }>;
}> = [
  {
    nombre: 'Tosagua–Chone',
    origen: 'Tosagua',
    destino: 'Chone',
    paradas: [
      { nombre: 'Terminal de Tosagua', direccion: 'Av. 24 de Mayo y Sucre', latitud: -1.0436, longitud: -80.1581 },
      { nombre: 'Sector La Paz', direccion: 'Av. Eloy Alfaro', latitud: -1.0512, longitud: -80.1643 },
      { nombre: 'Parada de Chone', direccion: 'Av. Amazonas y Bolívar', latitud: -0.6917, longitud: -80.3553 },
    ],
  },
  {
    nombre: 'Tosagua–Portoviejo',
    origen: 'Tosagua',
    destino: 'Portoviejo',
    paradas: [
      { nombre: 'Terminal de Tosagua', direccion: 'Av. 24 de Mayo y Sucre', latitud: -1.0436, longitud: -80.1581 },
      { nombre: 'Parada de Junín', direccion: 'Vía Tosagua–Portoviejo km 12', latitud: -1.0108, longitud: -80.2872 },
      { nombre: 'Terminal de Portoviejo', direccion: 'Av. Universitaria', latitud: -1.0546, longitud: -80.4516 },
    ],
  },
];

/** Inserta las rutas de demo en la compañía indicada. Idempotente por nombre. */
export async function sembrarRutas(
  companyId: string,
  url: string = urlPorDefecto(),
): Promise<number> {
  const base = new PgDatabase(url);
  let insertadas = 0;
  try {
    for (const ruta of RUTAS_DEMO) {
      const existentes = await base.conContexto<{ id: string }>(
        companyId,
        'SELECT id FROM rutas WHERE company_id = $1 AND nombre = $2',
        [companyId, ruta.nombre],
      );
      if (existentes.length > 0) {
        continue;
      }
      const id = randomUUID();
      await base.conContexto(
        companyId,
        `INSERT INTO rutas (id, company_id, nombre, origen, destino, activa)
         VALUES ($1, $2, $3, $4, $5, true)`,
        [id, companyId, ruta.nombre, ruta.origen, ruta.destino],
      );
      let orden = 1;
      for (const parada of ruta.paradas) {
        await base.conContexto(
          companyId,
          `INSERT INTO paradas
             (id, company_id, ruta_id, nombre, direccion, latitud, longitud, "orden")
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            randomUUID(),
            companyId,
            id,
            parada.nombre,
            parada.direccion,
            parada.latitud,
            parada.longitud,
            orden,
          ],
        );
        orden += 1;
      }
      insertadas += 1;
    }
    return insertadas;
  } finally {
    await base.cerrar();
  }
}

if (require.main === module) {
  cargarEnv();
  const companyId = process.env.DEFAULT_COMPANY_ID;
  if (!companyId) {
    throw new Error('DEFAULT_COMPANY_ID no está definido en el entorno');
  }
  sembrarRutas(companyId)
    .then((n) => {
      process.stdout.write(
        `Datos de demostración insertados: ${n} rutas (ficticias, sin datos de personas reales).\n`,
      );
    })
    .catch((error: unknown) => {
      process.stderr.write(`Error al sembrar rutas: ${String(error)}\n`);
      process.exitCode = 1;
    });
}
