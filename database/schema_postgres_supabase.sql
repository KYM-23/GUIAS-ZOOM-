-- Esquema SQL para PostgreSQL / Supabase
-- Tabla principal para gestionar guías de envío Zoom de 10 dígitos

CREATE TABLE IF NOT EXISTS public.guias_zoom (
  id TEXT PRIMARY KEY,
  numero CHAR(10) NOT NULL UNIQUE,
  copiada BOOLEAN NOT NULL DEFAULT FALSE,
  fecha_registro TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  fecha_copiado TIMESTAMPTZ NULL,
  CONSTRAINT chk_guias_zoom_10_digitos CHECK (numero ~ '^[0-9]{10}$')
);

CREATE INDEX IF NOT EXISTS idx_guias_zoom_fecha_registro
  ON public.guias_zoom (fecha_registro DESC);

-- Habilitar Row Level Security (para Supabase)
ALTER TABLE public.guias_zoom ENABLE ROW LEVEL SECURITY;

-- Política abierta para uso rápido con clave anónima (restringir con auth.uid() si agregas usuarios)
DROP POLICY IF EXISTS "Permitir lectura de guias" ON public.guias_zoom;
CREATE POLICY "Permitir lectura de guias"
  ON public.guias_zoom FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Permitir insertar guias" ON public.guias_zoom;
CREATE POLICY "Permitir insertar guias"
  ON public.guias_zoom FOR INSERT
  WITH CHECK (numero ~ '^[0-9]{10}$');

DROP POLICY IF EXISTS "Permitir actualizar copiado" ON public.guias_zoom;
CREATE POLICY "Permitir actualizar copiado"
  ON public.guias_zoom FOR UPDATE
  USING (true)
  WITH CHECK (numero ~ '^[0-9]{10}$');

DROP POLICY IF EXISTS "Permitir eliminar guias" ON public.guias_zoom;
CREATE POLICY "Permitir eliminar guias"
  ON public.guias_zoom FOR DELETE
  USING (true);
