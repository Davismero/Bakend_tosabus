-- Capacidad de pie en buses, boletos de pie numerados y voucher en efectivo (RF-10, RF-11, RF-16, RF-17, RF-32, RF-40).
-- Aditiva e idempotente.

ALTER TABLE buses
  ADD COLUMN IF NOT EXISTS capacidad_de_pie integer NOT NULL DEFAULT 0;

ALTER TABLE buses DROP CONSTRAINT IF EXISTS buses_capacidad_de_pie_valida;
ALTER TABLE buses ADD CONSTRAINT buses_capacidad_de_pie_valida
  CHECK (capacidad_de_pie >= 0 AND capacidad_de_pie <= 50);

ALTER TABLE boletos
  ALTER COLUMN numero_asiento DROP NOT NULL;

ALTER TABLE boletos
  ADD COLUMN IF NOT EXISTS tipo_ubicacion text NOT NULL DEFAULT 'asiento',
  ADD COLUMN IF NOT EXISTS numero_de_pie integer,
  ADD COLUMN IF NOT EXISTS metodo_pago text NOT NULL DEFAULT 'tarjeta',
  ADD COLUMN IF NOT EXISTS aprobado_por_conductor_id uuid,
  ADD COLUMN IF NOT EXISTS aprobado_efectivo_en timestamptz;

ALTER TABLE boletos DROP CONSTRAINT IF EXISTS boletos_tipo_ubicacion_valido;
ALTER TABLE boletos ADD CONSTRAINT boletos_tipo_ubicacion_valido
  CHECK (tipo_ubicacion IN ('asiento', 'de_pie'));

ALTER TABLE boletos DROP CONSTRAINT IF EXISTS boletos_metodo_pago_valido;
ALTER TABLE boletos ADD CONSTRAINT boletos_metodo_pago_valido
  CHECK (metodo_pago IN ('tarjeta', 'efectivo'));

ALTER TABLE boletos DROP CONSTRAINT IF EXISTS boletos_estado_valido;
ALTER TABLE boletos ADD CONSTRAINT boletos_estado_valido
  CHECK (estado IN ('reservado', 'pendiente_efectivo', 'pagado', 'emitido', 'usado', 'cancelado', 'expirado'));

ALTER TABLE boletos DROP CONSTRAINT IF EXISTS boletos_numero_asiento_valido;
ALTER TABLE boletos ADD CONSTRAINT boletos_numero_asiento_valido
  CHECK (
    (tipo_ubicacion = 'asiento' AND numero_asiento IS NOT NULL AND numero_asiento > 0 AND numero_asiento <= 100)
    OR
    (tipo_ubicacion = 'de_pie' AND numero_de_pie IS NOT NULL AND numero_de_pie > 0 AND numero_de_pie <= 50)
  );

DROP INDEX IF EXISTS boletos_asiento_activo_key;
CREATE UNIQUE INDEX IF NOT EXISTS boletos_asiento_activo_key
  ON boletos (company_id, viaje_id, numero_asiento)
  WHERE estado NOT IN ('cancelado', 'expirado')
    AND tipo_ubicacion = 'asiento'
    AND numero_asiento IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS boletos_de_pie_activo_key
  ON boletos (company_id, viaje_id, numero_de_pie)
  WHERE estado NOT IN ('cancelado', 'expirado')
    AND tipo_ubicacion = 'de_pie'
    AND numero_de_pie IS NOT NULL;
