-- 021: Categoría de tarifa (general vs. medio pasaje 50% para adulto mayor / niño / discapacidad).
-- Idempotente. Complementa 013_boletos_tramo_precio.sql.

ALTER TABLE boletos
  ADD COLUMN IF NOT EXISTS categoria_tarifa text NOT NULL DEFAULT 'general',
  ADD COLUMN IF NOT EXISTS porcentaje_descuento integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'boletos_categoria_tarifa_valida') THEN
    ALTER TABLE boletos
      ADD CONSTRAINT boletos_categoria_tarifa_valida
      CHECK (categoria_tarifa IN ('general', 'medio_pasaje'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'boletos_porcentaje_descuento_valido') THEN
    ALTER TABLE boletos
      ADD CONSTRAINT boletos_porcentaje_descuento_valido
      CHECK (porcentaje_descuento IN (0, 50));
  END IF;
END $$;
