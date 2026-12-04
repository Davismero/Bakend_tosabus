-- 013: Tramo y precio congelado en boletos (Parte A.3).
-- Idempotente. Se ejecuta después de 012_integridad_compania_fk_compuestas.sql.
-- Decisión sobre viajes.precio: se conserva como precio base/referencia del viaje completo
-- (usado por T-12/T-14 y como respaldo cuando no hay tarifa por tramo). boletos.precio_pagado
-- congela el valor cobrado por el tramo al momento de reservar.

ALTER TABLE boletos
  ADD COLUMN IF NOT EXISTS parada_origen_id uuid,
  ADD COLUMN IF NOT EXISTS parada_destino_id uuid,
  ADD COLUMN IF NOT EXISTS tarifa_id uuid,
  ADD COLUMN IF NOT EXISTS precio_pagado numeric(10,2),
  ADD COLUMN IF NOT EXISTS moneda text NOT NULL DEFAULT 'USD';

COMMENT ON COLUMN boletos.precio_pagado IS
  'Precio congelado del tramo al momento de reservar (RF-09, Parte A.3).';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'boletos_precio_pagado_valido') THEN
    ALTER TABLE boletos
      ADD CONSTRAINT boletos_precio_pagado_valido
      CHECK (precio_pagado IS NULL OR precio_pagado >= 0);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'boletos_tramo_distinto') THEN
    ALTER TABLE boletos
      ADD CONSTRAINT boletos_tramo_distinto
      CHECK (
        parada_origen_id IS NULL
        OR parada_destino_id IS NULL
        OR parada_origen_id <> parada_destino_id
      );
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'boletos_company_origen_fkey') THEN
    ALTER TABLE boletos
      ADD CONSTRAINT boletos_company_origen_fkey
      FOREIGN KEY (company_id, parada_origen_id) REFERENCES paradas(company_id, id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'boletos_company_destino_fkey') THEN
    ALTER TABLE boletos
      ADD CONSTRAINT boletos_company_destino_fkey
      FOREIGN KEY (company_id, parada_destino_id) REFERENCES paradas(company_id, id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'boletos_company_tarifa_fkey') THEN
    ALTER TABLE boletos
      ADD CONSTRAINT boletos_company_tarifa_fkey
      FOREIGN KEY (company_id, tarifa_id) REFERENCES tarifas(company_id, id) ON DELETE SET NULL;
  END IF;
END $$;

-- Validar que parada_origen_id, parada_destino_id y tarifa_id pertenezcan a la ruta del viaje.
CREATE OR REPLACE FUNCTION validar_tramo_boleto()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  v_ruta_id uuid;
  v_ruta_origen uuid;
  v_ruta_destino uuid;
  v_ruta_tarifa uuid;
BEGIN
  SELECT ruta_id INTO v_ruta_id
    FROM viajes
   WHERE company_id = NEW.company_id
     AND id = NEW.viaje_id;

  IF v_ruta_id IS NULL THEN
    RAISE EXCEPTION 'Viaje % no encontrado para la compañía %', NEW.viaje_id, NEW.company_id;
  END IF;

  IF NEW.parada_origen_id IS NOT NULL THEN
    SELECT ruta_id INTO v_ruta_origen
      FROM paradas
     WHERE company_id = NEW.company_id
       AND id = NEW.parada_origen_id;
    IF v_ruta_origen IS DISTINCT FROM v_ruta_id THEN
      RAISE EXCEPTION 'La parada de origen % no pertenece a la ruta % del viaje', NEW.parada_origen_id, v_ruta_id;
    END IF;
  END IF;

  IF NEW.parada_destino_id IS NOT NULL THEN
    SELECT ruta_id INTO v_ruta_destino
      FROM paradas
     WHERE company_id = NEW.company_id
       AND id = NEW.parada_destino_id;
    IF v_ruta_destino IS DISTINCT FROM v_ruta_id THEN
      RAISE EXCEPTION 'La parada de destino % no pertenece a la ruta % del viaje', NEW.parada_destino_id, v_ruta_id;
    END IF;
  END IF;

  IF NEW.tarifa_id IS NOT NULL THEN
    SELECT ruta_id INTO v_ruta_tarifa
      FROM tarifas
     WHERE company_id = NEW.company_id
       AND id = NEW.tarifa_id;
    IF v_ruta_tarifa IS DISTINCT FROM v_ruta_id THEN
      RAISE EXCEPTION 'La tarifa % no pertenece a la ruta % del viaje', NEW.tarifa_id, v_ruta_id;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_tramo_boleto ON boletos;
CREATE TRIGGER trg_validar_tramo_boleto
  BEFORE INSERT OR UPDATE OF viaje_id, parada_origen_id, parada_destino_id, tarifa_id ON boletos
  FOR EACH ROW
  EXECUTE FUNCTION validar_tramo_boleto();

-- Backfill de boletos existentes con primera/última parada de la ruta y viajes.precio.
UPDATE boletos b
   SET parada_origen_id = COALESCE(
         b.parada_origen_id,
         (SELECT p.id
            FROM paradas p
           WHERE p.company_id = b.company_id
             AND p.ruta_id = v.ruta_id
           ORDER BY p."orden" ASC
           LIMIT 1)
       ),
       parada_destino_id = COALESCE(
         b.parada_destino_id,
         (SELECT p2.id
            FROM paradas p2
           WHERE p2.company_id = b.company_id
             AND p2.ruta_id = v.ruta_id
             AND p2.id <> (
               SELECT p1.id
                 FROM paradas p1
                WHERE p1.company_id = b.company_id
                  AND p1.ruta_id = v.ruta_id
                ORDER BY p1."orden" ASC
                LIMIT 1
             )
           ORDER BY p2."orden" DESC
           LIMIT 1)
       ),
       precio_pagado = COALESCE(b.precio_pagado, v.precio),
       moneda = COALESCE(NULLIF(b.moneda, ''), v.moneda, 'USD')
  FROM viajes v
 WHERE v.company_id = b.company_id
   AND v.id = b.viaje_id
   AND (b.parada_origen_id IS NULL OR b.parada_destino_id IS NULL OR b.precio_pagado IS NULL);
