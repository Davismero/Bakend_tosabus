-- T-28: tabla de pagos detrás del puerto de pasarela en modo de pruebas (RF-17, RF-22, RF-40).
-- Nunca almacena datos de tarjeta; solo referencia externa e idempotencia. Idempotente.

CREATE TABLE IF NOT EXISTS pagos (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id          uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  boleto_id           uuid NOT NULL,
  pasajero_id         uuid NOT NULL,
  monto               numeric(10,2) NOT NULL CHECK (monto > 0),
  moneda              char(3) NOT NULL DEFAULT 'USD',
  estado              text NOT NULL CHECK (estado IN ('pendiente', 'aprobado', 'rechazado', 'anulado', 'reembolsado')),
  proveedor           text NOT NULL,
  referencia_externa  text NOT NULL,
  clave_idempotencia  text NOT NULL,
  motivo_fallo        text,
  creado_en           timestamptz NOT NULL DEFAULT now(),
  actualizado_en      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pagos_boleto_fk
    FOREIGN KEY (company_id, boleto_id)
    REFERENCES boletos (company_id, id)
    ON DELETE CASCADE,
  CONSTRAINT pagos_idempotencia_unica UNIQUE (company_id, clave_idempotencia)
);

CREATE INDEX IF NOT EXISTS pagos_company_boleto_idx
  ON pagos (company_id, boleto_id, creado_en DESC);

ALTER TABLE pagos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pagos_por_compania ON pagos;
CREATE POLICY pagos_por_compania ON pagos
  USING (company_id::text = current_setting('app.company_id', true))
  WITH CHECK (company_id::text = current_setting('app.company_id', true));

COMMENT ON TABLE pagos IS
  'Intentos y estados de pago procesados por pasarela externa sin almacenar datos de tarjeta (T-28, RF-17, RF-22).';
