-- T-04: registro de usuarios con correo y contraseña hasheada (RF-01, RF-40).
-- Se ejecuta después de 001_companias_rls.sql. Idempotente.
-- El hash se calcula en aplicación con bcrypt; nunca se guarda texto plano.

CREATE TABLE IF NOT EXISTS usuarios (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  correo          text NOT NULL,
  hash_contraseña text NOT NULL,
  company_id      uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  rol             text NOT NULL,
  activo          boolean NOT NULL DEFAULT true,
  creado_en       timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN usuarios.hash_contraseña IS
  'Hash bcrypt de la contraseña (RF-01). Nunca texto plano ni datos de tarjeta.';
COMMENT ON COLUMN usuarios.company_id IS
  'Compañía del token JWT del servidor, nunca del cliente (RF-40).';

-- Un correo por compañía, sin distinción de mayúsculas (RF-01).
CREATE UNIQUE INDEX IF NOT EXISTS usuarios_compania_correo_unico
  ON usuarios (company_id, lower(correo));

CREATE INDEX IF NOT EXISTS usuarios_company_id_idx
  ON usuarios (company_id);

-- Row Level Security: refuerzo del aislamiento aunque se olvide el filtro (RF-40).
ALTER TABLE usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE usuarios FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS usuarios_por_compania ON usuarios;
CREATE POLICY usuarios_por_compania
  ON usuarios FOR ALL
  USING (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  )
  WITH CHECK (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  );
