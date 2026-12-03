-- T-12: programación de viajes de la flota (RF-34, RF-40).
-- Se ejecuta después de 007_conductores_asignaciones.sql. Idempotente.
-- El contexto de compañía se fija por transacción con set_config('app.company_id', ..., true).

CREATE TABLE IF NOT EXISTS viajes (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id        uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  ruta_id           uuid NOT NULL,
  bus_id            uuid NOT NULL REFERENCES buses(id) ON DELETE RESTRICT,
  conductor_id      uuid NOT NULL REFERENCES conductores(id) ON DELETE RESTRICT,
  fecha_hora_salida timestamptz NOT NULL,
  fecha_hora_llegada timestamptz NOT NULL,
  precio            numeric(10,2) NOT NULL DEFAULT 0,
  moneda            text NOT NULL DEFAULT 'USD',
  estado            text NOT NULL DEFAULT 'programado',
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT viajes_rango_valido CHECK (fecha_hora_llegada > fecha_hora_salida),
  CONSTRAINT viajes_estado_valido CHECK (estado IN ('programado', 'en_curso', 'completado', 'cancelado'))
);

COMMENT ON COLUMN viajes.company_id IS
  'Compañía del token JWT del servidor, nunca del cliente (RF-40).';
COMMENT ON COLUMN viajes.ruta_id IS
  'ID de la ruta asignada al viaje.';
COMMENT ON COLUMN viajes.bus_id IS
  'ID del bus asignado al viaje.';
COMMENT ON COLUMN viajes.conductor_id IS
  'ID del conductor asignado al viaje.';
COMMENT ON COLUMN viajes.precio IS
  'Precio del pasaje en la moneda indicada.';
COMMENT ON COLUMN viajes.moneda IS
  'Código ISO 4217 de la moneda (ej. USD).';
COMMENT ON COLUMN viajes.estado IS
  'Estado del viaje: programado, en_curso, completado, cancelado.';

CREATE INDEX IF NOT EXISTS viajes_company_id_idx ON viajes (company_id);
CREATE INDEX IF NOT EXISTS viajes_company_estado_idx ON viajes (company_id, estado);
CREATE INDEX IF NOT EXISTS viajes_bus_fecha_idx ON viajes (bus_id, fecha_hora_salida, fecha_hora_llegada);
CREATE INDEX IF NOT EXISTS viajes_conductor_fecha_idx ON viajes (conductor_id, fecha_hora_salida, fecha_hora_llegada);
CREATE INDEX IF NOT EXISTS viajes_company_ruta_fecha_idx ON viajes (company_id, ruta_id, fecha_hora_salida);

-- Row Level Security: refuerzo del aislamiento aunque se olvide el filtro (RF-40).
ALTER TABLE viajes ENABLE ROW LEVEL SECURITY;
ALTER TABLE viajes FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS viajes_por_compania ON viajes;
CREATE POLICY viajes_por_compania
  ON viajes FOR ALL
  USING (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  )
  WITH CHECK (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  );
