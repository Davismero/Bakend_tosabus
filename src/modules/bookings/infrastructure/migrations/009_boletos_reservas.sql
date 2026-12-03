-- T-15, T-17, T-20: reservas y boletos con código QR (RF-10, RF-11, RF-13, RF-16, RF-22, RF-40).
-- Se ejecuta después de 008_viajes.sql. Idempotente.
-- El contexto de compañía se fija por transacción con set_config('app.company_id', ..., true).

CREATE TABLE IF NOT EXISTS boletos (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id        uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  viaje_id          uuid NOT NULL,
  pasajero_id       uuid NOT NULL,
  numero_asiento    integer NOT NULL,
  estado            text NOT NULL DEFAULT 'reservado',
  codigo_qr         text,
  fecha_uso         timestamptz,
  creado_en         timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT boletos_numero_asiento_valido CHECK (numero_asiento > 0 AND numero_asiento <= 100),
  CONSTRAINT boletos_estado_valido CHECK (estado IN ('reservado', 'pagado', 'emitido', 'usado', 'cancelado')),
  CONSTRAINT boletos_viaje_id_numero_asiento_key UNIQUE (company_id, viaje_id, numero_asiento)
);

COMMENT ON COLUMN boletos.company_id IS
  'Compañía del token JWT del servidor, nunca del cliente (RF-40).';
COMMENT ON COLUMN boletos.viaje_id IS
  'ID del viaje asociado al boleto.';
COMMENT ON COLUMN boletos.pasajero_id IS
  'ID del pasajero titular del boleto.';
COMMENT ON COLUMN boletos.numero_asiento IS
  'Número de asiento asignado en el bus.';
COMMENT ON COLUMN boletos.estado IS
  'Estado del boleto: reservado, pagado, emitido, usado, cancelado.';
COMMENT ON COLUMN boletos.codigo_qr IS
  'Código QR del boleto (RF-13, RF-22: solo referencia, nunca datos de tarjeta).';
COMMENT ON COLUMN boletos.fecha_uso IS
  'Fecha y hora en que el conductor validó el boleto (RF-16).';

CREATE INDEX IF NOT EXISTS boletos_company_id_idx ON boletos (company_id);
CREATE INDEX IF NOT EXISTS boletos_company_estado_idx ON boletos (company_id, estado);
CREATE INDEX IF NOT EXISTS boletos_viaje_id_idx ON boletos (viaje_id);
CREATE INDEX IF NOT EXISTS boletos_pasajero_id_idx ON boletos (pasajero_id);
CREATE INDEX IF NOT EXISTS boletos_codigo_qr_idx ON boletos (codigo_qr) WHERE codigo_qr IS NOT NULL;

-- Row Level Security: refuerzo del aislamiento aunque se olvide el filtro (RF-40).
ALTER TABLE boletos ENABLE ROW LEVEL SECURITY;
ALTER TABLE boletos FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS boletos_por_compania ON boletos;
CREATE POLICY boletos_por_compania
  ON boletos FOR ALL
  USING (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  )
  WITH CHECK (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  );
