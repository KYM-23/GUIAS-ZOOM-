-- Esquema SQL para SQLite 3
CREATE TABLE IF NOT EXISTS guias_zoom (
  id TEXT PRIMARY KEY,
  numero TEXT NOT NULL UNIQUE CHECK (length(numero) = 10 AND numero NOT GLOB '*[^0-9]*'),
  copiada INTEGER NOT NULL DEFAULT 0 CHECK (copiada IN (0, 1)),
  fecha_registro TEXT NOT NULL,
  fecha_copiado TEXT NULL
);

CREATE INDEX IF NOT EXISTS idx_guias_zoom_fecha_registro
  ON guias_zoom (fecha_registro DESC);
