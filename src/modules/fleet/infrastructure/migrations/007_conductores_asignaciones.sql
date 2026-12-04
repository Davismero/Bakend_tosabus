-- T-11: gestión de conductores y asignación a viajes sin cruces (RF-33, RF-40).
-- Se ejecuta después de 006_buses.sql. Idempotente.
-- El contexto de compañía se fija por transacción con set_config('app.company_id', ..., true).

CREATE TABLE IF NOT EXISTS conductores (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  usuario_id  uuid,
  nombre      text NOT NULL,
  licencia    text NOT NULL,
  telefono    text,
  activo      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN conductores.company_id IS
  'Compañía del token JWT del servidor, nunca del cliente (RF-40).';
COMMENT ON COLUMN conductores.usuario_id IS
  'Identificador opcional del usuario con rol conductor en auth (sin join entre módulos).';

-- Una licencia por compañía sin distinción de mayúsculas/minúsculas (RF-33, RF-40).
CREATE UNIQUE INDEX IF NOT EXISTS conductores_compania_licencia_unica
  ON conductores (company_id, upper(licencia));

CREATE INDEX IF NOT EXISTS conductores_company_id_idx ON conductores (company_id);
CREATE INDEX IF NOT EXISTS conductores_company_activo_idx ON conductores (company_id, activo);

-- Asignaciones de conductor + bus a viajes con ventana horaria (RF-33).
CREATE TABLE IF NOT EXISTS asignaciones_conductor (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id        uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  viaje_id          uuid NOT NULL,
  conductor_id      uuid NOT NULL REFERENCES conductores(id) ON DELETE CASCADE,
  bus_id            uuid NOT NULL REFERENCES buses(id) ON DELETE RESTRICT,
  fecha_hora_inicio timestamptz NOT NULL,
  fecha_hora_fin    timestamptz NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT asignaciones_rango_valido CHECK (fecha_hora_fin > fecha_hora_inicio),
  CONSTRAINT asignaciones_viaje_unico UNIQUE (company_id, viaje_id)
);

CREATE INDEX IF NOT EXISTS asignaciones_conductor_rango_idx
  ON asignaciones_conductor (company_id, conductor_id, fecha_hora_inicio, fecha_hora_fin);
CREATE INDEX IF NOT EXISTS asignaciones_bus_rango_idx
  ON asignaciones_conductor (company_id, bus_id, fecha_hora_inicio, fecha_hora_fin);

-- Row Level Security: refuerzo del aislamiento aunque se olvide el filtro (RF-40).
ALTER TABLE conductores ENABLE ROW LEVEL SECURITY;
ALTER TABLE conductores FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS conductores_por_compania ON conductores;
CREATE POLICY conductores_por_compania
  ON conductores FOR ALL
  USING (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  )
  WITH CHECK (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  );

ALTER TABLE asignaciones_conductor ENABLE ROW LEVEL SECURITY;
ALTER TABLE asignaciones_conductor FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS asignaciones_conductor_por_compania ON asignaciones_conductor;
CREATE POLICY asignaciones_conductor_por_compania
  ON asignaciones_conductor FOR ALL
  USING (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  )
  WITH CHECK (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  );
