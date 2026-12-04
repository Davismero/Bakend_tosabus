import { DatabasePort } from '../../companies/infrastructure/database';
import { Horario } from '../domain/horario.entity';
import { ScheduleRepository } from '../domain/schedule.repository';
import { Tarifa } from '../domain/tarifa.entity';
import { fechaDesdeTexto } from '../domain/vigencia';

interface FilaHorario {
  id: string;
  company_id: string;
  ruta_id: string;
  hora_salida: string;
  dias_semana: number[];
  activo: boolean;
  vigente_desde: Date | string | null;
  vigente_hasta: Date | string | null;
}

interface FilaTarifa {
  id: string;
  company_id: string;
  ruta_id: string;
  parada_origen_id: string;
  parada_destino_id: string;
  precio: string | number;
  moneda: string;
  activa: boolean;
  vigente_desde: Date | string | null;
  vigente_hasta: Date | string | null;
}

const COLUMNAS_HORARIO =
  'id, company_id, ruta_id, hora_salida, dias_semana, activo, vigente_desde, vigente_hasta';
const COLUMNAS_TARIFA =
  'id, company_id, ruta_id, parada_origen_id, parada_destino_id, precio, moneda, activa, vigente_desde, vigente_hasta';

/** Convierte una columna `date` de PostgreSQL en un texto YYYY-MM-DD o null. */
function fechaSql(valor: Date | string | null): string | null {
  if (valor === null || valor === undefined) {
    return null;
  }
  if (typeof valor === 'string') {
    return valor.slice(0, 10);
  }
  // `pg` devuelve `date` como Date a medianoche en hora local; se usa UTC para
  // evitar desplazamientos de día entre zonas horarias.
  return new Date(
    Date.UTC(valor.getFullYear(), valor.getMonth(), valor.getDate()),
  )
    .toISOString()
    .slice(0, 10);
}

function aHorario(fila: FilaHorario): Horario {
  return Horario.restaurar({
    id: fila.id,
    companyId: fila.company_id,
    rutaId: fila.ruta_id,
    horaSalida: fila.hora_salida.slice(0, 5),
    diasSemana: fila.dias_semana,
    activo: fila.activo,
    vigenteDesde: fechaDesdeTexto(fechaSql(fila.vigente_desde)),
    vigenteHasta: fechaDesdeTexto(fechaSql(fila.vigente_hasta)),
  });
}

function aTarifa(fila: FilaTarifa): Tarifa {
  return Tarifa.restaurar({
    id: fila.id,
    companyId: fila.company_id,
    rutaId: fila.ruta_id,
    paradaOrigenId: fila.parada_origen_id,
    paradaDestinoId: fila.parada_destino_id,
    precio: Number(fila.precio),
    moneda: fila.moneda,
    activa: fila.activa,
    vigenteDesde: fechaDesdeTexto(fechaSql(fila.vigente_desde)),
    vigenteHasta: fechaDesdeTexto(fechaSql(fila.vigente_hasta)),
  });
}

/**
 * Adaptador de salida PostgreSQL del repositorio de horarios y tarifas (T-07).
 * Usa `DatabasePort.conContexto` de T-03: fija `app.company_id` desde el JWT y
 * activa RLS. Además filtra explícitamente por company_id (RF-40).
 */
export class PostgresScheduleRepository implements ScheduleRepository {
  constructor(private readonly base: DatabasePort) {}

  async listarHorarios(
    companyId: string,
    rutaId: string,
    fecha: Date,
  ): Promise<Horario[]> {
    const filas = await this.base.conContexto<FilaHorario>(
      companyId,
      `SELECT ${COLUMNAS_HORARIO} FROM horarios
        WHERE company_id = $1 AND ruta_id = $2 AND activo = true
          AND (vigente_desde IS NULL OR vigente_desde <= $3::date)
          AND (vigente_hasta IS NULL OR vigente_hasta >= $3::date)
        ORDER BY hora_salida`,
      [companyId, rutaId, fechaSql(fecha)],
    );
    // Los días de semana se filtran en dominio (sin lógica de fechas en SQL).
    const diaSemana = fecha.getUTCDay() + 1;
    return filas
      .map(aHorario)
      .filter((horario) => horario.aplicaElDia(diaSemana));
  }

  async buscarHorarioPorId(
    companyId: string,
    id: string,
  ): Promise<Horario | null> {
    const filas = await this.base.conContexto<FilaHorario>(
      companyId,
      `SELECT ${COLUMNAS_HORARIO} FROM horarios WHERE company_id = $1 AND id = $2`,
      [companyId, id],
    );
    return filas.length > 0 ? aHorario(filas[0]) : null;
  }

  async guardarHorario(horario: Horario): Promise<Horario> {
    const filas = await this.base.conContexto<FilaHorario>(
      horario.companyId,
      `INSERT INTO horarios
         (id, company_id, ruta_id, hora_salida, dias_semana, activo, vigente_desde, vigente_hasta)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING ${COLUMNAS_HORARIO}`,
      [
        horario.id,
        horario.companyId,
        horario.rutaId,
        horario.hora,
        horario.dias,
        horario.estaActivo,
        fechaSql(horario.inicioVigencia),
        fechaSql(horario.finVigencia),
      ],
    );
    return aHorario(filas[0]);
  }

  async actualizarHorario(horario: Horario): Promise<Horario | null> {
    const filas = await this.base.conContexto<FilaHorario>(
      horario.companyId,
      `UPDATE horarios
          SET hora_salida = $2, dias_semana = $3, vigente_desde = $4, vigente_hasta = $5
        WHERE company_id = $1 AND id = $6
        RETURNING ${COLUMNAS_HORARIO}`,
      [
        horario.companyId,
        horario.hora,
        horario.dias,
        fechaSql(horario.inicioVigencia),
        fechaSql(horario.finVigencia),
        horario.id,
      ],
    );
    return filas.length > 0 ? aHorario(filas[0]) : null;
  }

  async desactivarHorario(
    companyId: string,
    id: string,
  ): Promise<Horario | null> {
    const filas = await this.base.conContexto<FilaHorario>(
      companyId,
      `UPDATE horarios SET activo = false
        WHERE company_id = $1 AND id = $2
        RETURNING ${COLUMNAS_HORARIO}`,
      [companyId, id],
    );
    return filas.length > 0 ? aHorario(filas[0]) : null;
  }

  async listarTarifas(companyId: string, rutaId: string): Promise<Tarifa[]> {
    const filas = await this.base.conContexto<FilaTarifa>(
      companyId,
      `SELECT ${COLUMNAS_TARIFA} FROM tarifas
        WHERE company_id = $1 AND ruta_id = $2
        ORDER BY vigente_desde NULLS FIRST, parada_origen_id`,
      [companyId, rutaId],
    );
    return filas.map(aTarifa);
  }

  async buscarTarifaVigente(
    companyId: string,
    rutaId: string,
    paradaOrigenId: string,
    paradaDestinoId: string,
    fecha: Date,
  ): Promise<Tarifa | null> {
    // Ordenar por inicio de vigencia descendente elige el precio más reciente
    // cuando hay varias tarifas solapadas (RF-09).
    const filas = await this.base.conContexto<FilaTarifa>(
      companyId,
      `SELECT ${COLUMNAS_TARIFA} FROM tarifas
        WHERE company_id = $1 AND ruta_id = $2
          AND parada_origen_id = $3 AND parada_destino_id = $4
          AND activa = true
          AND (vigente_desde IS NULL OR vigente_desde <= $5::date)
          AND (vigente_hasta IS NULL OR vigente_hasta >= $5::date)
        ORDER BY vigente_desde DESC NULLS LAST
        LIMIT 1`,
      [
        companyId,
        rutaId,
        paradaOrigenId,
        paradaDestinoId,
        fechaSql(fecha),
      ],
    );
    return filas.length > 0 ? aTarifa(filas[0]) : null;
  }

  async buscarTarifaPorId(
    companyId: string,
    id: string,
  ): Promise<Tarifa | null> {
    const filas = await this.base.conContexto<FilaTarifa>(
      companyId,
      `SELECT ${COLUMNAS_TARIFA} FROM tarifas WHERE company_id = $1 AND id = $2`,
      [companyId, id],
    );
    return filas.length > 0 ? aTarifa(filas[0]) : null;
  }

  async guardarTarifa(tarifa: Tarifa): Promise<Tarifa> {
    const filas = await this.base.conContexto<FilaTarifa>(
      tarifa.companyId,
      `INSERT INTO tarifas
         (id, company_id, ruta_id, parada_origen_id, parada_destino_id,
          precio, moneda, activa, vigente_desde, vigente_hasta)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       RETURNING ${COLUMNAS_TARIFA}`,
      [
        tarifa.id,
        tarifa.companyId,
        tarifa.rutaId,
        tarifa.paradaOrigenId,
        tarifa.paradaDestinoId,
        tarifa.valor,
        tarifa.divisa,
        tarifa.estaActiva,
        fechaSql(tarifa.inicioVigencia),
        fechaSql(tarifa.finVigencia),
      ],
    );
    return aTarifa(filas[0]);
  }

  async actualizarTarifa(tarifa: Tarifa): Promise<Tarifa | null> {
    const filas = await this.base.conContexto<FilaTarifa>(
      tarifa.companyId,
      `UPDATE tarifas
          SET precio = $2, moneda = $3, vigente_desde = $4, vigente_hasta = $5
        WHERE company_id = $1 AND id = $6
        RETURNING ${COLUMNAS_TARIFA}`,
      [
        tarifa.companyId,
        tarifa.valor,
        tarifa.divisa,
        fechaSql(tarifa.inicioVigencia),
        fechaSql(tarifa.finVigencia),
        tarifa.id,
      ],
    );
    return filas.length > 0 ? aTarifa(filas[0]) : null;
  }

  async desactivarTarifa(
    companyId: string,
    id: string,
  ): Promise<Tarifa | null> {
    const filas = await this.base.conContexto<FilaTarifa>(
      companyId,
      `UPDATE tarifas SET activa = false
        WHERE company_id = $1 AND id = $2
        RETURNING ${COLUMNAS_TARIFA}`,
      [companyId, id],
    );
    return filas.length > 0 ? aTarifa(filas[0]) : null;
  }
}
