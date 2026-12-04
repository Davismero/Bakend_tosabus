-- T-06: rutas y paradas (RF-05, RF-08, RF-40).
-- Se ejecuta después de 003_refresh_tokens.sql. Idempotente.
-- NOTA (T-07): los horarios y las tarifas NO se crean aquí; llegarán en T-07.
-- El contexto de compañía se fija por transacción con set_config('app.company_id', ..., true).

CREATE TABLE IF NOT EXISTS rutas (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  nombre      text NOT NULL,
  origen      text NOT NULL,
  destino     text NOT NULL,
  activa      boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS paradas (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  ruta_id     uuid NOT NULL REFERENCES rutas(id) ON DELETE CASCADE,
  nombre      text NOT NULL,
  direccion   text NOT NULL,
  latitud     numeric(10,7) NOT NULL,
  longitud    numeric(10,7) NOT NULL,
  "orden"     integer NOT NULL CHECK ("orden" >= 1),
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT paradas_ruta_orden_unico UNIQUE (ruta_id, "orden")
);

COMMENT ON COLUMN rutas.company_id IS
  'Compañía del token JWT del servidor, nunca del cliente (RF-40).';
COMMENT ON COLUMN paradas."orden" IS
  'Posición de la parada dentro de la ruta; empieza en 1 y es única por ruta (RF-05).';
COMMENT ON TABLE paradas IS
  'Paradas de las rutas. Latitud y longitud en grados decimales (RF-05). Sin datos de personas reales.';

CREATE INDEX IF NOT EXISTS rutas_company_id_idx ON rutas (company_id);
CREATE INDEX IF NOT EXISTS rutas_company_activa_idx ON rutas (company_id, activa);
CREATE INDEX IF NOT EXISTS paradas_company_id_idx ON paradas (company_id);
CREATE INDEX IF NOT EXISTS paradas_ruta_id_idx ON paradas (ruta_id);
CREATE INDEX IF NOT EXISTS paradas_ruta_orden_idx ON paradas (ruta_id, "orden");

-- Row Level Security: refuerzo del aislamiento aunque se olvide el filtro (RF-40).
ALTER TABLE rutas ENABLE ROW LEVEL SECURITY;
ALTER TABLE paradas ENABLE ROW LEVEL SECURITY;
ALTER TABLE rutas FORCE ROW LEVEL SECURITY;
ALTER TABLE paradas FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS rutas_por_compania ON rutas;
CREATE POLICY rutas_por_compania
  ON rutas FOR ALL
  USING (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  )
  WITH CHECK (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  );

DROP POLICY IF EXISTS paradas_por_compania ON paradas;
CREATE POLICY paradas_por_compania
  ON paradas FOR ALL
  USING (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  )
  WITH CHECK (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  );
