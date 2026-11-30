-- T-05: refreshing de sesión con JWT y caducidad por inactividad (RF-02, RF-40).
-- Se ejecuta después de 002_usuarios.sql. Idempotente.
-- Sólo se guarda el jti del token, nunca el token en texto plano ni datos de tarjeta (RF-22).

CREATE TABLE IF NOT EXISTS refresh_tokens (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  usuario_id   uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  company_id   uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  jti          text NOT NULL UNIQUE,
  expirado_en  timestamptz NOT NULL,
  revocado     boolean NOT NULL DEFAULT false,
  creado_en    timestamptz NOT NULL DEFAULT now()
);

COMMENT ON COLUMN refresh_tokens.jti IS
  'Identificador del JWT de renovación. Nunca se guarda el token completo (RF-22).';
COMMENT ON COLUMN refresh_tokens.company_id IS
  'Compañía del token JWT del servidor, nunca del cliente (RF-40).';

CREATE INDEX IF NOT EXISTS refresh_tokens_company_id_idx
  ON refresh_tokens (company_id);
CREATE INDEX IF NOT EXISTS refresh_tokens_usuario_id_idx
  ON refresh_tokens (usuario_id);

-- Row Level Security: refuerzo del aislamiento por compañía (RF-40).
ALTER TABLE refresh_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE refresh_tokens FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS refresh_tokens_por_compania ON refresh_tokens;
CREATE POLICY refresh_tokens_por_compania
  ON refresh_tokens FOR ALL
  USING (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  )
  WITH CHECK (
    current_setting('app.es_superadmin', true) = 'true'
    OR company_id::text = current_setting('app.company_id', true)
  );
