-- 011: Fuente de verdad en asignaciones_conductor y conexión viajes -> horarios (Parte A.1 y A.4).
-- Idempotente. Se ejecuta después de 010_expiracion_reservas.sql.

-- 1. Hacer nullable bus_id y conductor_id en viajes para que asignaciones_conductor sea la fuente de verdad.
--    Se mantienen sincronizados por trigger como columnas de solo lectura para compatibilidad con T-12.
ALTER TABLE viajes
  ALTER COLUMN bus_id DROP NOT NULL,
  ALTER COLUMN conductor_id DROP NOT NULL;

-- 2. Conectar viajes con horarios (opcional: viajes manuales tienen horario_id NULL).
ALTER TABLE viajes
  ADD COLUMN IF NOT EXISTS horario_id uuid;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'viajes_horario_id_fkey'
  ) THEN
    ALTER TABLE viajes
      ADD CONSTRAINT viajes_horario_id_fkey
      FOREIGN KEY (horario_id) REFERENCES horarios(id) ON DELETE SET NULL;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS viajes_horario_id_idx
  ON viajes (company_id, horario_id)
  WHERE horario_id IS NOT NULL;

-- 3. Convertir asignaciones_conductor.viaje_id en FK hacia viajes(id) manteniendo su unicidad.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'asignaciones_conductor_viaje_id_fkey'
  ) THEN
    ALTER TABLE asignaciones_conductor
      ADD CONSTRAINT asignaciones_conductor_viaje_id_fkey
      FOREIGN KEY (viaje_id) REFERENCES viajes(id) ON DELETE CASCADE;
  END IF;
END $$;

-- 4. Triggers de sincronización: asignaciones_conductor -> viajes (fuente de verdad).
CREATE OR REPLACE FUNCTION sincronizar_viaje_desde_asignacion()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    UPDATE viajes
       SET bus_id = NULL,
           conductor_id = NULL
     WHERE id = OLD.viaje_id
       AND company_id = OLD.company_id;
    RETURN OLD;
  END IF;

  UPDATE viajes
     SET bus_id = NEW.bus_id,
         conductor_id = NEW.conductor_id
   WHERE id = NEW.viaje_id
     AND company_id = NEW.company_id;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_sincronizar_viaje_desde_asignacion ON asignaciones_conductor;
CREATE TRIGGER trg_sincronizar_viaje_desde_asignacion
  AFTER INSERT OR UPDATE OR DELETE ON asignaciones_conductor
  FOR EACH ROW
  EXECUTE FUNCTION sincronizar_viaje_desde_asignacion();

-- 5. Si existe asignación en asignaciones_conductor, impedir divergencia manual en viajes.
CREATE OR REPLACE FUNCTION proteger_asignacion_en_viajes()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  asig RECORD;
BEGIN
  IF pg_trigger_depth() > 1 THEN
    RETURN NEW;
  END IF;

  SELECT bus_id, conductor_id
    INTO asig
    FROM asignaciones_conductor
   WHERE company_id = NEW.company_id
     AND viaje_id = NEW.id;

  IF FOUND THEN
    NEW.bus_id := asig.bus_id;
    NEW.conductor_id := asig.conductor_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_proteger_asignacion_en_viajes ON viajes;
CREATE TRIGGER trg_proteger_asignacion_en_viajes
  BEFORE UPDATE OF bus_id, conductor_id ON viajes
  FOR EACH ROW
  EXECUTE FUNCTION proteger_asignacion_en_viajes();
