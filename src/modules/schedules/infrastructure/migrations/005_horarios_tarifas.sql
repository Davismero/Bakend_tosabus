-- T-07: horarios y tarifas (RF-07, RF-08, RF-09, RF-40).
-- Se ejecuta después de 004_rutas_paradas.sql. Idempotente.
-- El contexto de compañía se fija por transacción con set_config('app.company_id', ..., true).

CREATE TABLE IF NOT EXISTS horarios (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  ruta_id        uuid NOT NULL REFERENCES rutas(id) ON DELETE CASCADE,
  hora_salida    time NOT NULL,
  dias_semana    integer[] NOT NULL CHECK (cardinality(dias_semana) > 0),
  activo         boolean NOT NULL DEFAULT true,
  vigente_desde  date,
  vigente_hasta  date,
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT horarios_vigencia_valida
    CHECK (vigente_desde IS NULL OR vigente_hasta IS NULL OR vigente_desde <= vigente_hasta)
);

CREATE TABLE IF NOT EXISTS tarifas (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id        uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  ruta_id           uuid NOT NULL REFERENCES rutas(id) ON DELETE CASCADE,
  parada_origen_id  uuid NOT NULL REFERENCES paradas(id) ON DELETE CASCADE,
  parada_destino_id uuid NOT NULL REFERENCES paradas(id) ON DELETE CASCADE,
  precio            numeric(10,2) NOT NULL CHECK (precio > 0),
  moneda            text NOT NULL DEFAULT 'USD',
  vigente_desde     date,
  vigente_hasta     date,
  activa            boolean NOT NULL DEFAULT true,
  created_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tarifas_tramo_distinto CHECK (parada_origen_id <> parada_destino_id),
  CONSTRAINT tarifas_vigencia_valida
    CHECK (vigente_desde IS NULL OR vigente_hasta IS NULL OR vigente_desde <= vigente_hasta)
);

COMMENT ON COLUMN horarios.company_id IS
  'Compañía del token JWT del servidor, nunca del cliente (RF-40).';
COMMENT ON COLUMN horarios.dias_semana IS
  'Días de la semana: 1 = domingo ... 7 = sábado (convención PostgreSQL).';
COMMENT ON COLUMN tarifas.company_id IS
  'Compañía del token JWT del servidor, nunca del cliente (RF-40).';
COMMENT ON COLUMN tarifas.precio IS
  'Precio positivo del tramo; configurado en la base de datos, nunca en código (§11).';
COMMENT ON TABLE tarifas IS
  'Tarifas por tramo con vigencia. Un cambio se publica con otra fila vigente para no alterar reservas antiguas (RF-09).';

CREATE INDEX IF NOT EXISTS horarios_company_id_idx ON horarios (company_id);
CREATE INDEX IF NOT EXISTS horarios_ruta_id_idx ON horarios (ruta_id);
CREATE INDEX IF NOT EXISTS horarios_company_ruta_activo_idx
  ON horarios (company_id, ruta_id, activo);
CREATE INDEX IF NOT EXISTS horarios_ruta_hora_idx ON horarios (ruta_id, hora_salida);
CREATE INDEX IF NOT EXISTS tarifas_company_id_idx ON tarifas (company_id);
CREATE INDEX IF NOT EXISTS tarifas_ruta_id_idx ON tarifas (ruta_id);
CREATE INDEX IF NOT EXISTS tarifas_company_ruta_idx ON tarifas (company_id, ruta_id);
CREATE INDEX IF NOT EXISTS tarifas_tramo_vigencia_idx
  ON tarifas (company_id, ruta_id, parada_origen_id, parada_destino_id, vigente_desde);

-- Row Level Security: refuerzo del aislamiento aunque se olvide el filtro (RF-40).
ALTER TABLE horarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE tarifas ENABLE ROW LEVEL SECURITY;
ALTER TABLE horarios FORCE ROW LEVEL SECURITY;
ALTER TABLE tarifas FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS horarios_por_compania ON horarios;
CREATE POLICY horarios_por_compania
  ON horarios FOR ALL
  USING (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  )
  WITH CHECK (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  );

DROP POLICY IF EXISTS tarifas_por_compania ON tarifas;
CREATE POLICY tarifas_por_compania
  ON tarifas FOR ALL
  USING (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  )
  WITH CHECK (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  );
