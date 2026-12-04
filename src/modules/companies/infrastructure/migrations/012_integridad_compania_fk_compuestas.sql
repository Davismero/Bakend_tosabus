-- 012: Integridad referencial entre compañías mediante FK compuestas (Parte A.2).
-- Idempotente. Se ejecuta después de 011_viajes_asignaciones_horario.sql.

-- 1. Claves únicas compuestas (company_id, id) en tablas padre.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'usuarios_company_id_id_key') THEN
    ALTER TABLE usuarios ADD CONSTRAINT usuarios_company_id_id_key UNIQUE (company_id, id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'rutas_company_id_id_key') THEN
    ALTER TABLE rutas ADD CONSTRAINT rutas_company_id_id_key UNIQUE (company_id, id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'paradas_company_id_id_key') THEN
    ALTER TABLE paradas ADD CONSTRAINT paradas_company_id_id_key UNIQUE (company_id, id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'paradas_company_ruta_id_key') THEN
    ALTER TABLE paradas ADD CONSTRAINT paradas_company_ruta_id_key UNIQUE (company_id, ruta_id, id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'horarios_company_id_id_key') THEN
    ALTER TABLE horarios ADD CONSTRAINT horarios_company_id_id_key UNIQUE (company_id, id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tarifas_company_id_id_key') THEN
    ALTER TABLE tarifas ADD CONSTRAINT tarifas_company_id_id_key UNIQUE (company_id, id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'buses_company_id_id_key') THEN
    ALTER TABLE buses ADD CONSTRAINT buses_company_id_id_key UNIQUE (company_id, id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'conductores_company_id_id_key') THEN
    ALTER TABLE conductores ADD CONSTRAINT conductores_company_id_id_key UNIQUE (company_id, id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'viajes_company_id_id_key') THEN
    ALTER TABLE viajes ADD CONSTRAINT viajes_company_id_id_key UNIQUE (company_id, id);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'boletos_company_id_id_key') THEN
    ALTER TABLE boletos ADD CONSTRAINT boletos_company_id_id_key UNIQUE (company_id, id);
  END IF;
END $$;

-- 2. Reemplazar FK simples por FK compuestas (company_id, x_id).

-- refresh_tokens -> usuarios
ALTER TABLE refresh_tokens DROP CONSTRAINT IF EXISTS refresh_tokens_usuario_id_fkey;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'refresh_tokens_company_usuario_fkey') THEN
    ALTER TABLE refresh_tokens
      ADD CONSTRAINT refresh_tokens_company_usuario_fkey
      FOREIGN KEY (company_id, usuario_id) REFERENCES usuarios(company_id, id) ON DELETE CASCADE;
  END IF;
END $$;

-- paradas -> rutas
ALTER TABLE paradas DROP CONSTRAINT IF EXISTS paradas_ruta_id_fkey;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'paradas_company_ruta_fkey') THEN
    ALTER TABLE paradas
      ADD CONSTRAINT paradas_company_ruta_fkey
      FOREIGN KEY (company_id, ruta_id) REFERENCES rutas(company_id, id) ON DELETE CASCADE;
  END IF;
END $$;

-- horarios -> rutas
ALTER TABLE horarios DROP CONSTRAINT IF EXISTS horarios_ruta_id_fkey;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'horarios_company_ruta_fkey') THEN
    ALTER TABLE horarios
      ADD CONSTRAINT horarios_company_ruta_fkey
      FOREIGN KEY (company_id, ruta_id) REFERENCES rutas(company_id, id) ON DELETE CASCADE;
  END IF;
END $$;

-- tarifas -> rutas y paradas de la misma compañía y misma ruta
ALTER TABLE tarifas DROP CONSTRAINT IF EXISTS tarifas_ruta_id_fkey;
ALTER TABLE tarifas DROP CONSTRAINT IF EXISTS tarifas_parada_origen_id_fkey;
ALTER TABLE tarifas DROP CONSTRAINT IF EXISTS tarifas_parada_destino_id_fkey;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tarifas_company_ruta_fkey') THEN
    ALTER TABLE tarifas
      ADD CONSTRAINT tarifas_company_ruta_fkey
      FOREIGN KEY (company_id, ruta_id) REFERENCES rutas(company_id, id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tarifas_company_ruta_origen_fkey') THEN
    ALTER TABLE tarifas
      ADD CONSTRAINT tarifas_company_ruta_origen_fkey
      FOREIGN KEY (company_id, ruta_id, parada_origen_id)
      REFERENCES paradas(company_id, ruta_id, id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tarifas_company_ruta_destino_fkey') THEN
    ALTER TABLE tarifas
      ADD CONSTRAINT tarifas_company_ruta_destino_fkey
      FOREIGN KEY (company_id, ruta_id, parada_destino_id)
      REFERENCES paradas(company_id, ruta_id, id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'tarifas_tramo_distinto') THEN
    ALTER TABLE tarifas
      ADD CONSTRAINT tarifas_tramo_distinto
      CHECK (parada_origen_id <> parada_destino_id);
  END IF;
END $$;

-- conductores -> usuarios (opcional, MATCH SIMPLE permite usuario_id NULL)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'conductores_company_usuario_fkey') THEN
    ALTER TABLE conductores
      ADD CONSTRAINT conductores_company_usuario_fkey
      FOREIGN KEY (company_id, usuario_id) REFERENCES usuarios(company_id, id) ON DELETE SET NULL;
  END IF;
END $$;

-- asignaciones_conductor -> viajes, conductores, buses
ALTER TABLE asignaciones_conductor DROP CONSTRAINT IF EXISTS asignaciones_conductor_viaje_id_fkey;
ALTER TABLE asignaciones_conductor DROP CONSTRAINT IF EXISTS asignaciones_conductor_conductor_id_fkey;
ALTER TABLE asignaciones_conductor DROP CONSTRAINT IF EXISTS asignaciones_conductor_bus_id_fkey;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asignaciones_company_viaje_fkey') THEN
    ALTER TABLE asignaciones_conductor
      ADD CONSTRAINT asignaciones_company_viaje_fkey
      FOREIGN KEY (company_id, viaje_id) REFERENCES viajes(company_id, id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asignaciones_company_conductor_fkey') THEN
    ALTER TABLE asignaciones_conductor
      ADD CONSTRAINT asignaciones_company_conductor_fkey
      FOREIGN KEY (company_id, conductor_id) REFERENCES conductores(company_id, id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'asignaciones_company_bus_fkey') THEN
    ALTER TABLE asignaciones_conductor
      ADD CONSTRAINT asignaciones_company_bus_fkey
      FOREIGN KEY (company_id, bus_id) REFERENCES buses(company_id, id) ON DELETE RESTRICT;
  END IF;
END $$;

-- viajes -> rutas, buses, conductores, horarios
ALTER TABLE viajes DROP CONSTRAINT IF EXISTS viajes_bus_id_fkey;
ALTER TABLE viajes DROP CONSTRAINT IF EXISTS viajes_conductor_id_fkey;
ALTER TABLE viajes DROP CONSTRAINT IF EXISTS viajes_horario_id_fkey;
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'viajes_company_ruta_fkey') THEN
    ALTER TABLE viajes
      ADD CONSTRAINT viajes_company_ruta_fkey
      FOREIGN KEY (company_id, ruta_id) REFERENCES rutas(company_id, id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'viajes_company_bus_fkey') THEN
    ALTER TABLE viajes
      ADD CONSTRAINT viajes_company_bus_fkey
      FOREIGN KEY (company_id, bus_id) REFERENCES buses(company_id, id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'viajes_company_conductor_fkey') THEN
    ALTER TABLE viajes
      ADD CONSTRAINT viajes_company_conductor_fkey
      FOREIGN KEY (company_id, conductor_id) REFERENCES conductores(company_id, id) ON DELETE RESTRICT;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'viajes_company_horario_fkey') THEN
    ALTER TABLE viajes
      ADD CONSTRAINT viajes_company_horario_fkey
      FOREIGN KEY (company_id, horario_id) REFERENCES horarios(company_id, id) ON DELETE SET NULL;
  END IF;
END $$;

-- boletos -> viajes, usuarios (pasajero)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'boletos_company_viaje_fkey') THEN
    ALTER TABLE boletos
      ADD CONSTRAINT boletos_company_viaje_fkey
      FOREIGN KEY (company_id, viaje_id) REFERENCES viajes(company_id, id) ON DELETE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'boletos_company_pasajero_fkey') THEN
    ALTER TABLE boletos
      ADD CONSTRAINT boletos_company_pasajero_fkey
      FOREIGN KEY (company_id, pasajero_id) REFERENCES usuarios(company_id, id) ON DELETE RESTRICT;
  END IF;
END $$;
