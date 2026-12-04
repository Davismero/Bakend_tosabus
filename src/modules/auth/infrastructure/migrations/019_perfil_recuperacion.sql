-- T-39 y T-40: columnas de perfil (nombre, telefono) y tokens de recuperación de contraseña con RLS (RF-03, RF-04, RF-40). Idempotente.

ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS nombre text,
  ADD COLUMN IF NOT EXISTS telefono text;

CREATE TABLE IF NOT EXISTS tokens_recuperacion (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id  uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  usuario_id  uuid NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
  hash_token  text NOT NULL UNIQUE,
  expira_en   timestamptz NOT NULL,
  usado_en    timestamptz,
  creado_en   timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS tokens_recuperacion_usuario_idx
  ON tokens_recuperacion (company_id, usuario_id);

ALTER TABLE tokens_recuperacion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tokens_recuperacion_por_compania ON tokens_recuperacion;
CREATE POLICY tokens_recuperacion_por_compania ON tokens_recuperacion
  USING (company_id::text = current_setting('app.company_id', true))
  WITH CHECK (company_id::text = current_setting('app.company_id', true));
