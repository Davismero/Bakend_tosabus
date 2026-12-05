-- T-10: gestión de buses de la flota (RF-32, RF-40).
-- Se ejecuta antes de 007_conductores_asignaciones.sql. Idempotente.
-- El contexto de compañía se fija por transacción con set_config('app.company_id', ..., true).

CREATE TABLE IF NOT EXISTS buses (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  placa       text NOT NULL,
  modelo      text NOT NULL,
  capacidad   integer NOT NULL,
  activo      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN buses.company_id IS
  'Compañía del token JWT del servidor, nunca del cliente (RF-40).';
COMMENT ON COLUMN buses.placa IS
  'Placa del bus, única por compañía.';
COMMENT ON COLUMN buses.capacidad IS
  'Número de asientos disponibles del bus.';

-- Una placa por compañía sin distinción de mayúsculas/minúsculas (RF-32, RF-40).
CREATE UNIQUE INDEX IF NOT EXISTS buses_compania_placa_unica
  ON buses (company_id, upper(placa));

CREATE INDEX IF NOT EXISTS buses_company_id_idx ON buses (company_id);
CREATE INDEX IF NOT EXISTS buses_company_activo_idx ON buses (company_id, activo);

-- Row Level Security: refuerzo del aislamiento aunque se olvide el filtro (RF-40).
ALTER TABLE buses ENABLE ROW LEVEL SECURITY;
ALTER TABLE buses FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS buses_por_compania ON buses;
CREATE POLICY buses_por_compania
  ON buses FOR ALL
  USING (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  )
  WITH CHECK (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  );
