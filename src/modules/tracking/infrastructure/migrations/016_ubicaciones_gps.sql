-- T-23: envío de ubicación GPS con consentimiento del conductor (RF-24, RF-28, RNF-05, RF-40).
-- Se ejecuta después de 015_consistencia_nombres_timestamps.sql. Idempotente.

CREATE TABLE IF NOT EXISTS ubicaciones_viaje (
  id                       uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id               uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  viaje_id                 uuid NOT NULL,
  conductor_id             uuid NOT NULL,
  latitud                  numeric(10,7) NOT NULL CHECK (latitud >= -90 AND latitud <= 90),
  longitud                 numeric(10,7) NOT NULL CHECK (longitud >= -180 AND longitud <= 180),
  velocidad_kmh            numeric(6,2) CHECK (velocidad_kmh IS NULL OR velocidad_kmh >= 0),
  consentimiento_otorgado  boolean NOT NULL DEFAULT true CHECK (consentimiento_otorgado = true),
  registrado_en            timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ubicaciones_viaje_fk
    FOREIGN KEY (company_id, viaje_id)
    REFERENCES viajes (company_id, id)
    ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS ubicaciones_viaje_company_viaje_idx
  ON ubicaciones_viaje (company_id, viaje_id, registrado_en DESC);

ALTER TABLE ubicaciones_viaje ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS ubicaciones_viaje_por_compania ON ubicaciones_viaje;
CREATE POLICY ubicaciones_viaje_por_compania ON ubicaciones_viaje
  USING (company_id::text = current_setting('app.company_id', true))
  WITH CHECK (company_id::text = current_setting('app.company_id', true));

COMMENT ON TABLE ubicaciones_viaje IS
  'Posiciones GPS del conductor registradas solo durante un viaje en curso y con consentimiento (T-23, RF-24, RF-28, RNF-05).';
