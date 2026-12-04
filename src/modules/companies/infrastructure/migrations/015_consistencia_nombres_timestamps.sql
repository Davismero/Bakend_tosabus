-- 015: Consistencia de marcas de tiempo (creado_en / actualizado_en) y revisión de companias.administrador_id (Parte A.6).
-- Idempotente. Se ejecuta después de 014_turnos_sin_cruces_gist.sql.

-- 1. Unificar created_at -> creado_en y updated_at -> actualizado_en en todas las tablas.
DO $$
DECLARE
  par RECORD;
BEGIN
  FOR par IN
    SELECT * FROM (VALUES
      ('companias', 'created_at', 'creado_en'),
      ('ejemplo_tenant', 'created_at', 'creado_en'),
      ('rutas', 'created_at', 'creado_en'),
      ('paradas', 'created_at', 'creado_en'),
      ('horarios', 'created_at', 'creado_en'),
      ('tarifas', 'created_at', 'creado_en'),
      ('buses', 'created_at', 'creado_en'),
      ('buses', 'updated_at', 'actualizado_en'),
      ('conductores', 'created_at', 'creado_en'),
      ('conductores', 'updated_at', 'actualizado_en'),
      ('asignaciones_conductor', 'created_at', 'creado_en'),
      ('viajes', 'created_at', 'creado_en'),
      ('viajes', 'updated_at', 'actualizado_en'),
      ('boletos', 'updated_at', 'actualizado_en')
    ) AS t(tabla, origen, destino)
  LOOP
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = par.tabla AND column_name = par.origen
    ) AND NOT EXISTS (
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = par.tabla AND column_name = par.destino
    ) THEN
      EXECUTE format('ALTER TABLE %I RENAME COLUMN %I TO %I', par.tabla, par.origen, par.destino);
    END IF;
  END LOOP;
END $$;

-- 2. Agregar actualizado_en a todas las tablas mutables.
ALTER TABLE companias ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();
ALTER TABLE usuarios ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();
ALTER TABLE refresh_tokens ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();
ALTER TABLE rutas ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();
ALTER TABLE paradas ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();
ALTER TABLE horarios ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();
ALTER TABLE tarifas ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();
ALTER TABLE buses ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();
ALTER TABLE conductores ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();
ALTER TABLE asignaciones_conductor ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();
ALTER TABLE viajes ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();
ALTER TABLE boletos ADD COLUMN IF NOT EXISTS actualizado_en timestamptz NOT NULL DEFAULT now();

-- 3. Función y triggers para mantener actualizado_en automáticamente.
CREATE OR REPLACE FUNCTION actualizar_marca_tiempo()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.actualizado_en := now();
  RETURN NEW;
END;
$$;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'companias', 'usuarios', 'refresh_tokens',
    'rutas', 'paradas', 'horarios', 'tarifas',
    'buses', 'conductores', 'asignaciones_conductor', 'viajes', 'boletos'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_actualizado_en ON %I', t, t);
    EXECUTE format(
      'CREATE TRIGGER trg_%I_actualizado_en BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION actualizar_marca_tiempo()',
      t, t
    );
  END LOOP;
END $$;

-- 4. companias.administrador_id: convertir a uuid + FK solo si todos los datos lo permiten;
--    si no, permanece como text y se documenta el motivo.
DO $$
DECLARE
  tipo_actual text;
  hay_invalidos boolean;
  hay_huerfanos boolean;
BEGIN
  SELECT data_type INTO tipo_actual
    FROM information_schema.columns
   WHERE table_schema = 'public' AND table_name = 'companias' AND column_name = 'administrador_id';

  IF tipo_actual = 'text' THEN
    SELECT EXISTS (
      SELECT 1 FROM companias
       WHERE administrador_id !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    ) INTO hay_invalidos;

    IF NOT hay_invalidos THEN
      SELECT EXISTS (
        SELECT 1 FROM companias c
         WHERE NOT EXISTS (
           SELECT 1 FROM usuarios u
            WHERE u.company_id = c.id AND u.id = c.administrador_id::uuid
         )
      ) INTO hay_huerfanos;

      IF NOT hay_huerfanos THEN
        ALTER TABLE companias
          ALTER COLUMN administrador_id TYPE uuid USING administrador_id::uuid;
        IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'companias_administrador_fkey') THEN
          ALTER TABLE companias
            ADD CONSTRAINT companias_administrador_fkey
            FOREIGN KEY (id, administrador_id) REFERENCES usuarios(company_id, id) DEFERRABLE INITIALLY DEFERRED;
        END IF;
      ELSE
        RAISE NOTICE 'companias.administrador_id permanece como text: existen compañías cuyo administrador_id aún no está registrado en usuarios.';
      END IF;
    ELSE
      RAISE NOTICE 'companias.administrador_id permanece como text: existen valores que no tienen formato UUID.';
    END IF;
  END IF;
END $$;
