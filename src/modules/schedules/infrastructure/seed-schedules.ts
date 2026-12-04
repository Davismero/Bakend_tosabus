import { randomUUID } from 'node:crypto';
import { config as cargarEnv } from 'dotenv';
import { urlPorDefecto } from '../../../config/migrate';
import { PgDatabase } from '../../companies/infrastructure/database';

/**
 * Datos de ejemplo ficticios pero verosímiles de Tosagua (RF-07, RF-09, §13).
 * NO contienen datos de personas reales y no activan cobros. Los horarios y
 * tarifas se insertan en las rutas de demo creadas por `db:seed:routes`.
 * El companyId se fija en el servidor desde entorno, nunca viene del cliente
 * (RF-40). Idempotente: no duplica si ya existen para la misma ruta/tramo.
 */
interface RutaDemo {
  nombre: string;
  horarios: Array<{ hora: string; dias: number[] }>;
  /** Tramos por índice de parada (1-based) en el sentido de la ruta. */
  tramos: Array<{ origen: number; destino: number; precio: number }>;
}

const HORARIOS_DEMO: RutaDemo[] = [
  {
    nombre: 'Tosagua–Chone',
    horarios: [
      { hora: '06:30', dias: [1, 2, 3, 4, 5, 6] },
      { hora: '09:00', dias: [1, 2, 3, 4, 5, 6] },
      { hora: '14:30', dias: [1, 3, 5] },
    ],
    tramos: [
      { origen: 1, destino: 2, precio: 1.5 },
      { origen: 2, destino: 3, precio: 2.25 },
      { origen: 1, destino: 3, precio: 3.5 },
    ],
  },
  {
    nombre: 'Tosagua–Portoviejo',
    horarios: [
      { hora: '07:00', dias: [1, 2, 3, 4, 5, 6, 7] },
      { hora: '11:00', dias: [2, 4, 6] },
      { hora: '16:00', dias: [1, 3, 5] },
    ],
    tramos: [
      { origen: 1, destino: 2, precio: 2.0 },
      { origen: 2, destino: 3, precio: 2.5 },
      { origen: 1, destino: 3, precio: 4.0 },
    ],
  },
];

/** Inserta horarios y tarifas de demostración en la compañía indicada. */
export async function sembrarHorariosYTarifas(
  companyId: string,
  url: string = urlPorDefecto(),
): Promise<{ horarios: number; tarifas: number }> {
  const base = new PgDatabase(url);
  let horarios = 0;
  let tarifas = 0;
  try {
    for (const ruta of HORARIOS_DEMO) {
      const filasRuta = await base.conContexto<{ id: string }>(
        companyId,
        'SELECT id FROM rutas WHERE company_id = $1 AND nombre = $2',
        [companyId, ruta.nombre],
      );
      if (filasRuta.length === 0) {
        process.stdout.write(
          `Ruta "${ruta.nombre}" no existe; se omite. Ejecuta primero db:seed:routes.\n`,
        );
        continue;
      }
      const rutaId = filasRuta[0].id;

      for (const horario of ruta.horarios) {
        const existentes = await base.conContexto<{ id: string }>(
          companyId,
          `SELECT id FROM horarios
            WHERE company_id = $1 AND ruta_id = $2 AND hora_salida = $3::time`,
          [companyId, rutaId, horario.hora],
        );
        if (existentes.length > 0) {
          continue;
        }
        await base.conContexto(
          companyId,
          `INSERT INTO horarios
             (id, company_id, ruta_id, hora_salida, dias_semana, activo)
           VALUES ($1, $2, $3, $4::time, $5, true)`,
          [randomUUID(), companyId, rutaId, horario.hora, horario.dias],
        );
        horarios += 1;
      }

      const paradas = await base.conContexto<{ id: string }>(
        companyId,
        'SELECT id FROM paradas WHERE company_id = $1 AND ruta_id = $2 ORDER BY "orden"',
        [companyId, rutaId],
      );
      for (const tramo of ruta.tramos) {
        const origenId = paradas[tramo.origen - 1]?.id;
        const destinoId = paradas[tramo.destino - 1]?.id;
        if (!origenId || !destinoId) {
          continue;
        }
        const existentes = await base.conContexto<{ id: string }>(
          companyId,
          `SELECT id FROM tarifas
            WHERE company_id = $1 AND ruta_id = $2
              AND parada_origen_id = $3 AND parada_destino_id = $4`,
          [companyId, rutaId, origenId, destinoId],
        );
        if (existentes.length > 0) {
          continue;
        }
        await base.conContexto(
          companyId,
          `INSERT INTO tarifas
             (id, company_id, ruta_id, parada_origen_id, parada_destino_id,
              precio, moneda, activa, vigente_desde)
           VALUES ($1, $2, $3, $4, $5, $6, 'USD', true, DATE '2026-01-01')`,
          [randomUUID(), companyId, rutaId, origenId, destinoId, tramo.precio],
        );
        tarifas += 1;
      }
    }
    return { horarios, tarifas };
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
  sembrarHorariosYTarifas(companyId)
    .then(({ horarios, tarifas }) => {
      process.stdout.write(
        `Datos de demostración insertados: ${horarios} horarios y ${tarifas} tarifas (ficticios, sin datos de personas reales).\n`,
      );
    })
    .catch((error: unknown) => {
      process.stderr.write(`Error al sembrar horarios y tarifas: ${String(error)}\n`);
      process.exitCode = 1;
    });
}
