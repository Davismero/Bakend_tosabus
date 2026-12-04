-- T-16: expiración de reservas sin pago (RF-12). Aditiva e idempotente; no borra datos.
-- Se ejecuta después de 009_boletos_reservas.sql. Aislamiento por compañía con RLS (RF-40).
-- Añade expira_en, estado 'expirado' y libera el asiento en reservas canceladas/expiradas.

ALTER TABLE boletos
  ADD COLUMN IF NOT EXISTS expira_en timestamptz;

COMMENT ON COLUMN boletos.expira_en IS
  'Instante en que una reserva `reservado` sin pago expira y libera el asiento (T-16, RF-12); NULL si no aplica.';

-- Estados: reservado, pagado, emitido, usado, cancelado + expirado (T-16).
ALTER TABLE boletos DROP CONSTRAINT IF EXISTS boletos_estado_valido;
ALTER TABLE boletos ADD CONSTRAINT boletos_estado_valido
  CHECK (estado IN ('reservado', 'pagado', 'emitido', 'usado', 'cancelado', 'expirado'));

COMMENT ON COLUMN boletos.estado IS
  'Estado del boleto: reservado, pagado, emitido, usado, cancelado, expirado (T-16, RF-12).';

-- Un asiento se bloquea solo por boletos activos; `cancelado`/`expirado` no bloquean (RF-11 + T-16).
ALTER TABLE boletos DROP CONSTRAINT IF EXISTS boletos_viaje_id_numero_asiento_key;
DROP INDEX IF EXISTS boletos_viaje_id_numero_asiento_key;

CREATE UNIQUE INDEX IF NOT EXISTS boletos_asiento_activo_key
  ON boletos (company_id, viaje_id, numero_asiento)
  WHERE estado NOT IN ('cancelado', 'expirado');

-- Barrida de reservas vencidas por compañía.
CREATE INDEX IF NOT EXISTS boletos_reservado_vencido_idx
  ON boletos (company_id, expira_en)
  WHERE estado = 'reservado' AND expira_en IS NOT NULL;
