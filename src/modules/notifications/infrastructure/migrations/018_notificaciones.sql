-- T-34: notificaciones push y tokens FCM por compañía con RLS (RF-29, RF-40). Idempotente.

CREATE TABLE IF NOT EXISTS tokens_dispositivo (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  usuario_id     uuid NOT NULL,
  token_fcm      text NOT NULL,
  plataforma     text NOT NULL DEFAULT 'android',
  creado_en      timestamptz NOT NULL DEFAULT now(),
  actualizado_en timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT tokens_dispositivo_unico UNIQUE (company_id, token_fcm)
);

CREATE INDEX IF NOT EXISTS tokens_dispositivo_usuario_idx
  ON tokens_dispositivo (company_id, usuario_id);

ALTER TABLE tokens_dispositivo ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tokens_dispositivo_por_compania ON tokens_dispositivo;
CREATE POLICY tokens_dispositivo_por_compania ON tokens_dispositivo
  USING (company_id::text = current_setting('app.company_id', true))
  WITH CHECK (company_id::text = current_setting('app.company_id', true));

CREATE TABLE IF NOT EXISTS notificaciones (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id     uuid NOT NULL REFERENCES companias(id) ON DELETE CASCADE,
  usuario_id     uuid NOT NULL,
  tipo           text NOT NULL,
  titulo         text NOT NULL,
  cuerpo         text NOT NULL,
  estado         text NOT NULL CHECK (estado IN ('pendiente', 'enviada', 'fallida')),
  referencia_id  text,
  leida          boolean NOT NULL DEFAULT false,
  creado_en      timestamptz NOT NULL DEFAULT now(),
  enviado_en     timestamptz
);

CREATE INDEX IF NOT EXISTS notificaciones_usuario_idx
  ON notificaciones (company_id, usuario_id, creado_en DESC);

ALTER TABLE notificaciones ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS notificaciones_por_compania ON notificaciones;
CREATE POLICY notificaciones_por_compania ON notificaciones
  USING (company_id::text = current_setting('app.company_id', true))
  WITH CHECK (company_id::text = current_setting('app.company_id', true));
