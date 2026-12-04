-- 014: Turnos sin cruces horarios mediante btree_gist y EXCLUDE (Parte A.5).
-- Idempotente. Se ejecuta después de 013_boletos_tramo_precio.sql.

CREATE EXTENSION IF NOT EXISTS btree_gist;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asignaciones_rango_valido') THEN
    ALTER TABLE asignaciones_conductor
      ADD CONSTRAINT asignaciones_rango_valido
      CHECK (fecha_hora_fin > fecha_hora_inicio);
  END IF;
END $$;

-- Detectar y reportar cruces existentes sin borrarlos antes de crear EXCLUDE.
DO $$
DECLARE
  cruce RECORD;
  total_cruces integer := 0;
BEGIN
  FOR cruce IN
    SELECT 'conductor' AS tipo, a.company_id, a.id AS asignacion_a, b.id AS asignacion_b,
           a.conductor_id AS recurso_id
      FROM asignaciones_conductor a
      JOIN asignaciones_conductor b
        ON a.company_id = b.company_id
       AND a.conductor_id = b.conductor_id
       AND a.id < b.id
       AND tstzrange(a.fecha_hora_inicio, a.fecha_hora_fin, '[)')
        && tstzrange(b.fecha_hora_inicio, b.fecha_hora_fin, '[)')
    UNION ALL
    SELECT 'bus' AS tipo, a.company_id, a.id AS asignacion_a, b.id AS asignacion_b,
           a.bus_id AS recurso_id
      FROM asignaciones_conductor a
      JOIN asignaciones_conductor b
        ON a.company_id = b.company_id
       AND a.bus_id = b.bus_id
       AND a.id < b.id
       AND tstzrange(a.fecha_hora_inicio, a.fecha_hora_fin, '[)')
        && tstzrange(b.fecha_hora_inicio, b.fecha_hora_fin, '[)')
  LOOP
    total_cruces := total_cruces + 1;
    RAISE NOTICE 'Cruce detectado (%): company_id=%, recurso=%, asignacion_a=%, asignacion_b=%',
      cruce.tipo, cruce.company_id, cruce.recurso_id, cruce.asignacion_a, cruce.asignacion_b;
  END LOOP;

  IF total_cruces > 0 THEN
    RAISE EXCEPTION 'Se detectaron % cruces horarios en asignaciones_conductor; resuélvalos manualmente antes de aplicar EXCLUDE.', total_cruces;
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asignaciones_sin_cruce_conductor') THEN
    ALTER TABLE asignaciones_conductor
      ADD CONSTRAINT asignaciones_sin_cruce_conductor
      EXCLUDE USING gist (
        company_id WITH =,
        conductor_id WITH =,
        tstzrange(fecha_hora_inicio, fecha_hora_fin, '[)') WITH &&
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asignaciones_sin_cruce_bus') THEN
    ALTER TABLE asignaciones_conductor
      ADD CONSTRAINT asignaciones_sin_cruce_bus
      EXCLUDE USING gist (
        company_id WITH =,
        bus_id WITH =,
        tstzrange(fecha_hora_inicio, fecha_hora_fin, '[)') WITH &&
      );
  END IF;
END $$;
